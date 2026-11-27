# Barão Launcher

Launcher desktop multiplataforma (**macOS** e **Windows**) construído em **Tauri v2 (Rust) + React + Tailwind CSS** para iniciar, monitorar portas/PIDs e acompanhar logs em tempo real dos seus projetos locais.

## Recursos

- **Start / Stop / Restart** de qualquer comando local (ex.: `pnpm start` do `barao-nfse`).
- **Detector de processos externos:** identifica automaticamente quando uma porta já está rodando (ex.: iniciada por outro terminal ou `launchd`) e exibe o PID.
- **Logs ao vivo:** streaming de `stdout` e `stderr` direto na interface.
- **Menu Bar (macOS) / System Tray (Windows):** ao fechar a janela, o app continua na bandeja do sistema mantendo seus servidores ativos.
- **Persistência local:** configurações salvas em `~/.barao-launcher/apps.json`.

## Desenvolvimento e Build

```bash
pnpm install
pnpm tauri:dev     # abre em modo desenvolvimento
pnpm tauri:build   # gera o instalador nativo (.app/.dmg no macOS ou .exe/.msi no Windows)
```
