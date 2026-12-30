use serde::{Deserialize, Serialize};
use std::collections::HashSet;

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
    #[serde(default)]
    pub tags: Vec<String>,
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
    pub tags: Vec<String>,
    pub state: String, // "stopped" | "running_managed" | "running_external"
    pub pid: Option<u32>,
    pub pgid: Option<u32>,
    pub logs: Vec<String>,
}

pub const UNTAGGED_KEY: &str = "__untagged__";

pub fn normalize_tags(raw: Vec<String>) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for item in raw {
        let cleaned = item.trim().trim_start_matches('#').trim();
        if cleaned.is_empty() {
            continue;
        }
        let lower = cleaned.to_lowercase();
        if seen.insert(lower) {
            out.push(cleaned.to_string());
        }
    }
    out
}

pub fn matches_tag(tags: &[String], target: &str) -> bool {
    let needle = target.trim();
    if needle == UNTAGGED_KEY {
        return tags.is_empty();
    }
    let clean_needle = needle.trim_start_matches('#').trim().to_lowercase();
    if clean_needle.is_empty() {
        return false;
    }
    tags.iter()
        .any(|t| t.trim().trim_start_matches('#').trim().to_lowercase() == clean_needle)
}

pub fn apply_reorder(configs: &mut Vec<AppConfig>, ordered_ids: &[String]) {
    let mut remaining = std::mem::take(configs);
    let mut reordered = Vec::with_capacity(remaining.len());

    for target_id in ordered_ids {
        if let Some(pos) = remaining.iter().position(|c| &c.id == target_id) {
            reordered.push(remaining.remove(pos));
        }
    }
    reordered.extend(remaining);
    *configs = reordered;
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_app(id: &str, tags: Vec<&str>) -> AppConfig {
        AppConfig {
            id: id.to_string(),
            name: id.to_string(),
            cwd: "~".to_string(),
            command: "pnpm dev".to_string(),
            port: 3000,
            url: String::new(),
            auto_open: false,
            auto_start: false,
            group: String::new(),
            tags: tags.into_iter().map(String::from).collect(),
        }
    }

    #[test]
    fn deserializes_legacy_json_without_tags() {
        let raw = r#"{"id":"a","name":"App A","cwd":"~","command":"npm start","port":3000,"url":"","autoOpen":false}"#;
        let cfg: AppConfig = serde_json::from_str(raw).expect("valid legacy config");
        assert!(cfg.tags.is_empty());
        assert_eq!(cfg.group, "");
        assert!(!cfg.auto_start);
    }

    #[test]
    fn normalizes_and_deduplicates_tags() {
        let tags = normalize_tags(vec![
            " #Frontend ".into(),
            "frontend".into(),
            "".into(),
            "#API".into(),
        ]);
        assert_eq!(tags, vec!["Frontend".to_string(), "API".to_string()]);
        assert!(matches_tag(&tags, "frontend"));
        assert!(matches_tag(&tags, "#api"));
        assert!(!matches_tag(&tags, UNTAGGED_KEY));
        assert!(matches_tag(&[], UNTAGGED_KEY));
    }

    #[test]
    fn reorders_and_preserves_unlisted_configs() {
        let mut list = vec![
            sample_app("one", vec![]),
            sample_app("two", vec![]),
            sample_app("three", vec![]),
        ];
        apply_reorder(&mut list, &["three".to_string(), "one".to_string()]);
        let ids: Vec<String> = list.into_iter().map(|c| c.id).collect();
        assert_eq!(ids, vec!["three", "one", "two"]);
    }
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
