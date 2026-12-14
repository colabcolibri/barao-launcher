import React from 'react';
import { Search, X, ArrowUpDown, Plus } from 'lucide-react';

const SORT_OPTIONS = [
  { id: 'default', labelKey: 'sortDefault' },
  { id: 'active', labelKey: 'sortActive' },
  { id: 'name', labelKey: 'sortName' },
  { id: 'port', labelKey: 'sortPort' }
];

export function AppsToolbar({
  search,
  onSearchChange,
  activeOnly,
  onToggleActiveOnly,
  activeCount,
  sortBy,
  onSortChange,
  onNewApp,
  messages
}) {
  const tb = messages.appsToolbar;

  return (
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
  );
}
