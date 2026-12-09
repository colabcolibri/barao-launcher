export const launcher = {
  brand: {
    title: 'Barão Launcher',
    subtitle: 'Local operator for apps, ports & services',
    activeCount: '{{count}} active'
  },
  nav: {
    apps: 'My Apps ({{count}})',
    radar: 'System Radar ({{count}})',
    refresh: 'Refresh',
    newApp: 'New App',
    apiMcp: 'API / MCP',
    checkUpdates: 'Check updates',
    newVersionAvailable: 'New version {{version}} available!',
    upToDate: 'You are on the latest version ({{version}}).',
    updateCheckError: 'Could not check for updates right now.',
    keepAwakeOn: 'Keep Awake',
    keepAwakeOff: 'Keep Awake',
    keepAwakeTooltipOn: 'Keep Awake active — click to configure or turn off',
    keepAwakeTooltipOff: 'Keep Awake — configure and enable',
    keepAwake: {
      title: 'Keep Awake',
      on: 'Active',
      off: 'Off',
      modeLabel: 'Protection mode',
      modeDisplay: 'Display Only',
      modeDisplayDesc: 'Prevents the display from dimming or sleeping on idle.',
      modeSystem: 'Display + System',
      modeSystemDesc: 'Prevents both display and computer sleep (great for builds and servers).',
      durationLabel: 'Duration',
      indefinite: 'Indefinite',
      remainingLabel: 'Time remaining',
      activateWithDuration: 'Enable Keep Awake',
      howItWorksTitle: 'How it works',
      howItWorks: 'Uses native OS power assertions (macOS caffeinate, Windows Power Assertion, and Linux systemd-inhibit) without jiggling the mouse or simulating keys. Automatically stops when Barão quits or the timer expires.'
    }
  },
  status: {
    runningManaged: 'Running (Launcher)',
    runningExternal: 'Running (External)',
    stopped: 'Stopped'
  },
  actions: {
    start: 'Start',
    stop: 'Stop',
    restart: 'Restart',
    openBrowser: 'Open in browser',
    edit: 'Edit',
    remove: 'Remove',
    clearLogs: 'Clear',
    closeLogs: 'Close logs',
    saveAsApp: 'Save as App in Launcher',
    killPid: 'Terminate PID {{pid}}',
    chooseFolder: 'Browse'
  },
  logs: {
    title: 'Logs — {{name}}',
    noneSelected: 'None selected',
    empty: 'No logs captured yet. Start the service from the Launcher to stream stdout/stderr in real time.'
  },
  radar: {
    description: 'Grouped by PID — multi-port services appear together.',
    showSystem: 'Show OS daemons',
    searchPlaceholder: 'Filter by port, command, folder or type...',
    colPort: 'Port',
    colType: 'Type / Mode',
    colProcess: 'Process & Command',
    colCwd: 'Folder (CWD)',
    colActions: 'Actions',
    launcherBadge: 'Launcher'
  },
  form: {
    createTitle: 'New Local App',
    editTitle: 'Edit App',
    nameLabel: 'Name *',
    namePlaceholder: 'e.g. My Local App',
    cwdLabel: 'Project Folder *',
    cwdPlaceholder: '~/Code/my-app',
    commandLabel: 'Command *',
    commandPlaceholder: 'pnpm start',
    portLabel: 'Port',
    urlLabel: 'URL to open',
    urlPlaceholder: 'http://127.0.0.1:3333',
    autoOpenLabel: 'Automatically open URL in browser on start',
    autoStartLabel: 'Start automatically when Barão Launcher opens',
    cancel: 'Cancel',
    save: 'Save'
  },
  toasts: {
    started: '{{name}} started!',
    stopped: '{{name}} stopped (no orphan processes).',
    restarted: '{{name}} restarted!',
    saved: 'App "{{name}}" saved!',
    deleted: 'App removed.',
    killedPid: 'Process PID {{pid}} terminated.',
    keepAwakeOn: 'Keep Awake enabled — display sleep prevented.',
    keepAwakeOff: 'Keep Awake disabled.'
  },
  apiModal: {
    title: 'Local API & MCP Server',
    subtitle: 'Connect AI agents (Cursor, Claude, Antigravity) or local scripts to register, edit, start, and monitor your apps.',
    tabMcp: 'MCP (AI Agents)',
    tabRest: 'REST API',
    endpointLabel: 'MCP Endpoint (JSON-RPC 2.0 over HTTP)',
    mcpConfigLabel: 'Ready-to-use config (paste into your MCP client)',
    toolsLabel: 'Available MCP tools',
    baseUrlLabel: 'Local API base URL',
    curlExampleLabel: 'Quick example (curl)',
    routesLabel: 'Available routes',
    copy: 'Copy',
    copied: 'Copied to clipboard!',
    localOnlyNote: 'Binds to 127.0.0.1 only (local machine access).',
    close: 'Close'
  },
  confirm: {
    cancel: 'Cancel',
    deleteAppTitle: 'Remove "{{name}}"?',
    deleteAppDesc: 'This removes the app from Barão Launcher. Your project files will not be deleted.',
    deleteAppAction: 'Remove',
    killPidTitle: 'Terminate process PID {{pid}}?',
    killPidDesc: 'Process {{name}} will be terminated immediately.',
    killPidAction: 'Terminate',
    stopExternalTitle: 'Stop "{{name}}" (External)?',
    stopExternalDesc: 'This app was started outside Barão Launcher. Do you want to stop the process on port {{port}}?',
    stopExternalAction: 'Stop'
  }
};
