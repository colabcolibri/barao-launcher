use crate::models::{normalize_tags, AppConfig};
use std::fs;
use std::path::PathBuf;

pub fn home_dir() -> PathBuf {
    std::env::var_os("HOME")
        .or_else(|| std::env::var_os("USERPROFILE"))
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."))
}

pub fn expand_cwd(raw: &str) -> PathBuf {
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
        group: String::new(),
        tags: Vec::new(),
    }]
}

pub fn load_configs() -> Vec<AppConfig> {
    let path = config_file_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(mut parsed) = serde_json::from_str::<Vec<AppConfig>>(&content) {
            for cfg in &mut parsed {
                cfg.tags = normalize_tags(std::mem::take(&mut cfg.tags));
            }
            return parsed;
        }
    }
    let defaults = default_apps();
    save_configs(&defaults);
    defaults
}

pub fn save_configs(configs: &[AppConfig]) {
    let path = config_file_path();
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(configs) {
        let _ = fs::write(path, json);
    }
}
