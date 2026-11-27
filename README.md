<p align="center">
  <img src="docs/barao-launcher-cover.jpg" alt="Barão Launcher — Seus mini apps locais em um só lugar" width="100%" />
</p>

<p align="center">
  <img src="public/barao-logo.jpg" alt="Logo Barão" width="88" />
</p>

<p align="center">
  🇧🇷 Português | 🇺🇸 <a href="README.en.md">English</a>
</p>

<h1 align="center">Barão Launcher</h1>

<p align="center">
  <strong>O painel único para ligar, organizar e acompanhar todos os seus mini apps locais que rodam no navegador — no macOS, Windows e Linux.</strong><br />
  Chega de abrir um terminal para cada ferramenta, decorar comandos (`pnpm start`, `pnpm dev`, `python...`) ou caçar em qual porta cada app está rodando.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-v2-FFC131?style=flat-square&logo=tauri&logoColor=black" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-Nativo-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/macOS_%7C_Windows_%7C_Linux-Cross--Platform-10b981?style=flat-square" alt="macOS | Windows | Linux" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <a href="https://github.com/colabcolibri/barao-launcher/releases">
    <img src="https://img.shields.io/badge/Download-GitHub%20Releases-059669?style=for-the-badge&logo=github&logoColor=white" alt="Download no GitHub Releases" />
  </a>
</p>

---

## O Cenário Real (e a Dor)

Hoje, a maioria dos **mini apps pessoais e ferramentas sob medida** nasce como aplicação web local — feita para abrir direto no seu **navegador** (`http://127.0.0.1:3333`, `localhost:5173`, `localhost:8000`...).

Isso é ótimo porque é leve e rápido de construir. Mas, no dia a dia, a rotina vira um quebra-cabeça:

- `cd ~/projetos/app-a` → `pnpm start` → abre na **porta 3333**
- `cd ~/projetos/app-b` → `pnpm dev` → abre na **porta 5173**
- `cd ~/projetos/app-c` → `python app.py` → abre na **porta 8000**

No fim, você se pega com várias janelas de terminal abertas, esquecendo onde salvou cada ferramenta, qual comando liga qual projeto e se fechou o terminal errado deixando um processo preso na porta.

---

## O Valor do Barão Launcher

O **Barão Launcher** funciona como a **central de comando dos seus mini apps de navegador**:

- **Um lugar só para tudo:** cadastre cada ferramenta uma única vez (nome, pasta, comando, porta e endereço) e ligue, reinicie ou desligue em **1 clique**.
- **Abre direto no navegador:** ligou o app, o Launcher espera a porta responder e já abre a página certa para você.
- **Zero terminais abertos (mas com logs ao vivo):** acompanhe o que está acontecendo em cada app direto na interface, sem poluir a tela com janelas pretas.
- **Radar do Sistema em tempo real:** enxerga automaticamente tudo que já está rodando no computador (mesmo o que você ligou por fora no terminal), mostra as portas ativas e deixa você abrir, salvar na lista ou encerrar na hora.
- **Desligamento limpo (sem processos zumbis):** ao parar um app ou fechar o Launcher, toda a árvore de processos iniciada por ele é encerrada junta.
- **Acessível para qualquer pessoa:** transforma rotinas de `cd`, `pnpm` e portas em botões claros, discretos na barra do sistema (Menu Bar no macOS / Bandeja no Windows e Linux).
- **Bilíngue (PT-BR / EN-US):** interface e documentação disponíveis em português e inglês.

---

## Na Prática

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Meus Apps + Logs ao vivo</strong><br />
      <img src="docs/screenshot-apps.png" alt="Barão Launcher — Meus Apps e Logs ao vivo" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Radar do Sistema em tempo real</strong><br />
      <img src="docs/screenshot-radar.png" alt="Barão Launcher — Radar do Sistema" width="100%" />
    </td>
  </tr>
</table>

---

## Download e Instalação

Baixe o instalador para o seu sistema operacional diretamente na aba **[Releases do GitHub](https://github.com/colabcolibri/barao-launcher/releases)**:

- **macOS (`.dmg`)**
- **Windows (`.exe` / `.msi`)**
- **Linux (`.AppImage` / `.deb`)**

> **Aviso sobre assinatura digital (macOS e Windows):**  
> Como este é um projeto open source gratuito e ainda sem certificado pago de assinatura de código (Apple Developer ID / Windows Authenticode), o sistema pode exibir um aviso na primeira execução:
> - **macOS:** clique com o botão direito no app → **Abrir** (ou vá em *Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim*).
> - **Windows:** na tela do *Windows SmartScreen*, clique em **Mais informações → Executar assim mesmo**.
> - **Linux:** não exige assinatura de código; no `.AppImage`, apenas marque como executável (`chmod +x *.AppImage`) antes de abrir.

---

## Para Desenvolvedores (Arquitetura Técnica)

Construído com **Tauri v2 (Rust)** no backend nativo e **React 19 + Tailwind CSS** na interface (~12 MB no bundle final):

```text
barao-launcher/
├── .github/workflows/release.yml # Build multiplataforma (macOS, Windows e Linux)
├── docs/                         # Capa do README e artes de divulgação
├── public/barao-logo.jpg         # Mascote oficial do Barão
├── src/
│   ├── components/               # Componentes SRP (AppCard, LogConsole, RadarTable, AppFormModal)
│   ├── i18n/                     # Dicionários organizados por domínio (pt-BR e en-US)
│   └── App.jsx                   # Orquestrador principal + notificações Sonner
└── src-tauri/
    ├── capabilities/             # Permissões Tauri v2 (default + dialog nativo de pastas)
    ├── icons/                    # Ícones multiplataforma (.icns, .ico, PNGs RGBA)
    ├── tauri.conf.json           # Configuração de janela e empacotamento
    └── src/
        ├── models.rs             # Structs compartilhadas (AppConfig, AppStatus, DiscoveredService)
        ├── config_store.rs       # Persistência em ~/.barao-launcher/apps.json
        ├── system_ops.rs         # Scanner TCP/lsof/netstat, PGID kill, PATH e classificação
        ├── process_manager.rs    # Ciclo de vida de processos e streaming de logs
        ├── mcp_api.rs            # Servidor HTTP REST + MCP (JSON-RPC 2.0) em 127.0.0.1:47333
        └── lib.rs                # Comandos Tauri, Tray e autoStart
```

- **Isolamento por grupo de processos (`PGID`):** no macOS/Linux cada serviço é iniciado com `process_group(0)` e encerrado via `-PGID`; no Windows via `taskkill /T /F`.
- **macOS & Linux GUI `PATH`:** injeta caminhos comuns (`/opt/homebrew/bin`, `/usr/local/bin`, `~/.local/bin`, `~/.cargo/bin`, `~/Library/pnpm`) via `zsh -lc` (macOS) ou `sh -lc` (Linux).
- **Persistência:** configurações salvas localmente em `~/.barao-launcher/apps.json`.

---

## API Local & MCP para Agentes de IA

Enquanto o Barão Launcher estiver aberto, ele expõe uma API local em **`http://127.0.0.1:47333`** para que qualquer agente de IA ou script possa cadastrar, editar, remover, iniciar, parar e monitorar apps:

- **MCP (JSON-RPC 2.0):** `POST http://127.0.0.1:47333/mcp`
  - Ferramentas: `list_apps`, `upsert_app`, `delete_app`, `start_app`, `stop_app`, `discover_services`, `get_app_logs`
- **REST JSON:**
  - `GET /health`
  - `GET /api/apps` • `POST /api/apps` • `PUT /api/apps/:id` • `DELETE /api/apps/:id`
  - `POST /api/apps/:id/start` • `POST /api/apps/:id/stop`
  - `GET /api/radar`

---

## Requisitos & Build

- **Node.js** `>= 20` + **pnpm**
- **Rust** (`rustc` + `cargo`)
- **macOS** (Xcode Command Line Tools), **Windows** (MSVC Build Tools + WebView2) ou **Linux** (`libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`, `lsof`)

```bash
# Instalar dependências
pnpm install

# Rodar em desenvolvimento
pnpm tauri:dev

# Gerar instalador nativo (.dmg no macOS, .exe/.msi no Windows, .deb/.AppImage no Linux)
pnpm tauri:build
```

---

## Licença

Distribuído sob a licença **MIT**. Veja [LICENSE](LICENSE).
