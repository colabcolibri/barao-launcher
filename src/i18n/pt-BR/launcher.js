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
    apiMcp: 'API / MCP',
    checkUpdates: 'Verificar atualização',
    newVersionAvailable: 'Nova versão {{version}} disponível!',
    upToDate: 'Você já está na última versão ({{version}}).',
    updateCheckError: 'Não foi possível verificar atualizações agora.',
    keepAwakeOn: 'Tela Ativa',
    keepAwakeOff: 'Tela Ativa',
    keepAwakeTooltipOn: 'Keep Awake ativo — clique para configurar ou desligar',
    keepAwakeTooltipOff: 'Keep Awake — configurar e ativar',
    keepAwake: {
      title: 'Keep Awake',
      on: 'Ativo',
      off: 'Desligado',
      modeLabel: 'Modo de proteção',
      modeDisplay: 'Só Tela',
      modeDisplayDesc: 'Impede o monitor de apagar ou bloquear por inatividade.',
      modeSystem: 'Tela + Sistema',
      modeSystemDesc: 'Impede a tela e o computador de dormirem (ideal para builds e servidores).',
      durationLabel: 'Duração',
      indefinite: 'Indefinido',
      remainingLabel: 'Tempo restante',
      activateWithDuration: 'Ativar Keep Awake',
      howItWorksTitle: 'Como funciona',
      howItWorks: 'Usa o recurso nativo do sistema (macOS caffeinate, Windows Power Assertion e Linux systemd-inhibit) para manter o computador acordado sem mexer no mouse. Encerra automaticamente ao fechar o Barão ou quando o timer acabar.'
    }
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
    closeLogs: 'Fechar logs',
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
    killedPid: 'Processo PID {{pid}} encerrado.',
    keepAwakeOn: 'Keep Awake ativado — a tela não entrará em descanso.',
    keepAwakeOff: 'Keep Awake desativado.'
  },
  apiModal: {
    title: 'API Local & Servidor MCP',
    subtitle: 'Conecte agentes de IA (Cursor, Claude, Antigravity) ou scripts locais para criar, editar, iniciar e monitorar seus apps.',
    tabMcp: 'MCP (Agentes IA)',
    tabRest: 'API REST',
    endpointLabel: 'Endpoint MCP (JSON-RPC 2.0 via HTTP)',
    mcpConfigLabel: 'Configuração pronta (cole no seu cliente MCP)',
    toolsLabel: 'Tools MCP disponíveis',
    baseUrlLabel: 'URL base da API local',
    curlExampleLabel: 'Exemplo rápido (curl)',
    routesLabel: 'Rotas disponíveis',
    copy: 'Copiar',
    copied: 'Copiado para a área de transferência!',
    localOnlyNote: 'Escuta apenas em 127.0.0.1 (somente local).',
    close: 'Fechar'
  },
  confirm: {
    cancel: 'Cancelar',
    deleteAppTitle: 'Remover "{{name}}"?',
    deleteAppDesc: 'O app será removido da lista do Barão Launcher. Os arquivos do projeto não serão apagados.',
    deleteAppAction: 'Remover',
    killPidTitle: 'Encerrar processo PID {{pid}}?',
    killPidDesc: 'O processo {{name}} será encerrado imediatamente.',
    killPidAction: 'Encerrar',
    stopExternalTitle: 'Parar "{{name}}" (Externo)?',
    stopExternalDesc: 'Este app foi iniciado fora do Barão Launcher. Deseja encerrar o processo na porta {{port}}?',
    stopExternalAction: 'Parar'
  }
};
