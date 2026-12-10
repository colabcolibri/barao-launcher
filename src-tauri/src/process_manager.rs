use crate::config_store::expand_cwd;
use crate::models::{AppConfig, LogEvent};
use crate::system_ops::{is_port_open, kill_process_group_or_pid, open_url_in_browser};
use std::collections::{HashMap, VecDeque};
use std::io::{BufRead, BufReader, Read};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

#[cfg(unix)]
use std::os::unix::process::CommandExt;

const MAX_LOGS: usize = 300;

pub struct ManagedProcess {
    pub child: Child,
    pub pid: u32,
    pub pgid: u32,
}

pub struct LauncherState {
    pub configs: Arc<Mutex<Vec<AppConfig>>>,
    pub processes: Arc<Mutex<HashMap<String, ManagedProcess>>>,
    pub logs: Arc<Mutex<HashMap<String, VecDeque<String>>>>,
}

pub fn push_log(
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

fn spawn_log_reader<R: Read + Send + 'static>(
    stream: R,
    logs: Arc<Mutex<HashMap<String, VecDeque<String>>>>,
    handle: AppHandle,
    app_id: String,
    prefix: Option<&'static str>,
) {
    thread::spawn(move || {
        let reader = BufReader::new(stream);
        for line in reader.lines().map_while(Result::ok) {
            let formatted = match prefix {
                Some(p) => format!("{p} {line}"),
                None => line,
            };
            push_log(&logs, &handle, &app_id, formatted);
        }
    });
}

pub fn spawn_managed_app(
    app_handle: &AppHandle,
    configs: &[AppConfig],
    processes: &Arc<Mutex<HashMap<String, ManagedProcess>>>,
    logs: &Arc<Mutex<HashMap<String, VecDeque<String>>>>,
    id: &str,
) -> Result<(), String> {
    spawn_managed_app_with_options(app_handle, configs, processes, logs, id, true)
}

pub fn spawn_managed_app_with_options(
    app_handle: &AppHandle,
    configs: &[AppConfig],
    processes: &Arc<Mutex<HashMap<String, ManagedProcess>>>,
    logs: &Arc<Mutex<HashMap<String, VecDeque<String>>>>,
    id: &str,
    allow_auto_open: bool,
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
            c.env("PATH", crate::system_ops::enriched_unix_path());
            c
        }
        #[cfg(all(unix, not(target_os = "macos")))]
        {
            let mut c = Command::new("sh");
            c.args(["-lc", &cfg.command]);
            c.env("PATH", crate::system_ops::enriched_unix_path());
            c
        }
    };

    cmd.current_dir(expand_cwd(&cfg.cwd))
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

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
        spawn_log_reader(stdout, Arc::clone(logs), app_handle.clone(), id.to_string(), None);
    }
    if let Some(stderr) = child.stderr.take() {
        spawn_log_reader(stderr, Arc::clone(logs), app_handle.clone(), id.to_string(), Some("[stderr]"));
    }

    processes
        .lock()
        .map_err(|e| e.to_string())?
        .insert(id.to_string(), ManagedProcess { child, pid, pgid });

    if allow_auto_open && cfg.auto_open && !cfg.url.trim().is_empty() && cfg.port > 0 {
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

pub fn stop_all_managed(processes: &Arc<Mutex<HashMap<String, ManagedProcess>>>) {
    if let Ok(mut map) = processes.lock() {
        for (_, mut mp) in map.drain() {
            kill_process_group_or_pid(mp.pgid);
            let _ = mp.child.kill();
            let _ = mp.child.wait();
        }
    }
}
