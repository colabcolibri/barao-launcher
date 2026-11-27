use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap, VecDeque};
use std::fs;
use std::io::{BufRead, BufReader};
use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};

#[cfg(unix)]
use std::os::unix::process::CommandExt;

const MAX_LOGS: usize = 300;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub id: String,
    pub name: String,
    pub cwd: String,
    pub command: String,
    pub port: u16,
    pub url: String,
    pub auto_open: bool,
    #[serde(default)]
    pub auto_start: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStatus {
    pub id: String,
    pub name: String,
    pub cwd: String,
    pub command: String,
    pub port: u16,
    pub url: String,
    pub auto_open: bool,
    pub auto_start: bool,
    pub state: String, // "stopped" | "running_managed" | "running_external"
    pub pid: Option<u32>,
    pub pgid: Option<u32>,
    pub logs: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredService {
    pub pid: u32,
    pub pgid: Option<u32>,
    pub port: u16,
    pub ports: Vec<u16>,
    pub process_name: String,
    pub command_line: String,
    pub cwd: String,
    pub kind: String,
    pub mode: String,
    pub is_system: bool,
    pub managed_by_launcher: bool,
    pub registered_app_name: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct LogEvent {
    id: String,
    line: String,
}

struct ManagedProcess {
    child: Child,
    pid: u32,
    pgid: u32,
}

struct LauncherState {
    configs: Mutex<Vec<AppConfig>>,
    processes: Arc<Mutex<HashMap<String, ManagedProcess>>>,
    logs: Arc<Mutex<HashMap<String, VecDeque<String>>>>,
}

fn home_dir() -> PathBuf {
    std::env::var_os("HOME")
        .or_else(|| std::env::var_os("USERPROFILE"))
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."))
}

fn expand_cwd(raw: &str) -> PathBuf {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed == "~" {
        return home_dir();
    }
    if let Some(rest) = trimmed.strip_prefix("~/") {
        return home_dir().join(rest);
    }
    PathBuf::from(trimmed)
}

fn config_file_path() -> PathBuf {
    home_dir().join(".barao-launcher").join("apps.json")
}

fn default_apps() -> Vec<AppConfig> {
    let default_cwd = std::env::current_dir()
        .ok()
        .and_then(|p| p.parent().map(|pp| pp.join("barao-nfse")))
        .filter(|p| p.exists())
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|| String::from("~/Code/barao/barao-nfse"));

    vec![AppConfig {
        id: String::from("barao-nfse"),
        name: String::from("Barão NFS-e"),
        cwd: default_cwd,
        command: String::from("pnpm start"),
        port: 3333,
        url: String::from("http://127.0.0.1:3333"),
        auto_open: true,
        auto_start: false,
    }]
}

fn load_configs() -> Vec<AppConfig> {
    let path = config_file_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(parsed) = serde_json::from_str::<Vec<AppConfig>>(&content) {
            return parsed;
        }
    }
    let defaults = default_apps();
    save_configs(&defaults);
    defaults
}

fn save_configs(configs: &[AppConfig]) {
    let path = config_file_path();
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(configs) {
        let _ = fs::write(path, json);
    }
}

fn push_log(
    logs: &Arc<Mutex<HashMap<String, VecDeque<String>>>>,
    app_handle: &AppHandle,
    id: &str,
    line: String,
) {
    if let Ok(mut map) = logs.lock() {
        let entry = map.entry(id.to_string()).or_insert_with(VecDeque::new);
        if entry.len() >= MAX_LOGS {
            entry.pop_front();
        }
        entry.push_back(line.clone());
    }
    let _ = app_handle.emit(
        "app-log",
        LogEvent {
            id: id.to_string(),
            line,
        },
    );
}

fn is_port_open(port: u16) -> bool {
    if port == 0 {
        return false;
    }
    let addr: SocketAddr = ([127, 0, 0, 1], port).into();
    TcpStream::connect_timeout(&addr, Duration::from_millis(80)).is_ok()
}

fn find_pid_on_port(port: u16) -> Option<u32> {
    if port == 0 {
        return None;
    }
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    {
        if let Ok(out) = Command::new("lsof")
            .args(["-ti", &format!(":{port}"), "-sTCP:LISTEN"])
            .output()
        {
            let text = String::from_utf8_lossy(&out.stdout);
            if let Some(first) = text.lines().next() {
                if let Ok(pid) = first.trim().parse::<u32>() {
                    return Some(pid);
                }
            }
        }
    }
    #[cfg(target_os = "windows")]
    {
        if let Ok(out) = Command::new("netstat").args(["-ano"]).output() {
            let text = String::from_utf8_lossy(&out.stdout);
            let needle = format!(":{port}");
            for line in text.lines() {
                if line.contains(&needle) && line.contains("LISTENING") {
                    if let Some(last) = line.split_whitespace().last() {
                        if let Ok(pid) = last.parse::<u32>() {
                            return Some(pid);
                        }
                    }
                }
            }
        }
    }
    None
}

fn kill_process_group_or_pid(pgid: u32) {
    #[cfg(unix)]
    {
        // Envia SIGTERM para todo o grupo de processos (-PGID) evitando órfãos
        let target = format!("-{pgid}");
        let _ = Command::new("kill").args(["-TERM", &target]).status();
        thread::sleep(Duration::from_millis(220));
        // Garante encerramento caso algum processo ignore SIGTERM
        let _ = Command::new("kill").args(["-KILL", &target]).status();
    }
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("taskkill")
            .args(["/PID", &pgid.to_string(), "/T", "/F"])
            .status();
    }
}

fn kill_single_pid(pid: u32) {
    #[cfg(unix)]
    {
        let _ = Command::new("kill").args(["-TERM", &pid.to_string()]).status();
    }
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .status();
    }
}

fn open_url_in_browser(url: &str) {
    if url.trim().is_empty() {
        return;
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("open").arg(url).spawn();
    }
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("cmd").args(["/C", "start", "", url]).spawn();
    }
    #[cfg(target_os = "linux")]
    {
        let _ = Command::new("xdg-open").arg(url).spawn();
    }
}

fn classify_service(proc_name: &str, cmd_line: &str) -> (String, String) {
    let lower = format!("{} {}", proc_name, cmd_line).to_lowercase();
    let kind = if lower.contains("node")
        || lower.contains("pnpm")
        || lower.contains("vite")
        || lower.contains("next")
        || lower.contains("bun")
        || lower.contains("deno")
    {
        "Node / JS"
    } else if lower.contains("mailpit") || lower.contains("mailhog") {
        "E-mail Local"
    } else if lower.contains("python")
        || lower.contains("uvicorn")
        || lower.contains("gunicorn")
        || lower.contains("flask")
        || lower.contains("django")
    {
        "Python"
    } else if lower.contains("cargo") || lower.contains("rustc") || lower.contains("tauri") {
        "Rust"
    } else if lower.contains("docker") || lower.contains("container") {
        "Docker"
    } else if lower.contains("postgres")
        || lower.contains("redis")
        || lower.contains("mysql")
        || lower.contains("mongo")
    {
        "Banco / Cache"
    } else if lower.contains("go ") || lower.contains("ruby") || lower.contains("php") || lower.contains("java") {
        "Backend"
    } else {
        "Sistema"
    };

    let mode = if lower.contains("vite")
        || lower.contains("--watch")
        || lower.contains(" dev")
        || lower.contains("nodemon")
        || lower.contains("tsx watch")
    {
        "dev"
    } else {
        "start / bg"
    };

    (kind.to_string(), mode.to_string())
}

fn is_os_daemon(proc_name: &str, cmd_line: &str) -> bool {
    let p = proc_name.to_lowercase();
    let c = cmd_line.to_lowercase();
    matches!(
        p.as_str(),
        "rapportd"
            | "controlcenter"
            | "sharingd"
            | "airplayxpchelper"
            | "mdnsresponder"
            | "identityservicesd"
            | "apsd"
            | "system"
            | "svchost.exe"
    ) || c.starts_with("/system/library/")
        || c.starts_with("/usr/libexec/")
}

fn pick_preferred_ui_port(ports: &[u16]) -> u16 {
    for &preferred in &[3000u16, 3333, 3334, 4200, 5173, 5174, 8000, 8025, 8080, 8081, 8888] {
        if ports.contains(&preferred) {
            return preferred;
        }
    }
    ports
        .iter()
        .copied()
        .find(|&p| !matches!(p, 1025 | 5432 | 3306 | 6379 | 27017))
        .unwrap_or_else(|| ports.first().copied().unwrap_or(0))
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn get_ps_info(pids: &[u32]) -> HashMap<u32, (Option<u32>, String)> {
    let mut map = HashMap::new();
    if pids.is_empty() {
        return map;
    }
    let pid_list = pids
        .iter()
        .map(|p| p.to_string())
        .collect::<Vec<_>>()
        .join(",");
    if let Ok(out) = Command::new("ps")
        .args(["-p", &pid_list, "-o", "pid=,pgid=,command="])
        .output()
    {
        let text = String::from_utf8_lossy(&out.stdout);
        for line in text.lines() {
            let trimmed = line.trim_start();
            let mut parts = trimmed.splitn(3, char::is_whitespace);
            if let (Some(pid_s), Some(rest)) = (parts.next(), trimmed.split_once(char::is_whitespace).map(|x| x.1)) {
                let rest = rest.trim_start();
                if let Some((pgid_s, cmd)) = rest.split_once(char::is_whitespace) {
                    if let Ok(pid) = pid_s.parse::<u32>() {
                        let pgid = pgid_s.trim().parse::<u32>().ok();
                        map.insert(pid, (pgid, cmd.trim().to_string()));
                    }
                }
            }
            let _ = parts.next();
        }
    }
    map
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn get_lsof_cwds(pids: &[u32]) -> HashMap<u32, String> {
    let mut map = HashMap::new();
    if pids.is_empty() {
        return map;
    }
    let pid_list = pids
        .iter()
        .map(|p| p.to_string())
        .collect::<Vec<_>>()
        .join(",");
    if let Ok(out) = Command::new("lsof")
        .args(["-a", "-p", &pid_list, "-d", "cwd", "-Fn"])
        .output()
    {
        let text = String::from_utf8_lossy(&out.stdout);
        let mut current_pid: Option<u32> = None;
        for line in text.lines() {
            if let Some(rest) = line.strip_prefix('p') {
                current_pid = rest.trim().parse::<u32>().ok();
            } else if let Some(rest) = line.strip_prefix('n') {
                if let Some(pid) = current_pid {
                    map.insert(pid, rest.trim().to_string());
                }
            }
        }
    }
    map
}

fn enriched_unix_path() -> String {
    let home = home_dir().to_string_lossy().to_string();
    let current = std::env::var("PATH").unwrap_or_default();
    let extra = [
        "/opt/homebrew/bin".to_string(),
        "/opt/homebrew/sbin".to_string(),
        "/usr/local/bin".to_string(),
        format!("{home}/.local/bin"),
        format!("{home}/.cargo/bin"),
        format!("{home}/Library/pnpm"),
        format!("{home}/.nvm/versions/node/current/bin"),
    ];
    let mut parts: Vec<String> = extra.into_iter().collect();
    if !current.is_empty() {
        parts.push(current);
    }
    parts.join(":")
}

fn spawn_managed_app(
    app_handle: &AppHandle,
    configs: &[AppConfig],
    processes: &Arc<Mutex<HashMap<String, ManagedProcess>>>,
    logs: &Arc<Mutex<HashMap<String, VecDeque<String>>>>,
    id: &str,
) -> Result<(), String> {
    let cfg = configs
        .iter()
        .find(|c| c.id == id)
        .cloned()
        .ok_or_else(|| "App não encontrado.".to_string())?;

    if is_port_open(cfg.port) {
        return Err(format!("A porta {} já está em uso.", cfg.port));
    }

    let mut cmd = {
        #[cfg(target_os = "windows")]
        {
            let mut c = Command::new("cmd");
            c.args(["/C", &cfg.command]);
            c
        }
        #[cfg(target_os = "macos")]
        {
            let mut c = Command::new("zsh");
            c.args(["-lc", &cfg.command]);
            c.env("PATH", enriched_unix_path());
            c
        }
        #[cfg(all(unix, not(target_os = "macos")))]
        {
            let mut c = Command::new("sh");
            c.args(["-lc", &cfg.command]);
            c.env("PATH", enriched_unix_path());
            c
        }
    };

    cmd.current_dir(expand_cwd(&cfg.cwd))
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    // Cria grupo de processos próprio (PGID == PID do filho) para matar toda a árvore sem deixar órfãos
    #[cfg(unix)]
    cmd.process_group(0);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Falha ao iniciar '{}': {e}", cfg.command))?;

    let pid = child.id();
    let pgid = pid;
    push_log(
        logs,
        app_handle,
        id,
        format!("[launcher] Iniciado PID/PGID {pid}: {}", cfg.command),
    );

    if let Some(stdout) = child.stdout.take() {
        let logs_ref = Arc::clone(logs);
        let handle = app_handle.clone();
        let app_id = id.to_string();
        thread::spawn(move || {
            let reader = BufReader::new(stdout);
            for line in reader.lines().map_while(Result::ok) {
                push_log(&logs_ref, &handle, &app_id, line);
            }
        });
    }

    if let Some(stderr) = child.stderr.take() {
        let logs_ref = Arc::clone(logs);
        let handle = app_handle.clone();
        let app_id = id.to_string();
        thread::spawn(move || {
            let reader = BufReader::new(stderr);
            for line in reader.lines().map_while(Result::ok) {
                push_log(&logs_ref, &handle, &app_id, format!("[stderr] {line}"));
            }
        });
    }

    processes
        .lock()
        .map_err(|e| e.to_string())?
        .insert(id.to_string(), ManagedProcess { child, pid, pgid });

    if cfg.auto_open && !cfg.url.trim().is_empty() && cfg.port > 0 {
        let url = cfg.url.clone();
        let port = cfg.port;
        thread::spawn(move || {
            for _ in 0..30 {
                if is_port_open(port) {
                    open_url_in_browser(&url);
                    break;
                }
                thread::sleep(Duration::from_millis(400));
            }
        });
    }

    Ok(())
}

fn stop_all_managed(processes: &Arc<Mutex<HashMap<String, ManagedProcess>>>) {
    if let Ok(mut map) = processes.lock() {
        for (_, mut mp) in map.drain() {
            kill_process_group_or_pid(mp.pgid);
            let _ = mp.child.kill();
            let _ = mp.child.wait();
        }
    }
}

#[tauri::command]
fn discover_running_services(state: State<LauncherState>) -> Vec<DiscoveredService> {
    let configs = state.configs.lock().map(|c| c.clone()).unwrap_or_default();
    let by_port: HashMap<u16, String> = configs
        .iter()
        .filter(|c| c.port > 0)
        .map(|c| (c.port, c.name.clone()))
        .collect();

    let managed_pgids: HashMap<u32, String> = {
        let procs = state.processes.lock().unwrap();
        procs
            .iter()
            .filter_map(|(id, mp)| {
                configs
                    .iter()
                    .find(|c| &c.id == id)
                    .map(|c| (mp.pgid, c.name.clone()))
            })
            .collect()
    };

    let mut by_pid: BTreeMap<u32, (String, Vec<u16>)> = BTreeMap::new();

    #[cfg(any(target_os = "macos", target_os = "linux"))]
    {
        if let Ok(out) = Command::new("lsof")
            .args(["-iTCP", "-sTCP:LISTEN", "-n", "-P", "-F", "pcn"])
            .output()
        {
            let text = String::from_utf8_lossy(&out.stdout);
            let mut cur_pid: Option<u32> = None;
            let mut cur_cmd = String::new();
            for line in text.lines() {
                if let Some(rest) = line.strip_prefix('p') {
                    cur_pid = rest.trim().parse::<u32>().ok();
                    cur_cmd.clear();
                } else if let Some(rest) = line.strip_prefix('c') {
                    cur_cmd = rest.trim().to_string();
                } else if let Some(rest) = line.strip_prefix('n') {
                    if let Some(pid) = cur_pid {
                        if let Some(port_str) = rest.rsplit(':').next() {
                            if let Ok(port) = port_str.trim().parse::<u16>() {
                                let entry = by_pid.entry(pid).or_insert_with(|| (cur_cmd.clone(), Vec::new()));
                                if !entry.1.contains(&port) {
                                    entry.1.push(port);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    #[cfg(target_os = "windows")]
    {
        if let Ok(out) = Command::new("netstat").args(["-ano"]).output() {
            let text = String::from_utf8_lossy(&out.stdout);
            for line in text.lines() {
                if !line.contains("LISTENING") {
                    continue;
                }
                let parts: Vec<&str> = line.split_whitespace().collect();
                if parts.len() >= 5 {
                    if let (Some(port_str), Ok(pid)) =
                        (parts[1].rsplit(':').next(), parts[parts.len() - 1].parse::<u32>())
                    {
                        if let Ok(port) = port_str.parse::<u16>() {
                            let entry = by_pid.entry(pid).or_insert_with(|| (String::from("process"), Vec::new()));
                            if !entry.1.contains(&port) {
                                entry.1.push(port);
                            }
                        }
                    }
                }
            }
        }
    }

    let unique_pids: Vec<u32> = by_pid.keys().copied().collect();

    #[cfg(any(target_os = "macos", target_os = "linux"))]
    let (ps_map, cwd_map) = (get_ps_info(&unique_pids), get_lsof_cwds(&unique_pids));

    #[cfg(target_os = "windows")]
    let (ps_map, cwd_map): (HashMap<u32, (Option<u32>, String)>, HashMap<u32, String>) =
        (HashMap::new(), HashMap::new());

    let mut list: Vec<DiscoveredService> = by_pid
        .into_iter()
        .map(|(pid, (proc_name, mut ports))| {
            ports.sort_unstable();
            let port = pick_preferred_ui_port(&ports);
            let (pgid, command_line) = ps_map
                .get(&pid)
                .cloned()
                .unwrap_or_else(|| (None, proc_name.clone()));
            let cwd = cwd_map.get(&pid).cloned().unwrap_or_default();
            let (kind, mode) = classify_service(&proc_name, &command_line);
            let is_system = is_os_daemon(&proc_name, &command_line);

            let managed_app_name = pgid.and_then(|g| managed_pgids.get(&g).cloned());
            let managed_by_launcher = managed_app_name.is_some();
            let registered_app_name = managed_app_name
                .or_else(|| ports.iter().find_map(|p| by_port.get(p).cloned()));

            DiscoveredService {
                pid,
                pgid,
                port,
                ports,
                process_name: proc_name,
                command_line,
                cwd,
                kind,
                mode,
                is_system,
                managed_by_launcher,
                registered_app_name,
            }
        })
        .collect();

    list.sort_by_key(|s| (s.is_system, s.port));
    list
}

#[tauri::command]
fn kill_system_pid(pid: u32) -> Result<(), String> {
    if pid == 0 {
        return Err("PID inválido.".into());
    }
    kill_single_pid(pid);
    Ok(())
}

#[tauri::command]
fn get_apps_status(state: State<LauncherState>) -> Vec<AppStatus> {
    let configs = state.configs.lock().map(|c| c.clone()).unwrap_or_default();
    let mut procs = state.processes.lock().unwrap();
    let logs_map = state.logs.lock().unwrap();

    let mut finished = Vec::new();
    for (id, mp) in procs.iter_mut() {
        if let Ok(Some(_)) = mp.child.try_wait() {
            finished.push(id.clone());
        }
    }
    for id in finished {
        procs.remove(&id);
    }

    configs
        .into_iter()
        .map(|cfg| {
            let managed = procs.get(&cfg.id);
            let (state_str, pid, pgid) = if let Some(mp) = managed {
                ("running_managed".to_string(), Some(mp.pid), Some(mp.pgid))
            } else if is_port_open(cfg.port) {
                ("running_external".to_string(), find_pid_on_port(cfg.port), None)
            } else {
                ("stopped".to_string(), None, None)
            };

            let logs = logs_map
                .get(&cfg.id)
                .map(|dq| dq.iter().cloned().collect())
                .unwrap_or_default();

            AppStatus {
                id: cfg.id,
                name: cfg.name,
                cwd: cfg.cwd,
                command: cfg.command,
                port: cfg.port,
                url: cfg.url,
                auto_open: cfg.auto_open,
                auto_start: cfg.auto_start,
                state: state_str,
                pid,
                pgid,
                logs,
            }
        })
        .collect()
}

#[tauri::command]
fn save_app_config(state: State<LauncherState>, config: AppConfig) -> Result<Vec<AppConfig>, String> {
    if config.name.trim().is_empty() || config.command.trim().is_empty() {
        return Err("Preencha nome e comando.".into());
    }
    let mut configs = state.configs.lock().map_err(|e| e.to_string())?;
    if let Some(existing) = configs.iter_mut().find(|c| c.id == config.id) {
        *existing = config;
    } else {
        configs.push(config);
    }
    save_configs(&configs);
    Ok(configs.clone())
}

#[tauri::command]
fn delete_app_config(state: State<LauncherState>, id: String) -> Result<Vec<AppConfig>, String> {
    let mut configs = state.configs.lock().map_err(|e| e.to_string())?;
    configs.retain(|c| c.id != id);
    save_configs(&configs);
    Ok(configs.clone())
}

#[tauri::command]
fn start_app(app_handle: AppHandle, state: State<LauncherState>, id: String) -> Result<(), String> {
    let configs = state.configs.lock().map_err(|e| e.to_string())?.clone();
    spawn_managed_app(&app_handle, &configs, &state.processes, &state.logs, &id)
}

#[tauri::command]
fn stop_app(app_handle: AppHandle, state: State<LauncherState>, id: String) -> Result<(), String> {
    let port = {
        let configs = state.configs.lock().map_err(|e| e.to_string())?;
        configs.iter().find(|c| c.id == id).map(|c| c.port).unwrap_or(0)
    };

    if let Some(mut mp) = state
        .processes
        .lock()
        .map_err(|e| e.to_string())?
        .remove(&id)
    {
        kill_process_group_or_pid(mp.pgid);
        let _ = mp.child.kill();
        let _ = mp.child.wait();
    }

    if let Some(ext_pid) = find_pid_on_port(port) {
        kill_single_pid(ext_pid);
    }

    push_log(&state.logs, &app_handle, &id, "[launcher] Grupo de processos encerrado (sem órfãos).".into());
    Ok(())
}

#[tauri::command]
fn open_app_url(url: String) {
    open_url_in_browser(&url);
}

#[tauri::command]
fn clear_app_logs(state: State<LauncherState>, id: String) {
    if let Ok(mut logs) = state.logs.lock() {
        logs.remove(&id);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_configs = load_configs();
    let processes = Arc::new(Mutex::new(HashMap::new()));
    let logs = Arc::new(Mutex::new(HashMap::new()));

    let state = LauncherState {
        configs: Mutex::new(initial_configs.clone()),
        processes: Arc::clone(&processes),
        logs: Arc::clone(&logs),
    };

    let processes_for_tray = Arc::clone(&processes);

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(state)
        .setup(move |app| {
            let show_i = MenuItem::with_id(app, "show", "Abrir Barão Launcher", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Sair (Encerrar Apps)", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &quit_i])?;

            let icon = app.default_window_icon().cloned();
            let procs_quit = Arc::clone(&processes_for_tray);
            let mut tray = TrayIconBuilder::new()
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "quit" => {
                        stop_all_managed(&procs_quit);
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(win) = app.get_webview_window("main") {
                            if win.is_visible().unwrap_or(false) {
                                let _ = win.hide();
                            } else {
                                let _ = win.show();
                                let _ = win.set_focus();
                            }
                        }
                    }
                });

            if let Some(ic) = icon {
                tray = tray.icon(ic);
            }
            let _ = tray.build(app)?;

            // Auto-start para apps configurados com autoStart = true
            let handle = app.handle().clone();
            for cfg in initial_configs.iter().filter(|c| c.auto_start) {
                let _ = spawn_managed_app(&handle, &initial_configs, &processes, &logs, &cfg.id);
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_apps_status,
            discover_running_services,
            kill_system_pid,
            save_app_config,
            delete_app_config,
            start_app,
            stop_app,
            open_app_url,
            clear_app_logs
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao iniciar Barão Launcher");
}
