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
    <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
      <div className="relative w-44 sm:w-52">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={tb.searchPlaceholder}
          className="w-full rounded-lg border border-slate-800 bg-slate-950/80 py-1 pl-8 pr-6 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-500/60 transition-colors"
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
        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
          activeOnly
            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
            : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
        }`}
      >
        <span
          className={`size-1.5 rounded-full ${activeOnly ? 'bg-emerald-400' : 'bg-slate-500'}`}
        />
        <span>{tb.activeOnly}</span>
        <span className="font-mono text-xs opacity-75">({activeCount})</span>
      </button>

      <label className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/60 px-2 py-1 text-xs text-slate-400 hover:border-slate-700 transition-colors cursor-pointer">
        <ArrowUpDown className="size-3 text-slate-500" />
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
  );
}
