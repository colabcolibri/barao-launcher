use serde::{Deserialize, Serialize};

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
    #[serde(default)]
    pub group: String,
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
    pub group: String,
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
pub struct LogEvent {
    pub id: String,
    pub line: String,
}
