mod caffeinate;
mod config_store;
mod mcp_api;
mod models;
mod process_manager;
mod system_ops;

use caffeinate::{CaffeinateManager, CaffeinateState, KeepAwakeMode, KeepAwakeStatus};
use config_store::{load_configs, save_configs};
use mcp_api::{start_local_api_server, ApiContext};
use models::{apply_reorder, matches_tag, normalize_tags, AppConfig, AppStatus, DiscoveredService};
use process_manager::{
    push_log, spawn_managed_app, spawn_managed_app_with_options, stop_all_managed, LauncherState,
};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use system_ops::{
    classify_service, find_pid_on_port, is_os_daemon, is_port_open, kill_process_group_or_pid,
    kill_single_pid, open_url_in_browser, pick_preferred_ui_port, scan_listening_ports_by_pid,
};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent, Wry};

struct CaffeinateMenuHandle(Arc<Mutex<Option<MenuItem<Wry>>>>);

fn caffeinate_menu_label(status: &KeepAwakeStatus) -> String {
    if !status.active {
        return "Keep Awake (Caffeinate): OFF".to_string();
    }
    let mode_label = if status.mode == "display" {
        "Só Tela"
    } else {
        "Tela + Sistema"
    };
    match status.duration_minutes {
        Some(mins) => format!("Keep Awake: ON ({mode_label} • {mins}m) ✓"),
        None => format!("Keep Awake: ON ({mode_label}) ✓"),
    }
}

pub(crate) fn sync_caffeinate_ui(
    app_handle: &AppHandle,
    menu_handle: &Option<MenuItem<Wry>>,
    status: &KeepAwakeStatus,
) {
    if let Some(item) = menu_handle {
        let _ = item.set_text(caffeinate_menu_label(status));
    }
    let _ = app_handle.emit("caffeinate-changed", status);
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

    let by_pid = scan_listening_ports_by_pid();
    let unique_pids: Vec<u32> = by_pid.keys().copied().collect();

    #[cfg(any(target_os = "macos", target_os = "linux"))]
    let (ps_map, cwd_map) = (
        system_ops::get_ps_info(&unique_pids),
        system_ops::get_lsof_cwds(&unique_pids),
    );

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

    let finished: Vec<String> = procs
        .iter_mut()
        .filter_map(|(id, mp)| mp.child.try_wait().ok().flatten().map(|_| id.clone()))
        .collect();
    for id in finished {
        procs.remove(&id);
    }

    configs
        .into_iter()
        .map(|cfg| {
            let (state_str, pid, pgid) = if let Some(mp) = procs.get(&cfg.id) {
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
                group: cfg.group,
                tags: cfg.tags,
                state: state_str,
                pid,
                pgid,
                logs,
            }
        })
        .collect()
}

#[tauri::command]
fn save_app_config(state: State<LauncherState>, mut config: AppConfig) -> Result<Vec<AppConfig>, String> {
    if config.name.trim().is_empty() || config.command.trim().is_empty() {
        return Err("Preencha nome e comando.".into());
    }
    config.group = config.group.trim().to_string();
    config.tags = normalize_tags(config.tags);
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
fn reorder_apps(
    app_handle: AppHandle,
    state: State<LauncherState>,
    ordered_ids: Vec<String>,
) -> Result<Vec<AppConfig>, String> {
    let mut configs = state.configs.lock().map_err(|e| e.to_string())?;
    apply_reorder(&mut configs, &ordered_ids);
    save_configs(&configs);
    let cloned = configs.clone();
    drop(configs);
    let _ = app_handle.emit("apps-updated", ());
    Ok(cloned)
}

#[tauri::command]
fn delete_app_config(state: State<LauncherState>, id: String) -> Result<Vec<AppConfig>, String> {
    let mut configs = state.configs.lock().map_err(|e| e.to_string())?;
    configs.retain(|c| c.id != id);
    save_configs(&configs);
    Ok(configs.clone())
}

#[tauri::command]
fn start_app(
    app_handle: AppHandle,
    state: State<LauncherState>,
    id: String,
    skip_auto_open: Option<bool>,
) -> Result<(), String> {
    let configs = state.configs.lock().map_err(|e| e.to_string())?.clone();
    spawn_managed_app_with_options(
        &app_handle,
        &configs,
        &state.processes,
        &state.logs,
        &id,
        !skip_auto_open.unwrap_or(false),
    )
}

fn stop_app_internal(app_handle: &AppHandle, state: &LauncherState, id: &str) -> Result<(), String> {
    let port = {
        let configs = state.configs.lock().map_err(|e| e.to_string())?;
        configs.iter().find(|c| c.id == id).map(|c| c.port).unwrap_or(0)
    };

    if let Some(mut mp) = state
        .processes
        .lock()
        .map_err(|e| e.to_string())?
        .remove(id)
    {
        kill_process_group_or_pid(mp.pgid);
        let _ = mp.child.kill();
        let _ = mp.child.wait();
    }

    if let Some(ext_pid) = find_pid_on_port(port) {
        kill_single_pid(ext_pid);
    }

    push_log(
        &state.logs,
        app_handle,
        id,
        "[launcher] Grupo de processos encerrado (sem órfãos).".into(),
    );
    Ok(())
}

#[tauri::command]
fn stop_app(app_handle: AppHandle, state: State<LauncherState>, id: String) -> Result<(), String> {
    stop_app_internal(&app_handle, &state, &id)
}

#[tauri::command]
fn start_group(app_handle: AppHandle, state: State<LauncherState>, group: String) -> Result<(), String> {
    let configs = state.configs.lock().map_err(|e| e.to_string())?.clone();
    let targets: Vec<String> = configs
        .iter()
        .filter(|c| c.group.trim() == group.trim())
        .map(|c| c.id.clone())
        .collect();

    for id in targets {
        let already_managed = state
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
                &app_handle,
                &configs,
                &state.processes,
                &state.logs,
                &id,
                true,
            )?;
        }
    }
    Ok(())
}

#[tauri::command]
fn stop_group(app_handle: AppHandle, state: State<LauncherState>, group: String) -> Result<(), String> {
    let configs = state.configs.lock().map_err(|e| e.to_string())?.clone();
    for cfg in configs.iter().filter(|c| c.group.trim() == group.trim()) {
        stop_app_internal(&app_handle, &state, &cfg.id)?;
    }
    Ok(())
}

#[tauri::command]
fn start_tag(app_handle: AppHandle, state: State<LauncherState>, tag: String) -> Result<(), String> {
    let configs = state.configs.lock().map_err(|e| e.to_string())?.clone();
    let targets: Vec<String> = configs
        .iter()
        .filter(|c| matches_tag(&c.tags, &tag))
        .map(|c| c.id.clone())
        .collect();

    for id in targets {
        let already_managed = state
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
                &app_handle,
                &configs,
                &state.processes,
                &state.logs,
                &id,
                true,
            )?;
        }
    }
    Ok(())
}

#[tauri::command]
fn stop_tag(app_handle: AppHandle, state: State<LauncherState>, tag: String) -> Result<(), String> {
    let configs = state.configs.lock().map_err(|e| e.to_string())?.clone();
    for cfg in configs.iter().filter(|c| matches_tag(&c.tags, &tag)) {
        stop_app_internal(&app_handle, &state, &cfg.id)?;
    }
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

#[tauri::command]
fn get_caffeinate_status(state: State<CaffeinateState>) -> KeepAwakeStatus {
    state
        .lock()
        .map(|mut mgr| mgr.status())
        .unwrap_or(KeepAwakeStatus {
            active: false,
            mode: "system".to_string(),
            duration_minutes: None,
            expires_at: None,
        })
}

#[tauri::command]
fn set_caffeinate_enabled(
    app_handle: AppHandle,
    state: State<CaffeinateState>,
    menu_state: State<CaffeinateMenuHandle>,
    enabled: bool,
    mode: Option<String>,
    duration_minutes: Option<u64>,
) -> Result<KeepAwakeStatus, String> {
    let status = {
        let mut mgr = state.lock().map_err(|e| e.to_string())?;
        let parsed_mode = mode.as_deref().map(|m| KeepAwakeMode::from_str(Some(m)));
        mgr.configure(enabled, parsed_mode, duration_minutes)?
    };
    let menu_item = menu_state.0.lock().ok().and_then(|g| g.clone());
    sync_caffeinate_ui(&app_handle, &menu_item, &status);
    Ok(status)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_configs = load_configs();
    let configs = Arc::new(Mutex::new(initial_configs.clone()));
    let processes = Arc::new(Mutex::new(HashMap::new()));
    let logs = Arc::new(Mutex::new(HashMap::new()));

    let state = LauncherState {
        configs: Arc::clone(&configs),
        processes: Arc::clone(&processes),
        logs: Arc::clone(&logs),
    };
    let caffeinate_state: CaffeinateState = Arc::new(Mutex::new(CaffeinateManager::new()));
    let caffeinate_menu_handle = Arc::new(Mutex::new(None));

    let processes_for_tray = Arc::clone(&processes);
    let configs_for_api = Arc::clone(&configs);
    let caffeinate_for_tray = Arc::clone(&caffeinate_state);
    let caffeinate_menu_for_setup = Arc::clone(&caffeinate_menu_handle);

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(state)
        .manage(caffeinate_state)
        .manage(CaffeinateMenuHandle(caffeinate_menu_handle))
        .setup(move |app| {
            let show_i = MenuItem::with_id(app, "show", "Abrir Barão Launcher", true, None::<&str>)?;
            let initial_caff = KeepAwakeStatus {
                active: false,
                mode: "system".to_string(),
                duration_minutes: None,
                expires_at: None,
            };
            let caff_i = MenuItem::with_id(
                app,
                "caffeinate",
                caffeinate_menu_label(&initial_caff),
                true,
                None::<&str>,
            )?;
            if let Ok(mut guard) = caffeinate_menu_for_setup.lock() {
                *guard = Some(caff_i.clone());
            }
            let quit_i = MenuItem::with_id(app, "quit", "Sair (Encerrar Apps)", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &caff_i, &quit_i])?;

            #[cfg(target_os = "macos")]
            let icon = Some(tauri::include_image!("icons/tray-icon.png"));
            #[cfg(not(target_os = "macos"))]
            let icon = app.default_window_icon().cloned();

            let procs_quit = Arc::clone(&processes_for_tray);
            let caff_tray_click = Arc::clone(&caffeinate_for_tray);
            let caff_menu_click = Some(caff_i.clone());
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
                    "caffeinate" => {
                        if let Ok(mut mgr) = caff_tray_click.lock() {
                            if let Ok(status) = mgr.toggle() {
                                sync_caffeinate_ui(app, &caff_menu_click, &status);
                            }
                        }
                    }
                    "quit" => {
                        if let Ok(mut mgr) = caff_tray_click.lock() {
                            mgr.stop();
                        }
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
            #[cfg(target_os = "macos")]
            {
                tray = tray.icon_as_template(true);
            }
            let _ = tray.build(app)?;

            let handle = app.handle().clone();
            start_local_api_server(ApiContext {
                app_handle: handle.clone(),
                configs: Arc::clone(&configs_for_api),
                processes: Arc::clone(&processes),
                logs: Arc::clone(&logs),
                caffeinate: Arc::clone(&caffeinate_for_tray),
                caffeinate_menu: Arc::clone(&caffeinate_menu_for_setup),
            });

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
            reorder_apps,
            delete_app_config,
            start_app,
            stop_app,
            start_group,
            stop_group,
            start_tag,
            stop_tag,
            open_app_url,
            clear_app_logs,
            get_caffeinate_status,
            set_caffeinate_enabled
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao iniciar Barão Launcher");
}
