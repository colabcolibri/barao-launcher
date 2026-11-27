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
    updateCheckError: 'Could not check for updates right now.'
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
    killedPid: 'Process PID {{pid}} terminated.'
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
  }
};
