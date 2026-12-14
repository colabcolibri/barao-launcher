use serde::{Deserialize, Serialize};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

#[cfg(target_os = "windows")]
mod win_power {
    pub const ES_CONTINUOUS: u32 = 0x8000_0000;
    pub const ES_SYSTEM_REQUIRED: u32 = 0x0000_0001;
    pub const ES_DISPLAY_REQUIRED: u32 = 0x0000_0002;

    #[link(name = "kernel32")]
    extern "system" {
        pub fn SetThreadExecutionState(es_flags: u32) -> u32;
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum KeepAwakeMode {
    /// Prevent display sleep only.
    Display,
    /// Prevent both display and system idle sleep.
    System,
}

impl KeepAwakeMode {
    pub fn from_str(value: Option<&str>) -> Self {
        match value {
            Some("display") => Self::Display,
            _ => Self::System,
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Display => "display",
            Self::System => "system",
        }
    }

    #[cfg(target_os = "macos")]
    fn caffeinate_flag(&self) -> &'static str {
        match self {
            Self::Display => "-d",
            Self::System => "-di",
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KeepAwakeStatus {
    pub active: bool,
    pub mode: String,
    pub duration_minutes: Option<u64>,
    pub expires_at: Option<u64>,
}

/// Manages the OS keep-awake assertion across macOS (`caffeinate`),
/// Linux (`systemd-inhibit`), and Windows (`SetThreadExecutionState`).
pub struct CaffeinateManager {
    child: Option<Child>,
    #[cfg(target_os = "windows")]
    win_active: bool,
    mode: KeepAwakeMode,
    duration_minutes: Option<u64>,
    expires_at: Option<u64>,
}

pub type CaffeinateState = Arc<Mutex<CaffeinateManager>>;

fn now_epoch_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

impl CaffeinateManager {
    pub fn new() -> Self {
        Self {
            child: None,
            #[cfg(target_os = "windows")]
            win_active: false,
            mode: KeepAwakeMode::System,
            duration_minutes: None,
            expires_at: None,
        }
    }

    /// Returns true if the keep-awake assertion is still active.
    pub fn is_active(&mut self) -> bool {
        if let Some(exp) = self.expires_at {
            if now_epoch_secs() >= exp {
                self.stop();
                return false;
            }
        }

        #[cfg(target_os = "windows")]
        {
            return self.win_active;
        }

        #[cfg(not(target_os = "windows"))]
        {
            if let Some(child) = self.child.as_mut() {
                match child.try_wait() {
                    Ok(None) => return true,
                    Ok(Some(_)) | Err(_) => {
                        self.child = None;
                        self.expires_at = None;
                    }
                }
            }
            false
        }
    }

    /// Returns the full current status snapshot.
    pub fn status(&mut self) -> KeepAwakeStatus {
        let active = self.is_active();
        KeepAwakeStatus {
            active,
            mode: self.mode.as_str().to_string(),
            duration_minutes: self.duration_minutes,
            expires_at: if active { self.expires_at } else { None },
        }
    }

    /// Starts the keep-awake assertion with the given mode and optional duration in minutes.
    pub fn start(
        &mut self,
        mode: KeepAwakeMode,
        duration_minutes: Option<u64>,
    ) -> Result<KeepAwakeStatus, String> {
        self.stop();
        self.mode = mode;
        self.duration_minutes = duration_minutes.filter(|&m| m > 0);

        #[cfg(target_os = "macos")]
        {
            let mut cmd = Command::new("caffeinate");
            cmd.arg(mode.caffeinate_flag())
                .arg("-w")
                .arg(std::process::id().to_string());
            if let Some(mins) = self.duration_minutes {
                cmd.arg("-t").arg((mins * 60).to_string());
            }
            let child = cmd
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| format!("Falha ao iniciar caffeinate: {e}"))?;
            self.child = Some(child);
            self.expires_at = self.duration_minutes.map(|mins| now_epoch_secs() + mins * 60);
            Ok(self.status())
        }

        #[cfg(target_os = "linux")]
        {
            let duration_arg = self
                .duration_minutes
                .map(|m| format!("{}", m * 60))
                .unwrap_or_else(|| "infinity".to_string());
            let what = match mode {
                KeepAwakeMode::Display => "idle",
                KeepAwakeMode::System => "idle:sleep",
            };
            let child = Command::new("systemd-inhibit")
                .args([
                    &format!("--what={what}"),
                    "--who=Barão Launcher",
                    "--why=Keep Awake",
                    "sleep",
                    &duration_arg,
                ])
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| format!("Falha ao iniciar systemd-inhibit: {e}"))?;
            self.child = Some(child);
            self.expires_at = self.duration_minutes.map(|mins| now_epoch_secs() + mins * 60);
            Ok(self.status())
        }

        #[cfg(target_os = "windows")]
        {
            let flags = match mode {
                KeepAwakeMode::Display => {
                    win_power::ES_CONTINUOUS | win_power::ES_DISPLAY_REQUIRED
                }
                KeepAwakeMode::System => {
                    win_power::ES_CONTINUOUS
                        | win_power::ES_DISPLAY_REQUIRED
                        | win_power::ES_SYSTEM_REQUIRED
                }
            };
            let prev = unsafe { win_power::SetThreadExecutionState(flags) };
            if prev == 0 {
                return Err("Falha ao ativar Keep Awake via SetThreadExecutionState.".into());
            }
            self.win_active = true;
            self.expires_at = self.duration_minutes.map(|mins| now_epoch_secs() + mins * 60);
            Ok(self.status())
        }

        #[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
        {
            Err("Keep Awake não é suportado neste sistema operacional.".into())
        }
    }

    /// Stops the keep-awake assertion if active.
    pub fn stop(&mut self) {
        if let Some(mut child) = self.child.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        #[cfg(target_os = "windows")]
        if self.win_active {
            unsafe {
                win_power::SetThreadExecutionState(win_power::ES_CONTINUOUS);
            }
            self.win_active = false;
        }
        self.expires_at = None;
    }

    /// Applies an explicit enabled state, mode, and optional duration.
    pub fn configure(
        &mut self,
        enabled: bool,
        mode: Option<KeepAwakeMode>,
        duration_minutes: Option<u64>,
    ) -> Result<KeepAwakeStatus, String> {
        let next_mode = mode.unwrap_or(self.mode);
        self.mode = next_mode;
        if enabled {
            self.start(next_mode, duration_minutes)
        } else {
            self.duration_minutes = duration_minutes.filter(|&m| m > 0);
            self.stop();
            Ok(self.status())
        }
    }

    /// Toggles the keep-awake state preserving the last selected mode & duration.
    pub fn toggle(&mut self) -> Result<KeepAwakeStatus, String> {
        let next = !self.is_active();
        let mode = self.mode;
        let duration = self.duration_minutes;
        self.configure(next, Some(mode), duration)
    }
}

impl Drop for CaffeinateManager {
    fn drop(&mut self) {
        self.stop();
    }
}
