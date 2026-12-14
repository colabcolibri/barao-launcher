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
      (app.group || '').toLowerCase().includes(q) ||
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

/**
 * Groups apps by `group` name while preserving standalone apps in order.
 */
export function groupApps(apps) {
  const entries = [];
  const groupMap = new Map();

  for (const app of apps) {
    const groupName = (app.group || '').trim();
    if (!groupName) {
      entries.push({ type: 'single', key: app.id, app });
      continue;
    }
    let bucket = groupMap.get(groupName);
    if (!bucket) {
      bucket = { type: 'group', key: `group:${groupName}`, groupName, apps: [] };
      groupMap.set(groupName, bucket);
      entries.push(bucket);
    }
    bucket.apps.push(app);
  }

  return entries;
}

/**
 * Returns sorted unique non-empty group names for autocomplete.
 */
export function getUniqueGroups(apps) {
  const set = new Set();
  for (const app of apps) {
    const g = (app.group || '').trim();
    if (g) set.add(g);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}
