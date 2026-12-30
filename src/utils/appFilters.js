const STATE_RANK = {
  running_managed: 0,
  running_external: 1,
  stopped: 2
};

export const UNTAGGED_KEY = '__untagged__';

const TAG_PALETTES = [
  {
    badge: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300',
    activeFilter: 'border-emerald-400/60 bg-emerald-500/25 text-emerald-200 shadow-xs',
    dot: 'bg-emerald-400',
    iconBg: 'bg-emerald-500/12 text-emerald-400'
  },
  {
    badge: 'border-sky-500/30 bg-sky-500/12 text-sky-300',
    activeFilter: 'border-sky-400/60 bg-sky-500/25 text-sky-200 shadow-xs',
    dot: 'bg-sky-400',
    iconBg: 'bg-sky-500/12 text-sky-400'
  },
  {
    badge: 'border-violet-500/30 bg-violet-500/12 text-violet-300',
    activeFilter: 'border-violet-400/60 bg-violet-500/25 text-violet-200 shadow-xs',
    dot: 'bg-violet-400',
    iconBg: 'bg-violet-500/12 text-violet-400'
  },
  {
    badge: 'border-amber-500/30 bg-amber-500/12 text-amber-300',
    activeFilter: 'border-amber-400/60 bg-amber-500/25 text-amber-200 shadow-xs',
    dot: 'bg-amber-400',
    iconBg: 'bg-amber-500/12 text-amber-400'
  },
  {
    badge: 'border-cyan-500/30 bg-cyan-500/12 text-cyan-300',
    activeFilter: 'border-cyan-400/60 bg-cyan-500/25 text-cyan-200 shadow-xs',
    dot: 'bg-cyan-400',
    iconBg: 'bg-cyan-500/12 text-cyan-400'
  },
  {
    badge: 'border-rose-500/30 bg-rose-500/12 text-rose-300',
    activeFilter: 'border-rose-400/60 bg-rose-500/25 text-rose-200 shadow-xs',
    dot: 'bg-rose-400',
    iconBg: 'bg-rose-500/12 text-rose-400'
  },
  {
    badge: 'border-indigo-500/30 bg-indigo-500/12 text-indigo-300',
    activeFilter: 'border-indigo-400/60 bg-indigo-500/25 text-indigo-200 shadow-xs',
    dot: 'bg-indigo-400',
    iconBg: 'bg-indigo-500/12 text-indigo-400'
  },
  {
    badge: 'border-teal-500/30 bg-teal-500/12 text-teal-300',
    activeFilter: 'border-teal-400/60 bg-teal-500/25 text-teal-200 shadow-xs',
    dot: 'bg-teal-400',
    iconBg: 'bg-teal-500/12 text-teal-400'
  }
];

const UNTAGGED_PALETTE = {
  badge: 'border-slate-700/80 bg-slate-800/70 text-slate-400',
  activeFilter: 'border-slate-500/60 bg-slate-700/60 text-slate-200 shadow-xs',
  dot: 'bg-slate-500',
  iconBg: 'bg-slate-800 text-slate-400'
};

/**
 * Cleans and deduplicates an array of tag strings while preserving first-seen casing and order.
 */
export function normalizeTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  const seen = new Set();
  const out = [];
  for (const item of rawTags) {
    const cleaned = String(item || '')
      .trim()
      .replace(/^#+/, '')
      .trim();
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      out.push(cleaned);
    }
  }
  return out;
}

/**
 * Returns a deterministic dark-mode color palette for a given tag name.
 */
export function getTagPalette(tagName) {
  if (!tagName || tagName === UNTAGGED_KEY) return UNTAGGED_PALETTE;
  const key = String(tagName).trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return TAG_PALETTES[hash % TAG_PALETTES.length];
}

/**
 * Checks whether an app matches a given tag key (case-insensitive, or UNTAGGED_KEY).
 */
export function appHasTag(app, targetTag) {
  const tags = normalizeTags(app?.tags);
  if (targetTag === UNTAGGED_KEY) {
    return tags.length === 0;
  }
  const needle = String(targetTag || '')
    .trim()
    .replace(/^#+/, '')
    .trim()
    .toLowerCase();
  if (!needle) return false;
  return tags.some((t) => t.toLowerCase() === needle);
}

/**
 * Extracts unique tags with counts across all registered apps, respecting optional custom tagOrder.
 */
export function getTagStats(apps, tagOrder = []) {
  const byLower = new Map();
  let untaggedCount = 0;

  for (const app of apps) {
    const tags = normalizeTags(app.tags);
    if (tags.length === 0) {
      untaggedCount += 1;
      continue;
    }
    for (const tag of tags) {
      const lower = tag.toLowerCase();
      const existing = byLower.get(lower);
      if (existing) {
        existing.count += 1;
      } else {
        byLower.set(lower, { key: lower, name: tag, count: 1 });
      }
    }
  }

  const ordered = [];
  const used = new Set();
  for (const rawKey of tagOrder) {
    const lower = String(rawKey || '').toLowerCase();
    if (byLower.has(lower) && !used.has(lower)) {
      ordered.push(byLower.get(lower));
      used.add(lower);
    }
  }
  for (const [lower, info] of byLower.entries()) {
    if (!used.has(lower)) {
      ordered.push(info);
    }
  }

  return { tags: ordered, untaggedCount };
}

/**
 * Filters registered apps by active-only flag, selected tags, and free-text query.
 */
export function filterApps(
  apps,
  { search = '', activeOnly = false, selectedTags = [] } = {}
) {
  const rawQuery = search.trim().toLowerCase();
  const q = rawQuery.replace(/^#+/, '');
  const activeTagFilters = Array.isArray(selectedTags) ? selectedTags.filter(Boolean) : [];

  return apps.filter((app) => {
    if (activeOnly && app.state === 'stopped') return false;

    if (activeTagFilters.length > 0) {
      const matchesAnySelected = activeTagFilters.some((tagKey) => appHasTag(app, tagKey));
      if (!matchesAnySelected) return false;
    }

    if (!rawQuery) return true;
    const tags = normalizeTags(app.tags);
    return (
      app.name.toLowerCase().includes(rawQuery) ||
      (app.group || '').toLowerCase().includes(rawQuery) ||
      (q && tags.some((t) => t.toLowerCase().includes(q))) ||
      String(app.port || '').includes(rawQuery) ||
      app.command.toLowerCase().includes(rawQuery) ||
      app.cwd.toLowerCase().includes(rawQuery)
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
 * Groups apps according to groupBy mode:
 * - 'project' (default): groups by `app.group`, standalone apps as singles
 * - 'tag': groups into collapsible tag sections (plus untagged section if present)
 * - 'none': flat list of single app cards
 */
export function groupApps(apps, { groupBy = 'project', tagOrder = [] } = {}) {
  if (groupBy === 'none') {
    return apps.map((app) => ({ type: 'single', key: app.id, app }));
  }

  if (groupBy === 'tag') {
    const tagMap = new Map();
    const untaggedApps = [];

    for (const app of apps) {
      const tags = normalizeTags(app.tags);
      if (tags.length === 0) {
        untaggedApps.push(app);
        continue;
      }
      for (const tag of tags) {
        const lower = tag.toLowerCase();
        let bucket = tagMap.get(lower);
        if (!bucket) {
          bucket = {
            type: 'tag',
            key: `tag:${lower}`,
            tagKey: lower,
            tagName: tag,
            isUntagged: false,
            apps: []
          };
          tagMap.set(lower, bucket);
        }
        bucket.apps.push(app);
      }
    }

    const untaggedEntry =
      untaggedApps.length > 0
        ? {
            type: 'tag',
            key: `tag:${UNTAGGED_KEY}`,
            tagKey: UNTAGGED_KEY,
            tagName: UNTAGGED_KEY,
            isUntagged: true,
            apps: untaggedApps
          }
        : null;

    const entries = [];
    const placed = new Set();

    for (const rawKey of tagOrder) {
      const lower = String(rawKey || '').toLowerCase();
      if (lower === UNTAGGED_KEY && untaggedEntry && !placed.has(UNTAGGED_KEY)) {
        entries.push(untaggedEntry);
        placed.add(UNTAGGED_KEY);
      } else if (tagMap.has(lower) && !placed.has(lower)) {
        entries.push(tagMap.get(lower));
        placed.add(lower);
      }
    }

    for (const [lower, bucket] of tagMap.entries()) {
      if (!placed.has(lower)) {
        entries.push(bucket);
        placed.add(lower);
      }
    }

    if (untaggedEntry && !placed.has(UNTAGGED_KEY)) {
      entries.push(untaggedEntry);
    }

    return entries;
  }

  // Default: 'project'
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

/**
 * Reorders an array of unique keys by placing `sourceKey` before or after `targetKey`.
 */
export function reorderKeysList(keys, sourceKey, targetKey, position = 'before') {
  if (!sourceKey || !targetKey || sourceKey === targetKey) return [...keys];
  const srcIdx = keys.indexOf(sourceKey);
  const tgtIdx = keys.indexOf(targetKey);
  if (srcIdx === -1 || tgtIdx === -1) return [...keys];

  const next = keys.filter((k) => k !== sourceKey);
  const newTargetIdx = next.indexOf(targetKey);
  const insertIdx = position === 'after' ? newTargetIdx + 1 : newTargetIdx;
  next.splice(insertIdx, 0, sourceKey);
  return next;
}

/**
 * Moves a single app before or after a target app within the full apps list, preserving all other apps.
 */
export function reorderSingleAppIds(apps, sourceAppId, targetAppId, position = 'before') {
  const ids = apps.map((a) => a.id);
  return reorderKeysList(ids, sourceAppId, targetAppId, position);
}

/**
 * Reorders top-level entries (standalone apps and project groups) and flattens back into app IDs.
 */
export function reorderProjectTopEntries(apps, sourceEntryKey, targetEntryKey, position = 'before') {
  if (!sourceEntryKey || !targetEntryKey || sourceEntryKey === targetEntryKey) {
    return apps.map((a) => a.id);
  }

  const entries = groupApps(apps, { groupBy: 'project' });
  const blocks = entries.map((entry) => ({
    key: entry.key,
    ids: entry.type === 'group' ? entry.apps.map((a) => a.id) : [entry.app.id]
  }));

  const orderedKeys = reorderKeysList(
    blocks.map((b) => b.key),
    sourceEntryKey,
    targetEntryKey,
    position
  );

  const blockMap = new Map(blocks.map((b) => [b.key, b.ids]));
  return orderedKeys.flatMap((k) => blockMap.get(k) || []);
}
