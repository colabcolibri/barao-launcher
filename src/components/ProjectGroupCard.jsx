import React, { useState } from 'react';
import { Layers, ChevronDown, ChevronRight, Play, Square, RotateCw, Plus } from 'lucide-react';
import { AppCard } from './AppCard';

export function ProjectGroupCard({
  groupName,
  apps,
  selectedAppId,
  compact = false,
  busyId,
  t,
  messages,
  onSelect,
  onStart,
  onStop,
  onRestart,
  onOpenUrl,
  onEdit,
  onDelete,
  onStartGroup,
  onStopGroup,
  onRestartGroup,
  onAddServiceToGroup
}) {
  const [collapsed, setCollapsed] = useState(false);
  const activeCount = apps.filter((a) => a.state !== 'stopped').length;
  const hasStopped = activeCount < apps.length;
  const hasRunning = activeCount > 0;
  const isGroupBusy = busyId === `group:${groupName}`;
  const defaultCwd = apps[0]?.cwd || '';

  return (
    <section className="overflow-hidden rounded-xl border border-slate-800/90 bg-slate-900/50">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 px-4 py-3">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="size-4 shrink-0 text-slate-500" />
          ) : (
            <ChevronDown className="size-4 shrink-0 text-slate-500" />
          )}
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
            <Layers className="size-4" />
          </span>
          <span className="truncate text-base font-semibold text-slate-100">{groupName}</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              hasRunning
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {t('launcher.groups.activeRatio', { active: activeCount, total: apps.length })}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {hasStopped && (
            <button
              type="button"
              disabled={isGroupBusy}
              onClick={() => onStartGroup(groupName)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-600 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Play className="size-3" /> {messages.groups.startAll}
            </button>
          )}
          {hasRunning && (
            <>
              <button
                type="button"
                disabled={isGroupBusy}
                onClick={() => onRestartGroup(groupName, apps)}
                title={messages.groups.restartAll}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RotateCw className="size-3" />
                {!compact && <span>{messages.groups.restartAll}</span>}
              </button>
              <button
                type="button"
                disabled={isGroupBusy}
                onClick={() => onStopGroup(groupName, apps)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/15 px-2.5 py-1 text-xs font-medium text-red-300 hover:bg-red-600 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Square className="size-3" /> {messages.groups.stopAll}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onAddServiceToGroup(groupName, defaultCwd)}
            title={messages.groups.addService}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
          >
            <Plus className="size-3.5" />
            {!compact && <span>{messages.groups.addService.replace(/^\+\s*/, '')}</span>}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="divide-y divide-slate-800/60 border-t border-slate-800/70">
          {apps.map((app) => (
            <AppCard
              key={app.id}
              app={app}
              variant="row"
              compact={compact}
              isSelected={selectedAppId === app.id}
              isBusy={busyId === app.id || isGroupBusy}
              messages={messages}
              onSelect={onSelect}
              onStart={onStart}
              onStop={onStop}
              onRestart={onRestart}
              onOpenUrl={onOpenUrl}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}
