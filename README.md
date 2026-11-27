<p align="center">
  <img src="docs/barao-launcher-cover.jpg" alt="Barão Launcher — Seus mini apps locais em um só lugar" width="100%" />
</p>

<p align="center">
  <img src="public/barao-logo.jpg" alt="Logo Barão" width="88" />
</p>

<h1 align="center">Barão Launcher</h1>

<p align="center">
  <strong>O painel único para ligar, organizar e acompanhar todos os seus mini apps locais que rodam no navegador — no macOS e no Windows.</strong><br />
  Chega de abrir um terminal para cada ferramenta, decorar comandos (`pnpm start`, `pnpm dev`, `python...`) ou caçar em qual porta cada app está rodando.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-v2-FFC131?style=flat-square&logo=tauri&logoColor=black" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-Nativo-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/macOS_%26_Windows-Cross--Platform-10b981?style=flat-square" alt="macOS & Windows" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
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
- **Acessível para qualquer pessoa:** transforma rotinas de `cd`, `pnpm` e portas em botões claros, discretos na barra do sistema (Menu Bar no macOS / Bandeja no Windows).

---

## Para Desenvolvedores (Arquitetura Técnica)

Construído com **Tauri v2 (Rust)** no backend nativo e **React 19 + Tailwind CSS** na interface (~12 MB no bundle final):

```text
barao-launcher/
├── docs/                       # Capa do README e artes de divulgação
├── public/barao-logo.jpg       # Mascote oficial do Barão
├── src/
│   ├── i18n/pt-BR/launcher.js  # Textos organizados por domínio (pronto para i18n)
│   └── App.jsx                 # Painel Meus Apps, Logs ao vivo, Radar e notificações Sonner
└── src-tauri/
    ├── capabilities/           # Permissões Tauri v2 (default + dialog nativo de pastas)
    ├── icons/                  # Ícones multiplataforma (.icns, .ico, PNGs RGBA)
    ├── tauri.conf.json         # Configuração de janela e empacotamento
    └── src/lib.rs              # Gerenciamento por grupo de processos (PGID), scanner TCP e Tray
```

- **Isolamento por grupo de processos (`PGID`):** no macOS/Linux cada serviço é iniciado com `process_group(0)` e encerrado via `-PGID`; no Windows via `taskkill /T /F`.
- **macOS GUI `PATH`:** injeta caminhos comuns (`/opt/homebrew/bin`, `/usr/local/bin`, `~/.local/bin`, `~/.cargo/bin`, `~/Library/pnpm`) via `zsh -lc` para que CLIs locais funcionem ao abrir o `.app` pelo Spotlight/Applications.
- **Persistência:** configurações salvas localmente em `~/.barao-launcher/apps.json`.

---

## Requisitos & Build

- **Node.js** `>= 20` + **pnpm**
- **Rust** (`rustc` + `cargo`)

```bash
# Instalar dependências
pnpm install

# Rodar em desenvolvimento
pnpm tauri:dev

# Gerar instalador nativo (.app/.dmg no macOS ou .exe/.msi no Windows)
pnpm tauri:build
```

---

## Licença

Distribuído sob a licença **MIT**. Veja [LICENSE](LICENSE).
