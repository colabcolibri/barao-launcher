<p align="center">
  <img src="docs/barao-launcher-cover.jpg" alt="Barão Launcher — Your local mini-apps in one place" width="100%" />
</p>

<p align="center">
  <img src="public/barao-logo.jpg" alt="Barão Logo" width="88" />
</p>

<p align="center">
  🇧🇷 <a href="README.md">Português</a> | 🇺🇸 English
</p>

<h1 align="center">Barão Launcher</h1>

<p align="center">
  <strong>A lightweight, single control panel to start, organize, and monitor all your local browser-based mini-apps — on macOS, Windows, and Linux.</strong><br />
  No more juggling terminal windows, memorizing commands (`pnpm start`, `pnpm dev`, `python...`), or hunting down which port each tool runs on.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-v2-FFC131?style=flat-square&logo=tauri&logoColor=black" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-Native-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/macOS_%7C_Windows_%7C_Linux-Cross--Platform-10b981?style=flat-square" alt="macOS | Windows | Linux" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <a href="https://github.com/colabcolibri/barao-launcher/releases">
    <img src="https://img.shields.io/badge/Download-GitHub%20Releases-059669?style=for-the-badge&logo=github&logoColor=white" alt="Download on GitHub Releases" />
  </a>
</p>

---

## The Scenario (and the Pain)

Most **personal mini-apps and custom local tools** today are built as local web apps — meant to run right in your **browser** (`http://127.0.0.1:3333`, `localhost:5173`, `localhost:8000`...).

They are fast and lightweight to build, but day-to-day usage quickly turns into a puzzle:
- `cd ~/projects/app-a` → `pnpm start` → port `3333`
- `cd ~/projects/app-b` → `pnpm dev` → port `5173`
- `cd ~/projects/app-c` → `python app.py` → port `8000`

Before long, you have half a dozen terminal windows open, forget which folder holds which app, and accidentally leave zombie processes holding ports open.

---

## What Barão Launcher Does

- **One place for everything:** register each tool once (name, folder, command, port, URL) and start, restart, or stop it in **1 click**.
- **Auto-opens in your browser:** once the port is ready, the Launcher opens the right page automatically.
- **Live logs without terminal clutter:** stream `stdout`/`stderr` directly inside the UI.
- **Real-time System Radar:** discovers everything already listening on your machine (even started outside the Launcher), shows active ports, and lets you open, save as an app, or terminate in 1 click.
- **Clean shutdown (zero orphan processes):** stopping an app or quitting from the tray terminates the entire process group cleanly.
- **Bilingual UI:** built-in **PT-BR / EN-US** toggle with zero hardcoded strings.

---

## Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <strong>My Apps + Live Logs</strong><br />
      <img src="docs/screenshot-apps.png" alt="Barão Launcher — My Apps and Live Logs" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Real-time System Radar</strong><br />
      <img src="docs/screenshot-radar.png" alt="Barão Launcher — System Radar" width="100%" />
    </td>
  </tr>
</table>

---

## Download & Installation

Download the installer for your OS on **[GitHub Releases](https://github.com/colabcolibri/barao-launcher/releases)**:

- **macOS (`.dmg`)**
- **Windows (`.exe` / `.msi`)**
- **Linux (`.AppImage` / `.deb`)**

> **Unsigned binary notice (macOS & Windows):**  
> As a free open-source project without paid code-signing certificates yet, your OS may show a security prompt on first launch:
> - **macOS:** right-click the app → **Open** (or *System Settings → Privacy & Security → Open Anyway*).
> - **Windows:** on the *Windows SmartScreen* prompt, click **More info → Run anyway**.
> - **Linux:** no code-signing required; for `.AppImage`, make it executable (`chmod +x *.AppImage`) before running.

---

## Local REST API & MCP for AI Agents

While Barão Launcher is running, it exposes a local-only API on **`http://127.0.0.1:47333`** so AI agents and scripts can register, edit, remove, start, stop, and inspect apps:

- **MCP (JSON-RPC 2.0):** `POST http://127.0.0.1:47333/mcp`
  - Tools: `list_apps`, `upsert_app`, `delete_app`, `start_app`, `stop_app`, `discover_services`, `get_app_logs`
- **REST JSON:**
  - `GET /health`
  - `GET /api/apps` • `POST /api/apps` • `PUT /api/apps/:id` • `DELETE /api/apps/:id`
  - `POST /api/apps/:id/start` • `POST /api/apps/:id/stop`
  - `GET /api/radar`

---

## For Developers (Build from Source)

- **Node.js** `>= 20` + **pnpm**
- **Rust** (`rustc` + `cargo`)
- **Linux deps:** `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`, `lsof`

```bash
pnpm install
pnpm tauri:dev     # development mode
pnpm tauri:build   # production bundle
```

---

## License

**MIT** — see [LICENSE](LICENSE).
