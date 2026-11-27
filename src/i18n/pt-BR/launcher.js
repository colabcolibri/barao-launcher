export const launcher = {
  brand: {
    title: 'Barão Launcher',
    subtitle: 'Operador local de apps, portas e serviços',
    activeCount: '{{count}} ativo(s)'
  },
  nav: {
    apps: 'Meus Apps ({{count}})',
    radar: 'Radar do Sistema ({{count}})',
    refresh: 'Atualizar',
    newApp: 'Novo App',
    checkUpdates: 'Verificar atualização',
    newVersionAvailable: 'Nova versão {{version}} disponível!',
    upToDate: 'Você já está na última versão ({{version}}).',
    updateCheckError: 'Não foi possível verificar atualizações agora.'
  },
  status: {
    runningManaged: 'Rodando (Launcher)',
    runningExternal: 'Rodando (Externo)',
    stopped: 'Parado'
  },
  actions: {
    start: 'Iniciar',
    stop: 'Parar',
    restart: 'Reiniciar',
    openBrowser: 'Abrir no navegador',
    edit: 'Editar',
    remove: 'Remover',
    clearLogs: 'Limpar',
    saveAsApp: 'Salvar como App no Launcher',
    killPid: 'Encerrar PID {{pid}}',
    chooseFolder: 'Pasta'
  },
  logs: {
    title: 'Logs — {{name}}',
    noneSelected: 'Nenhum selecionado',
    empty: 'Nenhum log capturado ainda. Inicie o serviço pelo Launcher para acompanhar stdout/stderr em tempo real.'
  },
  radar: {
    description: 'Agrupado por PID — serviços multi-porta (ex: Mailpit :8025 + :1025) aparecem juntos.',
    showSystem: 'Mostrar sistema OS',
    searchPlaceholder: 'Filtrar por porta, comando, pasta ou tipo...',
    colPort: 'Porta',
    colType: 'Tipo / Modo',
    colProcess: 'Processo & Comando',
    colCwd: 'Pasta (CWD)',
    colActions: 'Ações',
    launcherBadge: 'Launcher'
  },
  form: {
    createTitle: 'Novo App Local',
    editTitle: 'Editar App',
    nameLabel: 'Nome *',
    namePlaceholder: 'Ex: Barão NFS-e',
    cwdLabel: 'Pasta do Projeto *',
    cwdPlaceholder: '~/Code/barao/barao-nfse',
    commandLabel: 'Comando *',
    commandPlaceholder: 'pnpm start',
    portLabel: 'Porta',
    urlLabel: 'URL para abrir',
    urlPlaceholder: 'http://127.0.0.1:3333',
    autoOpenLabel: 'Abrir URL no navegador automaticamente ao iniciar',
    autoStartLabel: 'Iniciar automaticamente ao abrir o Barão Launcher',
    cancel: 'Cancelar',
    save: 'Salvar'
  },
  toasts: {
    started: '{{name}} iniciado!',
    stopped: '{{name}} encerrado (sem processos órfãos).',
    restarted: '{{name}} reiniciado!',
    saved: 'App "{{name}}" salvo!',
    deleted: 'App removido.',
    killedPid: 'Processo PID {{pid}} encerrado.'
  }
};
