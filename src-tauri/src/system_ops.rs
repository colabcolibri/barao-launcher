use crate::config_store::home_dir;
use std::collections::{BTreeMap, HashMap};
use std::net::{SocketAddr, TcpStream};
use std::process::Command;
use std::thread;
use std::time::Duration;

pub fn is_port_open(port: u16) -> bool {
    if port == 0 {
        return false;
    }
    let addr: SocketAddr = ([127, 0, 0, 1], port).into();
    TcpStream::connect_timeout(&addr, Duration::from_millis(80)).is_ok()
}

pub fn find_pid_on_port(port: u16) -> Option<u32> {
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

pub fn kill_process_group_or_pid(pgid: u32) {
    #[cfg(unix)]
    {
        let target = format!("-{pgid}");
        let _ = Command::new("kill").args(["-TERM", &target]).status();
        thread::sleep(Duration::from_millis(220));
        let _ = Command::new("kill").args(["-KILL", &target]).status();
    }
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("taskkill")
            .args(["/PID", &pgid.to_string(), "/T", "/F"])
            .status();
    }
}

pub fn kill_single_pid(pid: u32) {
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

pub fn open_url_in_browser(url: &str) {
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

#[cfg(unix)]
pub fn enriched_unix_path() -> String {
    let home = home_dir().to_string_lossy().to_string();
    let current = std::env::var("PATH").unwrap_or_default();
    let mut parts = vec![
        "/opt/homebrew/bin".to_string(),
        "/opt/homebrew/sbin".to_string(),
        "/usr/local/bin".to_string(),
        format!("{home}/.local/bin"),
        format!("{home}/.cargo/bin"),
        format!("{home}/Library/pnpm"),
        format!("{home}/.local/share/pnpm"),
        format!("{home}/.nvm/versions/node/current/bin"),
    ];
    if !current.is_empty() {
        parts.push(current);
    }
    parts.join(":")
}

pub fn classify_service(proc_name: &str, cmd_line: &str) -> (String, String) {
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

pub fn is_os_daemon(proc_name: &str, cmd_line: &str) -> bool {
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
            | "systemd-resolve"
            | "cupsd"
            | "system"
            | "svchost.exe"
    ) || c.starts_with("/system/library/")
        || c.starts_with("/usr/libexec/")
}

pub fn pick_preferred_ui_port(ports: &[u16]) -> u16 {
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

pub fn scan_listening_ports_by_pid() -> BTreeMap<u32, (String, Vec<u16>)> {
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

    by_pid
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
pub fn get_ps_info(pids: &[u32]) -> HashMap<u32, (Option<u32>, String)> {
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
            if let Some((pid_s, rest)) = trimmed.split_once(char::is_whitespace) {
                let rest = rest.trim_start();
                if let Some((pgid_s, cmd)) = rest.split_once(char::is_whitespace) {
                    if let Ok(pid) = pid_s.parse::<u32>() {
                        let pgid = pgid_s.trim().parse::<u32>().ok();
                        map.insert(pid, (pgid, cmd.trim().to_string()));
                    }
                }
            }
        }
    }
    map
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
pub fn get_lsof_cwds(pids: &[u32]) -> HashMap<u32, String> {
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
