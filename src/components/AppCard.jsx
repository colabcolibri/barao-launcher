import React from 'react';
import { Play, Square, RotateCw, ExternalLink, Pencil, Trash2, FolderOpen } from 'lucide-react';

const ICON_BTN =
  'rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer';

export function AppCard({
  app,
  isSelected,
  isBusy,
  messages,
  onSelect,
  onStart,
  onStop,
  onRestart,
  onOpenUrl,
  onEdit,
  onDelete
}) {
  const isRunning = app.state !== 'stopped';
  const isExternal = app.state === 'running_external';

  return (
    <div
      onClick={() => onSelect(isSelected ? null : app.id)}
      className={`group cursor-pointer rounded-xl border p-4 transition-all ${
        isSelected
          ? 'border-emerald-500/60 bg-slate-900 shadow-sm shadow-emerald-950/30'
          : 'border-slate-800/80 bg-slate-900/45 hover:border-slate-700 hover:bg-slate-900/70'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-sm font-semibold text-slate-100">{app.name}</h2>
            {app.state === 'running_managed' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                {messages.status.runningManaged}
              </span>
            )}
            {isExternal && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-400">
                <span className="size-1.5 rounded-full bg-sky-400" />
                {messages.status.runningExternal}
              </span>
            )}
            {!isRunning && (
              <span className="rounded-full bg-slate-800/80 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                {messages.status.stopped}
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-slate-400">
            {app.port > 0 && (
              <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-slate-300">
                :{app.port}
              </span>
            )}
            {app.pid && <span className="text-slate-500">PID {app.pid}</span>}
            <span className="truncate text-slate-400">{app.command}</span>
          </div>

          <p className="mt-1.5 flex items-center gap-1.5 truncate text-[11px] text-slate-500">
            <FolderOpen className="size-3 shrink-0" /> {app.cwd}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {!isRunning ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onStart(app)}
              title={messages.actions.start}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Play className="size-3.5" /> {messages.actions.start}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onStop(app)}
                title={messages.actions.stop}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600/90 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Square className="size-3" /> {messages.actions.stop}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRestart(app)}
                title={messages.actions.restart}
                className={ICON_BTN}
              >
                <RotateCw className="size-3.5" />
              </button>
            </>
          )}

          {app.url && (
            <button
              type="button"
              onClick={() => onOpenUrl(app.url)}
              title={messages.actions.openBrowser}
              className={ICON_BTN}
            >
              <ExternalLink className="size-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onEdit(app)}
            title={messages.actions.edit}
            className={ICON_BTN}
          >
            <Pencil className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(app.id)}
            title={messages.actions.remove}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-red-400 transition-colors cursor-pointer"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
