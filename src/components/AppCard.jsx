import React from 'react';
import {
  Play,
  Square,
  RotateCw,
  ExternalLink,
  Pencil,
  Trash2,
  FolderOpen,
  GripVertical,
  Layers
} from 'lucide-react';
import { DropIndicatorLine } from '../hooks/usePointerReorder';
import { getTagPalette, normalizeTags } from '../utils/appFilters';

const ICON_BTN =
  'rounded-lg p-1.5 text-slate-500 group-hover:text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer';

export function AppCard({
  app,
  variant = 'card',
  compact = false,
  showGroupBadge = false,
  selectedTags = [],
  isSelected,
  isBusy,
  isDragging = false,
  dropPosition = null,
  dragProps = {},
  messages,
  onSelect,
  onTagClick,
  onStart,
  onStop,
  onRestart,
  onOpenUrl,
  onEdit,
  onDelete
}) {
  const isRunning = app.state !== 'stopped';
  const isExternal = app.state === 'running_external';
  const isRow = variant === 'row';
  const tags = normalizeTags(app.tags);
  const groupName = (app.group || '').trim();

  const statusDotClass =
    app.state === 'running_managed'
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]'
      : isExternal
      ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.65)]'
      : 'bg-slate-600';

  const containerClass = isRow
    ? `group relative flex items-center justify-between gap-4 px-3.5 py-3 cursor-pointer transition-all ${
        isSelected
          ? 'bg-emerald-500/8 shadow-[inset_2px_0_0_0_rgb(52,211,153)]'
          : 'hover:bg-slate-800/35'
      } ${isDragging ? 'opacity-40' : ''}`
    : `group relative flex items-center justify-between gap-4 rounded-xl border px-3.5 py-3.5 cursor-pointer transition-all ${
        isSelected
          ? 'border-emerald-500/50 bg-slate-900 shadow-sm shadow-emerald-950/30'
          : 'border-slate-800/80 bg-slate-900/50 hover:border-slate-700/90 hover:bg-slate-900/75'
      } ${isDragging ? 'opacity-40 scale-[0.99]' : ''}`;

  return (
    <div
      {...dragProps}
      onClick={() => onSelect(isSelected ? null : app.id)}
      className={containerClass}
    >
      <DropIndicatorLine position={dropPosition} />

      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          data-drag-handle="true"
          title={messages.actions.dragReorder}
          className="flex shrink-0 items-center rounded-md p-1 text-slate-600 group-hover:text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 cursor-grab active:cursor-grabbing transition-colors"
        >
          <GripVertical className="size-3.5" />
        </span>

        <span
          className={`size-2.5 shrink-0 rounded-full ${statusDotClass}`}
          title={
            app.state === 'running_managed'
              ? messages.status.runningManaged
              : isExternal
              ? messages.status.runningExternal
              : messages.status.stopped
          }
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-medium text-slate-100">{app.name}</h2>
            {app.port > 0 && (
              <span className="rounded-md bg-slate-800/90 px-2 py-0.5 font-mono text-xs text-slate-300">
                :{app.port}
              </span>
            )}
            {showGroupBadge && groupName && (
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 text-xs text-slate-300">
                <Layers className="size-3 text-emerald-400" />
                <span>{groupName}</span>
              </span>
            )}
            {isExternal && (
              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-medium text-sky-400">
                {messages.status.runningExternal}
              </span>
            )}
            {app.pid && !compact && (
              <span className="font-mono text-xs text-slate-500">PID {app.pid}</span>
            )}
            {tags.map((tag) => {
              const lower = tag.toLowerCase();
              const isTagFiltered = selectedTags.includes(lower);
              const palette = getTagPalette(tag);
              return (
                <button
                  key={lower}
                  type="button"
                  data-no-drag="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTagClick?.(lower);
                  }}
                  title={tag}
                  className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    isTagFiltered ? palette.activeFilter : `${palette.badge} hover:brightness-125`
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>

          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
            <span className="truncate font-mono text-slate-400">{app.command}</span>
            {!compact && app.cwd && (
              <>
                <span className="text-slate-700">•</span>
                <span className="flex min-w-0 items-center gap-1 truncate text-slate-500">
                  <FolderOpen className="size-3 shrink-0" />
                  <span className="truncate">{app.cwd}</span>
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div
        data-no-drag="true"
        className="flex shrink-0 items-center gap-1"
        onClick={(e) => e.stopPropagation()}
      >
        {!isRunning ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onStart(app)}
            title={messages.actions.start}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-600 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-600 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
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
          className="rounded-lg p-1.5 text-slate-600 group-hover:text-slate-400 hover:bg-slate-800 hover:text-red-400 transition-colors cursor-pointer"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
