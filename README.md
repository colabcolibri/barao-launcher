<p align="center">
  <img src="docs/barao-launcher-cover.jpg" alt="Barão Launcher — Operador Local de Apps, Portas e Serviços" width="100%" />
</p>

<p align="center">
  <img src="public/barao-logo.jpg" alt="Logo Barão" width="88" />
</p>

<h1 align="center">Barão Launcher</h1>

<p align="center">
  <strong>Operador local de mini-apps, portas e serviços em segundo plano para macOS e Windows</strong><br />
  Um painel único leve (~12 MB em Tauri v2 + Rust) para iniciar, monitorar, abrir e encerrar qualquer servidor local sem abrir dezenas de terminais.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-v2-FFC131?style=flat-square&logo=tauri&logoColor=black" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-1.97%2B-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/macOS_%26_Windows-Cross--Platform-10b981?style=flat-square" alt="macOS & Windows" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
</p>

---

## Por que o Barão Launcher existe?

Hoje qualquer pessoa — programador ou não — cria mini-aplicações locais em minutos (com IA, Node.js, Vite, Python, Mailpit, Docker). O problema começa no dia seguinte:

- *"Em qual pasta estava aquele app mesmo?"*
- *"Era `pnpm start`, `npm run dev` ou `python app.py`?"*
- *"Em qual porta ele rodava? `3333`, `5173`, `8025`?"*
- *"Fechei o terminal sem querer e o processo ficou preso na porta como zumbi."*

Empacotar **cada mini-app** como um aplicativo desktop separado (`.app` / `.exe` de 100 MB+) gera peso, manutenção duplicada e desperdício. O **Barão Launcher** resolve isso com uma arquitetura simples: **mantenha seus apps leves como web apps locais (`127.0.0.1`) e tenha um único operador nativo para rodar, vigiar e organizar todos eles.**

---

## Principais Recursos

- **Controle Completo (`Start` / `Stop` / `Restart`):** inicie e pare qualquer comando local (`pnpm start`, `pnpm dev`, `mailpit`, `uvicorn`, etc.) em 1 clique, com suporte a **`autoStart`** ao abrir o Launcher e abertura automática da URL no navegador.
- **Zero Processos Órfãos (`Process Group` / `PGID`):** no macOS/Linux, cada app nasce como líder de seu próprio grupo de processos (`process_group(0)`). Ao parar o app ou sair pelo Menu Bar, **toda a árvore de filhos** (`sh` → `pnpm` → `concurrently` → `node` + `vite`) é encerrada de forma limpa (`-PGID`). No Windows, encerra a árvore inteira via `taskkill /T /F`.
- **Radar do Sistema em Tempo Real:** detecta **todas as portas TCP abertas** no sistema, agrupando processos multi-porta por PID (ex.: **Mailpit** exibindo `:8025` Web UI + `:1025` SMTP juntos), classificando stack (`Node / JS`, `Python`, `Rust`, `E-mail Local`, `Docker`, `Banco / Cache`) e modo (`dev` vs `start / bg`), com filtro para ocultar daemons do sistema operacional e botão **Salvar como App no Launcher**.
- **Console de Logs ao Vivo:** streaming em tempo real de `stdout` e `stderr` direto na interface.
- **Menu Bar (macOS) & System Tray (Windows):** ao fechar a janela, o Launcher continua discreto na bandeja do sistema mantendo seus serviços ativos.
- **macOS GUI `PATH` Inteligente:** injeta automaticamente caminhos de ferramentas locais (`/opt/homebrew/bin`, `/usr/local/bin`, `~/.local/bin`, `~/.cargo/bin`, `~/Library/pnpm`) via `zsh -lc` para que comandos instalados via Homebrew/pnpm funcionem mesmo quando o `.app` é aberto pelo Spotlight/Applications.
- **Seletor Nativo de Pastas + UX Padrão Barão:** integração com `tauri-plugin-dialog` (Finder / Explorer), notificações **Sonner** e estrutura **i18n por domínios** (`src/i18n/pt-BR/`).

---

## Arquitetura

```text
barao-launcher/
├── docs/                       # Capa do README e artes de divulgação
├── public/barao-logo.jpg       # Mascote oficial do Barão
├── src/
│   ├── i18n/pt-BR/launcher.js  # Dicionário de textos organizado por domínio
│   └── App.jsx                 # Painel Meus Apps, Logs ao vivo e Radar do Sistema
└── src-tauri/
    ├── capabilities/           # Permissões Tauri v2 (default + dialog)
    ├── icons/                  # Ícones multiplataforma (.icns, .ico, PNGs RGBA)
    ├── tauri.conf.json         # Configuração de janela, bundle e build
    └── src/lib.rs              # Gerenciador PGID, scanner TCP/lsof/netstat, Tray e Dialog
```

Persistência das configurações locais em **`~/.barao-launcher/apps.json`**.

---

## Requisitos

- **Node.js** `>= 20` + **pnpm**
- **Rust** (`rustc` + `cargo`)
- **macOS** (Xcode Command Line Tools) ou **Windows** (MSVC Build Tools + WebView2)

---

## Desenvolvimento e Build

```bash
# 1. Instalar dependências
pnpm install

# 2. Rodar em modo desenvolvimento (hot-reload)
pnpm tauri:dev

# 3. Gerar instalador nativo (.app/.dmg no macOS ou .exe/.msi no Windows)
pnpm tauri:build
```

---

## Licença

Distribuído sob a licença **MIT**. Veja [LICENSE](LICENSE).
