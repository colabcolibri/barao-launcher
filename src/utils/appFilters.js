const STATE_RANK = {
  running_managed: 0,
  running_external: 1,
  stopped: 2
};

/**
 * Filters registered apps by active-only flag and free-text query (name, port, command, cwd).
 */
export function filterApps(apps, { search = '', activeOnly = false } = {}) {
  const q = search.trim().toLowerCase();
  return apps.filter((app) => {
    if (activeOnly && app.state === 'stopped') return false;
    if (!q) return true;
    return (
      app.name.toLowerCase().includes(q) ||
      String(app.port || '').includes(q) ||
      app.command.toLowerCase().includes(q) ||
      app.cwd.toLowerCase().includes(q)
    );
  });
}

/**
 * Returns a new sorted array of apps according to the selected sort key.
 */
export function sortApps(apps, sortBy = 'default') {
  if (sortBy === 'default') return apps;
  const copy = [...apps];
  if (sortBy === 'name') {
    return copy.sort((a, b) => a.name.localeCompare(b.name));
  }
  if (sortBy === 'active') {
    return copy.sort((a, b) => {
      const rankDiff = (STATE_RANK[a.state] ?? 9) - (STATE_RANK[b.state] ?? 9);
      return rankDiff !== 0 ? rankDiff : a.name.localeCompare(b.name);
    });
  }
  if (sortBy === 'port') {
    return copy.sort((a, b) => (a.port || 99999) - (b.port || 99999) || a.name.localeCompare(b.name));
  }
  return copy;
}
