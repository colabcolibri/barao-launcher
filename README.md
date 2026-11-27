<p align="center">
  <img src="docs/barao-launcher-cover.jpg" alt="Barão Launcher — Seus mini apps locais em um só lugar" width="100%" />
</p>

<p align="center">
  <img src="public/barao-logo.jpg" alt="Logo Barão" width="88" />
</p>

<h1 align="center">Barão Launcher</h1>

<p align="center">
  <strong>Um painel único, leve e visual para rodar, organizar e acompanhar todos os seus mini apps locais — no macOS e no Windows.</strong><br />
  Sem dezenas de terminais abertos, sem esquecer comandos e sem precisar transformar cada ideia em um aplicativo pesado.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-v2-FFC131?style=flat-square&logo=tauri&logoColor=black" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-Nativo-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/macOS_%26_Windows-Cross--Platform-10b981?style=flat-square" alt="macOS & Windows" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
</p>

---

## A Visão

Nunca foi tão fácil criar **pequenos aplicativos próprios** que rodam direto no seu computador — um emissor de nota fiscal, um painel financeiro, um automatizador de arquivos, um assistente pessoal.

Só que, na prática, quem cria várias dessas ferramentas acaba esbarrando no mesmo problema:
- Cada app fica em uma pasta diferente, com um comando diferente para iniciar e uma porta diferente para abrir no navegador.
- Empacotar **cada mini app** como um aplicativo desktop separado (`.app` ou `.exe` de 100 MB+) deixa o computador pesado e difícil de manter.
- Fechar o terminal errado deixa serviços rodando escondidos em segundo plano.

O **Barão Launcher** resolve isso com uma ideia simples:
**mantenha seus mini apps leves rodando localmente e use um único operador visual (~12 MB) para ligar, abrir, acompanhar e desligar todos eles.**

---

## O que ele faz na prática

- **Ligar, reiniciar e desligar em 1 clique:** cadastre seus apps locais (nome, pasta, comando, porta e link) e controle tudo sem precisar abrir o terminal.
- **Abrir direto no navegador:** assim que o app fica pronto, o Launcher abre o endereço automaticamente.
- **Radar do Sistema em tempo real:** enxerga o que já está rodando no computador (mesmo que tenha sido iniciado por fora do Launcher), mostra em quais portas está rodando e permite abrir no navegador, salvar na sua lista ou encerrar com 1 clique.
- **Sem processos presos em segundo plano:** quando você para um app (ou fecha o Launcher), toda a árvore de processos daquele app é encerrada junta, sem deixar processos "zumbis" ocupando portas.
- **Logs ao vivo em um só lugar:** acompanhe as mensagens de saída e erros de cada app em tempo real.
- **Discreto na barra do sistema:** fica no Menu Bar (macOS) ou na Bandeja do Sistema (Windows) para acesso rápido.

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
