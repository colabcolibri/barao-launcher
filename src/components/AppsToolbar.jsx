import React from 'react';
import { Search, X, ArrowUpDown } from 'lucide-react';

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
  messages
}) {
  const tb = messages.appsToolbar;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800/50 bg-slate-950/40 px-5 py-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={tb.searchPlaceholder}
            className="w-full rounded-lg border border-slate-800 bg-slate-900/80 py-1.5 pl-8 pr-7 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-500/60 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleActiveOnly(!activeOnly)}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            activeOnly
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${activeOnly ? 'bg-emerald-400' : 'bg-slate-500'}`}
          />
          <span>{tb.activeOnly}</span>
          <span className="font-mono text-[11px] opacity-75">({activeCount})</span>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
          <ArrowUpDown className="size-3" /> {tb.sortLabel}
        </span>
        <div className="flex rounded-lg border border-slate-800 bg-slate-900/70 p-0.5 text-[11px]">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSortChange(opt.id)}
              className={`rounded-md px-2 py-1 font-medium transition-colors cursor-pointer ${
                sortBy === opt.id
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tb[opt.labelKey]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
