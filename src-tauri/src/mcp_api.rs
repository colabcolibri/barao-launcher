use crate::caffeinate::{CaffeinateState, KeepAwakeMode, KeepAwakeStatus};
use crate::config_store::save_configs;
use crate::models::{apply_reorder, matches_tag, normalize_tags, AppConfig};
use crate::process_manager::{
    push_log, spawn_managed_app, spawn_managed_app_with_options, ManagedProcess,
};
use crate::system_ops::{
    classify_service, find_pid_on_port, is_os_daemon, is_port_open, kill_process_group_or_pid,
    kill_single_pid, pick_preferred_ui_port, scan_listening_ports_by_pid,
};
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{Arc, Mutex};
use std::thread;
use tauri::menu::MenuItem;
use tauri::{AppHandle, Emitter, Wry};

pub const API_ADDR: &str = "127.0.0.1:47333";

#[derive(Clone)]
pub struct ApiContext {
    pub app_handle: AppHandle,
    pub configs: Arc<Mutex<Vec<AppConfig>>>,
    pub processes: Arc<Mutex<HashMap<String, ManagedProcess>>>,
    pub logs: Arc<Mutex<HashMap<String, VecDeque<String>>>>,
    pub caffeinate: CaffeinateState,
    pub caffeinate_menu: Arc<Mutex<Option<MenuItem<Wry>>>>,
}

pub fn start_local_api_server(ctx: ApiContext) {
    thread::spawn(move || {
        let listener = match TcpListener::bind(API_ADDR) {
            Ok(l) => l,
            Err(_) => return,
        };
        for stream in listener.incoming().flatten() {
            let c = ctx.clone();
            thread::spawn(move || handle_connection(stream, c));
        }
    });
}

fn read_http_request(stream: &mut TcpStream) -> Option<(String, String, String)> {
    let mut reader = BufReader::new(stream.try_clone().ok()?);
    let mut request_line = String::new();
    if reader.read_line(&mut request_line).ok()? == 0 {
        return None;
    }
    let mut parts = request_line.split_whitespace();
    let method = parts.next()?.to_string();
    let path = parts.next()?.split('?').next()?.to_string();

    let mut content_length: usize = 0;
    loop {
        let mut header = String::new();
        if reader.read_line(&mut header).ok()? == 0 || header == "\r\n" || header == "\n" {
            break;
        }
        if let Some((k, v)) = header.split_once(':') {
            if k.trim().eq_ignore_ascii_case("content-length") {
                content_length = v.trim().parse::<usize>().unwrap_or(0).min(1024 * 1024);
            }
        }
    }

    let mut body = vec![0u8; content_length];
    if content_length > 0 {
        reader.read_exact(&mut body).ok()?;
    }
    Some((method, path, String::from_utf8_lossy(&body).to_string()))
}

fn write_json(stream: &mut TcpStream, status: u16, payload: Value) {
    let reason = match status {
        200 => "OK",
        201 => "Created",
        400 => "Bad Request",
        404 => "Not Found",
        _ => "Internal Server Error",
    };
    let body = payload.to_string();
    let resp = format!(
        "HTTP/1.1 {status} {reason}\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.write_all(resp.as_bytes());
}

fn build_apps_json(ctx: &ApiContext) -> Value {
    let configs = ctx.configs.lock().map(|c| c.clone()).unwrap_or_default();
    let mut procs = ctx.processes.lock().unwrap();
    let logs_map = ctx.logs.lock().unwrap();

    let finished: Vec<String> = procs
        .iter_mut()
        .filter_map(|(id, mp)| mp.child.try_wait().ok().flatten().map(|_| id.clone()))
        .collect();
    for id in finished {
        procs.remove(&id);
    }

    let items: Vec<Value> = configs
        .into_iter()
        .map(|cfg| {
            let (state_str, pid, pgid) = if let Some(mp) = procs.get(&cfg.id) {
                ("running_managed", Some(mp.pid), Some(mp.pgid))
            } else if is_port_open(cfg.port) {
                ("running_external", find_pid_on_port(cfg.port), None)
            } else {
                ("stopped", None, None)
            };
            let logs: Vec<String> = logs_map
                .get(&cfg.id)
                .map(|dq| dq.iter().cloned().collect())
                .unwrap_or_default();

            json!({
                "id": cfg.id,
                "name": cfg.name,
                "group": cfg.group,
                "tags": cfg.tags,
                "cwd": cfg.cwd,
                "command": cfg.command,
                "port": cfg.port,
                "url": cfg.url,
                "autoOpen": cfg.auto_open,
                "autoStart": cfg.auto_start,
                "state": state_str,
                "pid": pid,
                "pgid": pgid,
                "logsCount": logs.len()
            })
        })
        .collect();

    json!(items)
}

fn build_radar_json(ctx: &ApiContext) -> Value {
    let configs = ctx.configs.lock().map(|c| c.clone()).unwrap_or_default();
    let by_port: HashMap<u16, String> = configs
        .iter()
        .filter(|c| c.port > 0)
        .map(|c| (c.port, c.name.clone()))
        .collect();

    let by_pid = scan_listening_ports_by_pid();
    let unique_pids: Vec<u32> = by_pid.keys().copied().collect();

    #[cfg(any(target_os = "macos", target_os = "linux"))]
    let (ps_map, cwd_map) = (
        crate::system_ops::get_ps_info(&unique_pids),
        crate::system_ops::get_lsof_cwds(&unique_pids),
    );
    #[cfg(target_os = "windows")]
    let (ps_map, cwd_map): (HashMap<u32, (Option<u32>, String)>, HashMap<u32, String>) =
        (HashMap::new(), HashMap::new());

    let mut items: Vec<Value> = by_pid
        .into_iter()
        .filter_map(|(pid, (proc_name, mut ports))| {
            ports.sort_unstable();
            let port = pick_preferred_ui_port(&ports);
            let (pgid, command_line) = ps_map
                .get(&pid)
                .cloned()
                .unwrap_or_else(|| (None, proc_name.clone()));
            let is_system = is_os_daemon(&proc_name, &command_line);
            if is_system {
                return None;
            }
            let cwd = cwd_map.get(&pid).cloned().unwrap_or_default();
            let (kind, mode) = classify_service(&proc_name, &command_line);
            let registered_app = ports.iter().find_map(|p| by_port.get(p).cloned());
            Some(json!({
                "pid": pid,
                "pgid": pgid,
                "port": port,
                "ports": ports,
                "processName": proc_name,
                "commandLine": command_line,
                "cwd": cwd,
                "kind": kind,
                "mode": mode,
                "registeredAppName": registered_app
            }))
        })
        .collect();

    items.sort_by_key(|v| v["port"].as_u64().unwrap_or(0));
    json!(items)
}

fn parse_tags_field(val: Option<&Value>) -> Option<Vec<String>> {
    let v = val?;
    if v.is_null() {
        return None;
    }
    if let Some(arr) = v.as_array() {
        let raw: Vec<String> = arr
            .iter()
            .filter_map(|item| item.as_str().map(|s| s.to_string()))
            .collect();
        return Some(normalize_tags(raw));
    }
    if let Some(s) = v.as_str() {
        let raw: Vec<String> = s.split(',').map(|part| part.to_string()).collect();
        return Some(normalize_tags(raw));
    }
    None
}

fn upsert_app(ctx: &ApiContext, body: &Value, id_override: Option<&str>) -> Result<AppConfig, String> {
    let name = body["name"].as_str().unwrap_or("").trim().to_string();
    let command = body["command"].as_str().unwrap_or("").trim().to_string();
    if name.is_empty() || command.is_empty() {
        return Err("Fields 'name' and 'command' are required.".into());
    }
    let id = id_override
        .map(|s| s.to_string())
        .or_else(|| body["id"].as_str().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()))
        .unwrap_or_else(|| {
            name.to_lowercase()
                .chars()
                .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
                .collect::<String>()
                .trim_matches('-')
                .to_string()
        });

    let port = body["port"].as_u64().unwrap_or(0) as u16;
    let final_id = if id.is_empty() { format!("app-{port}") } else { id };
    let parsed_tags = parse_tags_field(body.get("tags"));

    let mut configs = ctx.configs.lock().map_err(|e| e.to_string())?;
    let existing_tags = configs
        .iter()
        .find(|c| c.id == final_id)
        .map(|c| c.tags.clone())
        .unwrap_or_default();

    let cfg = AppConfig {
        id: final_id,
        name,
        cwd: body["cwd"].as_str().unwrap_or("~").trim().to_string(),
        command,
        port,
        url: body["url"]
            .as_str()
            .map(|s| s.trim().to_string())
            .unwrap_or_else(|| if port > 0 { format!("http://127.0.0.1:{port}") } else { String::new() }),
        auto_open: body["autoOpen"].as_bool().unwrap_or(false),
        auto_start: body["autoStart"].as_bool().unwrap_or(false),
        group: body["group"].as_str().unwrap_or("").trim().to_string(),
        tags: parsed_tags.unwrap_or(existing_tags),
    };

    if let Some(existing) = configs.iter_mut().find(|c| c.id == cfg.id) {
        *existing = cfg.clone();
    } else {
        configs.push(cfg.clone());
    }
    save_configs(&configs);
    let _ = ctx.app_handle.emit("apps-updated", ());
    Ok(cfg)
}

fn reorder_apps_by_ids(ctx: &ApiContext, body: &Value) -> Result<Vec<AppConfig>, String> {
    let arr = body["orderedIds"]
        .as_array()
        .ok_or_else(|| "Field 'orderedIds' (string array) is required.".to_string())?;
    let ordered_ids: Vec<String> = arr
        .iter()
        .filter_map(|v| v.as_str().map(|s| s.trim().to_string()))
        .filter(|s| !s.is_empty())
        .collect();

    let mut configs = ctx.configs.lock().map_err(|e| e.to_string())?;
    apply_reorder(&mut configs, &ordered_ids);
    save_configs(&configs);
    let out = configs.clone();
    drop(configs);
    let _ = ctx.app_handle.emit("apps-updated", ());
    Ok(out)
}

fn delete_app(ctx: &ApiContext, id: &str) -> Result<bool, String> {
    let mut configs = ctx.configs.lock().map_err(|e| e.to_string())?;
    let before = configs.len();
    configs.retain(|c| c.id != id);
    let removed = configs.len() < before;
    if removed {
        save_configs(&configs);
        let _ = ctx.app_handle.emit("apps-updated", ());
    }
    Ok(removed)
}

fn stop_app_by_id(ctx: &ApiContext, id: &str) -> Result<(), String> {
    let port = {
        let configs = ctx.configs.lock().map_err(|e| e.to_string())?;
        configs.iter().find(|c| c.id == id).map(|c| c.port).unwrap_or(0)
    };
    if let Some(mut mp) = ctx.processes.lock().map_err(|e| e.to_string())?.remove(id) {
        kill_process_group_or_pid(mp.pgid);
        let _ = mp.child.kill();
        let _ = mp.child.wait();
    }
    if let Some(ext_pid) = find_pid_on_port(port) {
        kill_single_pid(ext_pid);
    }
    push_log(&ctx.logs, &ctx.app_handle, id, "[api] Serviço encerrado.".into());
    let _ = ctx.app_handle.emit("apps-updated", ());
    Ok(())
}

fn start_group_by_name(ctx: &ApiContext, group: &str) -> Result<Vec<String>, String> {
    let configs = ctx.configs.lock().map(|c| c.clone()).unwrap_or_default();
    let targets: Vec<String> = configs
        .iter()
        .filter(|c| c.group.trim() == group.trim())
        .map(|c| c.id.clone())
        .collect();
    if targets.is_empty() {
        return Err(format!("Nenhum app encontrado no grupo '{group}'."));
    }

    let mut started = Vec::new();
    for id in targets {
        let already_managed = ctx
            .processes
            .lock()
            .map(|p| p.contains_key(&id))
            .unwrap_or(false);
        let port_open = configs
            .iter()
            .find(|c| c.id == id)
            .map(|c| c.port > 0 && is_port_open(c.port))
            .unwrap_or(false);
        if !already_managed && !port_open {
            spawn_managed_app_with_options(
                &ctx.app_handle,
                &configs,
                &ctx.processes,
                &ctx.logs,
                &id,
                true,
            )?;
            started.push(id);
        }
    }
    let _ = ctx.app_handle.emit("apps-updated", ());
    Ok(started)
}

fn stop_group_by_name(ctx: &ApiContext, group: &str) -> Result<Vec<String>, String> {
    let configs = ctx.configs.lock().map(|c| c.clone()).unwrap_or_default();
    let targets: Vec<String> = configs
        .iter()
        .filter(|c| c.group.trim() == group.trim())
        .map(|c| c.id.clone())
        .collect();
    if targets.is_empty() {
        return Err(format!("Nenhum app encontrado no grupo '{group}'."));
    }
    for id in &targets {
        stop_app_by_id(ctx, id)?;
    }
    Ok(targets)
}

fn start_tag_by_name(ctx: &ApiContext, tag: &str) -> Result<Vec<String>, String> {
    let configs = ctx.configs.lock().map(|c| c.clone()).unwrap_or_default();
    let targets: Vec<String> = configs
        .iter()
        .filter(|c| matches_tag(&c.tags, tag))
        .map(|c| c.id.clone())
        .collect();
    if targets.is_empty() {
        return Err(format!("Nenhum app encontrado com a tag '{tag}'."));
    }

    let mut started = Vec::new();
    for id in targets {
        let already_managed = ctx
            .processes
            .lock()
            .map(|p| p.contains_key(&id))
            .unwrap_or(false);
        let port_open = configs
            .iter()
            .find(|c| c.id == id)
            .map(|c| c.port > 0 && is_port_open(c.port))
            .unwrap_or(false);
        if !already_managed && !port_open {
            spawn_managed_app_with_options(
                &ctx.app_handle,
                &configs,
                &ctx.processes,
                &ctx.logs,
                &id,
                true,
            )?;
            started.push(id);
        }
    }
    let _ = ctx.app_handle.emit("apps-updated", ());
    Ok(started)
}

fn stop_tag_by_name(ctx: &ApiContext, tag: &str) -> Result<Vec<String>, String> {
    let configs = ctx.configs.lock().map(|c| c.clone()).unwrap_or_default();
    let targets: Vec<String> = configs
        .iter()
        .filter(|c| matches_tag(&c.tags, tag))
        .map(|c| c.id.clone())
        .collect();
    if targets.is_empty() {
        return Err(format!("Nenhum app encontrado com a tag '{tag}'."));
    }
    for id in &targets {
        stop_app_by_id(ctx, id)?;
    }
    Ok(targets)
}

fn get_keep_awake_status(ctx: &ApiContext) -> KeepAwakeStatus {
    ctx.caffeinate
        .lock()
        .map(|mut mgr| mgr.status())
        .unwrap_or(KeepAwakeStatus {
            active: false,
            mode: "system".to_string(),
            duration_minutes: None,
            expires_at: None,
        })
}

fn configure_keep_awake(ctx: &ApiContext, args: &Value) -> Result<KeepAwakeStatus, String> {
    let enabled = args["enabled"].as_bool().unwrap_or(true);
    let mode = args["mode"].as_str().map(|m| KeepAwakeMode::from_str(Some(m)));
    let duration_minutes = args["durationMinutes"].as_u64();

    let status = {
        let mut mgr = ctx.caffeinate.lock().map_err(|e| e.to_string())?;
        mgr.configure(enabled, mode, duration_minutes)?
    };
    let menu_item = ctx.caffeinate_menu.lock().ok().and_then(|g| g.clone());
    crate::sync_caffeinate_ui(&ctx.app_handle, &menu_item, &status);
    Ok(status)
}

fn handle_mcp(ctx: &ApiContext, body: &str) -> Value {
    let req: Value = match serde_json::from_str(body) {
        Ok(v) => v,
        Err(e) => return json!({ "jsonrpc": "2.0", "id": null, "error": { "code": -32700, "message": e.to_string() } }),
    };
    let id = req.get("id").cloned().unwrap_or(Value::Null);
    let method = req["method"].as_str().unwrap_or("");

    match method {
        "initialize" => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "protocolVersion": "2024-11-05",
                "capabilities": { "tools": {} },
                "serverInfo": { "name": "barao-launcher", "version": env!("CARGO_PKG_VERSION") }
            }
        }),
        "notifications/initialized" => json!({ "jsonrpc": "2.0", "id": id, "result": {} }),
        "tools/list" => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "tools": [
                    { "name": "list_apps", "description": "List all registered apps (including group, tags, and custom order) and their live status", "inputSchema": { "type": "object", "properties": {} } },
                    { "name": "upsert_app", "description": "Create or update an app in Barão Launcher", "inputSchema": { "type": "object", "properties": { "id": { "type": "string" }, "name": { "type": "string" }, "group": { "type": "string" }, "tags": { "type": "array", "items": { "type": "string" } }, "cwd": { "type": "string" }, "command": { "type": "string" }, "port": { "type": "integer" }, "url": { "type": "string" }, "autoOpen": { "type": "boolean" }, "autoStart": { "type": "boolean" } }, "required": ["name", "command"] } },
                    { "name": "reorder_apps", "description": "Reorder registered apps by passing orderedIds (unlisted IDs are preserved at the end)", "inputSchema": { "type": "object", "properties": { "orderedIds": { "type": "array", "items": { "type": "string" } } }, "required": ["orderedIds"] } },
                    { "name": "delete_app", "description": "Remove an app entry by id", "inputSchema": { "type": "object", "properties": { "id": { "type": "string" } }, "required": ["id"] } },
                    { "name": "start_app", "description": "Start a registered app by id", "inputSchema": { "type": "object", "properties": { "id": { "type": "string" } }, "required": ["id"] } },
                    { "name": "stop_app", "description": "Stop a running app and its process group by id", "inputSchema": { "type": "object", "properties": { "id": { "type": "string" } }, "required": ["id"] } },
                    { "name": "start_group", "description": "Start all stopped apps belonging to a project group", "inputSchema": { "type": "object", "properties": { "group": { "type": "string" } }, "required": ["group"] } },
                    { "name": "stop_group", "description": "Stop all running apps belonging to a project group", "inputSchema": { "type": "object", "properties": { "group": { "type": "string" } }, "required": ["group"] } },
                    { "name": "start_tag", "description": "Start all stopped apps matching a tag", "inputSchema": { "type": "object", "properties": { "tag": { "type": "string" } }, "required": ["tag"] } },
                    { "name": "stop_tag", "description": "Stop all running apps matching a tag", "inputSchema": { "type": "object", "properties": { "tag": { "type": "string" } }, "required": ["tag"] } },
                    { "name": "discover_services", "description": "Inspect all active listening services and ports on the machine", "inputSchema": { "type": "object", "properties": {} } },
                    { "name": "get_app_logs", "description": "Read recent stdout/stderr logs of an app", "inputSchema": { "type": "object", "properties": { "id": { "type": "string" } }, "required": ["id"] } },
                    { "name": "get_keep_awake", "description": "Get current Keep Awake status, mode, and remaining timer", "inputSchema": { "type": "object", "properties": {} } },
                    { "name": "set_keep_awake", "description": "Enable, disable, or configure Keep Awake (display or system, optional durationMinutes)", "inputSchema": { "type": "object", "properties": { "enabled": { "type": "boolean" }, "mode": { "type": "string", "enum": ["display", "system"] }, "durationMinutes": { "type": "integer" } }, "required": ["enabled"] } }
                ]
            }
        }),
        "tools/call" => {
            let tool_name = req["params"]["name"].as_str().unwrap_or("");
            let args = &req["params"]["arguments"];
            let out: Result<Value, String> = match tool_name {
                "list_apps" => Ok(build_apps_json(ctx)),
                "discover_services" => Ok(build_radar_json(ctx)),
                "upsert_app" => upsert_app(ctx, args, None).map(|c| json!(c)),
                "reorder_apps" => reorder_apps_by_ids(ctx, args).map(|list| {
                    let ids: Vec<String> = list.into_iter().map(|c| c.id).collect();
                    json!({ "ok": true, "orderedIds": ids })
                }),
                "delete_app" => {
                    let target = args["id"].as_str().unwrap_or("");
                    delete_app(ctx, target).map(|ok| json!({ "deleted": ok, "id": target }))
                }
                "start_app" => {
                    let target = args["id"].as_str().unwrap_or("");
                    let configs = ctx.configs.lock().map(|c| c.clone()).unwrap_or_default();
                    let res = spawn_managed_app(&ctx.app_handle, &configs, &ctx.processes, &ctx.logs, target);
                    let _ = ctx.app_handle.emit("apps-updated", ());
                    res.map(|_| json!({ "started": target }))
                }
                "stop_app" => {
                    let target = args["id"].as_str().unwrap_or("");
                    stop_app_by_id(ctx, target).map(|_| json!({ "stopped": target }))
                }
                "start_group" => {
                    let group = args["group"].as_str().unwrap_or("");
                    start_group_by_name(ctx, group).map(|ids| json!({ "group": group, "started": ids }))
                }
                "stop_group" => {
                    let group = args["group"].as_str().unwrap_or("");
                    stop_group_by_name(ctx, group).map(|ids| json!({ "group": group, "stopped": ids }))
                }
                "start_tag" => {
                    let tag = args["tag"].as_str().unwrap_or("");
                    start_tag_by_name(ctx, tag).map(|ids| json!({ "tag": tag, "started": ids }))
                }
                "stop_tag" => {
                    let tag = args["tag"].as_str().unwrap_or("");
                    stop_tag_by_name(ctx, tag).map(|ids| json!({ "tag": tag, "stopped": ids }))
                }
                "get_app_logs" => {
                    let target = args["id"].as_str().unwrap_or("");
                    let logs = ctx.logs.lock().unwrap();
                    let lines: Vec<String> = logs.get(target).map(|d| d.iter().cloned().collect()).unwrap_or_default();
                    Ok(json!({ "id": target, "logs": lines }))
                }
                "get_keep_awake" => Ok(json!(get_keep_awake_status(ctx))),
                "set_keep_awake" => configure_keep_awake(ctx, args).map(|s| json!(s)),
                _ => Err(format!("Unknown tool: {tool_name}")),
            };
            match out {
                Ok(val) => json!({
                    "jsonrpc": "2.0",
                    "id": id,
                    "result": { "content": [{ "type": "text", "text": serde_json::to_string_pretty(&val).unwrap_or_default() }] }
                }),
                Err(msg) => json!({
                    "jsonrpc": "2.0",
                    "id": id,
                    "result": { "isError": true, "content": [{ "type": "text", "text": msg }] }
                }),
            }
        }
        _ => json!({ "jsonrpc": "2.0", "id": id, "error": { "code": -32601, "message": format!("Method not found: {method}") } }),
    }
}

fn handle_connection(mut stream: TcpStream, ctx: ApiContext) {
    let Some((method, path, body)) = read_http_request(&mut stream) else {
        return;
    };

    match (method.as_str(), path.as_str()) {
        ("GET", "/health") => write_json(&mut stream, 200, json!({ "ok": true, "version": env!("CARGO_PKG_VERSION"), "mcp": "/mcp" })),
        ("GET", "/api/apps") => write_json(&mut stream, 200, build_apps_json(&ctx)),
        ("GET", "/api/radar") => write_json(&mut stream, 200, build_radar_json(&ctx)),
        ("GET", "/api/keep-awake") => write_json(&mut stream, 200, json!(get_keep_awake_status(&ctx))),
        ("POST", "/api/keep-awake") => {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            match configure_keep_awake(&ctx, &parsed) {
                Ok(status) => write_json(&mut stream, 200, json!(status)),
                Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
            }
        }
        ("POST", "/api/groups/start") => {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            let group = parsed["group"].as_str().unwrap_or("");
            match start_group_by_name(&ctx, group) {
                Ok(ids) => write_json(&mut stream, 200, json!({ "ok": true, "group": group, "started": ids })),
                Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
            }
        }
        ("POST", "/api/groups/stop") => {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            let group = parsed["group"].as_str().unwrap_or("");
            match stop_group_by_name(&ctx, group) {
                Ok(ids) => write_json(&mut stream, 200, json!({ "ok": true, "group": group, "stopped": ids })),
                Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
            }
        }
        ("POST", "/api/tags/start") => {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            let tag = parsed["tag"].as_str().unwrap_or("");
            match start_tag_by_name(&ctx, tag) {
                Ok(ids) => write_json(&mut stream, 200, json!({ "ok": true, "tag": tag, "started": ids })),
                Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
            }
        }
        ("POST", "/api/tags/stop") => {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            let tag = parsed["tag"].as_str().unwrap_or("");
            match stop_tag_by_name(&ctx, tag) {
                Ok(ids) => write_json(&mut stream, 200, json!({ "ok": true, "tag": tag, "stopped": ids })),
                Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
            }
        }
        ("POST", "/api/apps/reorder") | ("PUT", "/api/apps/reorder") => {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            match reorder_apps_by_ids(&ctx, &parsed) {
                Ok(list) => {
                    let ids: Vec<String> = list.into_iter().map(|c| c.id).collect();
                    write_json(&mut stream, 200, json!({ "ok": true, "orderedIds": ids }))
                }
                Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
            }
        }
        ("POST", "/api/apps") => {
            let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
            match upsert_app(&ctx, &parsed, None) {
                Ok(cfg) => write_json(&mut stream, 201, json!(cfg)),
                Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
            }
        }
        ("POST", "/mcp") => {
            let resp = handle_mcp(&ctx, &body);
            write_json(&mut stream, 200, resp);
        }
        (m, p) if p.starts_with("/api/apps/") => {
            let rest = &p["/api/apps/".len()..];
            if let Some(id) = rest.strip_suffix("/start") {
                if m == "POST" {
                    let configs = ctx.configs.lock().map(|c| c.clone()).unwrap_or_default();
                    let res = spawn_managed_app(&ctx.app_handle, &configs, &ctx.processes, &ctx.logs, id);
                    let _ = ctx.app_handle.emit("apps-updated", ());
                    return match res {
                        Ok(_) => write_json(&mut stream, 200, json!({ "ok": true, "started": id })),
                        Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
                    };
                }
            } else if let Some(id) = rest.strip_suffix("/stop") {
                if m == "POST" {
                    return match stop_app_by_id(&ctx, id) {
                        Ok(_) => write_json(&mut stream, 200, json!({ "ok": true, "stopped": id })),
                        Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
                    };
                }
            } else if !rest.contains('/') {
                if m == "PUT" {
                    let parsed: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
                    return match upsert_app(&ctx, &parsed, Some(rest)) {
                        Ok(cfg) => write_json(&mut stream, 200, json!(cfg)),
                        Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
                    };
                } else if m == "DELETE" {
                    return match delete_app(&ctx, rest) {
                        Ok(true) => write_json(&mut stream, 200, json!({ "ok": true, "deleted": rest })),
                        Ok(false) => write_json(&mut stream, 404, json!({ "error": "App not found" })),
                        Err(e) => write_json(&mut stream, 400, json!({ "error": e })),
                    };
                }
            }
            write_json(&mut stream, 404, json!({ "error": "Route not found" }));
        }
        _ => write_json(&mut stream, 404, json!({ "error": "Route not found" })),
    }
}
