import React from 'react';
import { Search, X, ArrowUpDown, Layers, Tag, Plus } from 'lucide-react';
import { UNTAGGED_KEY, getTagPalette } from '../utils/appFilters';

const SORT_OPTIONS = [
  { id: 'default', labelKey: 'sortDefault' },
  { id: 'active', labelKey: 'sortActive' },
  { id: 'name', labelKey: 'sortName' },
  { id: 'port', labelKey: 'sortPort' }
];

const GROUP_OPTIONS = [
  { id: 'project', labelKey: 'groupByProject' },
  { id: 'tag', labelKey: 'groupByTag' },
  { id: 'none', labelKey: 'groupByNone' }
];

export function AppsToolbar({
  search,
  onSearchChange,
  activeOnly,
  onToggleActiveOnly,
  activeCount,
  groupBy,
  onGroupByChange,
  sortBy,
  onSortChange,
  tagStats,
  selectedTags,
  onToggleTag,
  onClearTags,
  onNewApp,
  messages
}) {
  const tb = messages.appsToolbar;
  const hasTagsBar = (tagStats?.tags?.length || 0) > 0 || (selectedTags?.length || 0) > 0;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={tb.searchPlaceholder}
              className="w-full rounded-xl border border-slate-800/90 bg-slate-900/70 py-2 pl-9 pr-8 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-500/50 focus:bg-slate-900 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleActiveOnly(!activeOnly)}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeOnly
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-800/90 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <span
              className={`size-2 rounded-full ${activeOnly ? 'bg-emerald-400' : 'bg-slate-600'}`}
            />
            <span>{tb.activeOnly}</span>
            <span className="font-mono opacity-75">({activeCount})</span>
          </button>

          <label className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-800/90 bg-slate-900/60 px-3 py-2 text-xs text-slate-400 hover:border-slate-700 transition-colors cursor-pointer">
            {groupBy === 'tag' ? (
              <Tag className="size-3.5 text-emerald-400" />
            ) : (
              <Layers className="size-3.5 text-slate-500" />
            )}
            <span className="text-slate-500">{tb.groupByLabel}</span>
            <select
              value={groupBy}
              onChange={(e) => onGroupByChange(e.target.value)}
              aria-label={tb.groupByLabel}
              className="bg-transparent text-xs font-medium text-slate-200 outline-none cursor-pointer"
            >
              {GROUP_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-slate-900 text-slate-100">
                  {tb[opt.labelKey]}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-800/90 bg-slate-900/60 px-3 py-2 text-xs text-slate-400 hover:border-slate-700 transition-colors cursor-pointer">
            <ArrowUpDown className="size-3.5 text-slate-500" />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label={tb.sortLabel}
              className="bg-transparent text-xs font-medium text-slate-200 outline-none cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-slate-900 text-slate-100">
                  {tb[opt.labelKey]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={onNewApp}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-500 transition-colors cursor-pointer"
        >
          <Plus className="size-4 shrink-0" /> {messages.nav.newApp}
        </button>
      </div>

      {hasTagsBar && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag className="mr-0.5 size-3.5 shrink-0 text-slate-500" />
          <button
            type="button"
            onClick={onClearTags}
            className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              selectedTags.length === 0
                ? 'border-slate-600 bg-slate-800 text-slate-100'
                : 'border-slate-800/90 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            {tb.allTags}
          </button>

          {tagStats.tags.map((tag) => {
            const isActive = selectedTags.includes(tag.key);
            const palette = getTagPalette(tag.name);
            return (
              <button
                key={tag.key}
                type="button"
                onClick={() => onToggleTag(tag.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? palette.activeFilter
                    : 'border-slate-800/90 bg-slate-900/50 text-slate-300 hover:border-slate-700 hover:bg-slate-800/80'
                }`}
              >
                <span className={`size-1.5 rounded-full ${palette.dot}`} />
                <span>#{tag.name}</span>
                <span className="font-mono text-[11px] opacity-70">{tag.count}</span>
                {isActive && <X className="size-3 opacity-80" />}
              </button>
            );
          })}

          {tagStats.untaggedCount > 0 && tagStats.tags.length > 0 && (
            <button
              type="button"
              onClick={() => onToggleTag(UNTAGGED_KEY)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                selectedTags.includes(UNTAGGED_KEY)
                  ? getTagPalette(UNTAGGED_KEY).activeFilter
                  : 'border-slate-800/90 bg-slate-900/40 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <span>{tb.untagged}</span>
              <span className="font-mono text-[11px] opacity-70">{tagStats.untaggedCount}</span>
              {selectedTags.includes(UNTAGGED_KEY) && <X className="size-3 opacity-80" />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
