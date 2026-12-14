import React, { useState } from 'react';
import { Layers, ChevronDown, ChevronRight, Play, Square, RotateCw, Plus } from 'lucide-react';
import { AppCard } from './AppCard';

export function ProjectGroupCard({
  groupName,
  apps,
  selectedAppId,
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
    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/35 p-3.5 md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex min-w-0 items-center gap-2 text-left cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="size-4 shrink-0 text-slate-400" />
          ) : (
            <ChevronDown className="size-4 shrink-0 text-slate-400" />
          )}
          <Layers className="size-4 shrink-0 text-emerald-400" />
          <span className="truncate text-base font-semibold text-slate-100">{groupName}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              hasRunning
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {t('launcher.groups.activeRatio', { active: activeCount, total: apps.length })}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasStopped && (
            <button
              type="button"
              disabled={isGroupBusy}
              onClick={() => onStartGroup(groupName)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/90 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors cursor-pointer"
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
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RotateCw className="size-3" /> {messages.groups.restartAll}
              </button>
              <button
                type="button"
                disabled={isGroupBusy}
                onClick={() => onStopGroup(groupName, apps)}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600/90 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Square className="size-3" /> {messages.groups.stopAll}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onAddServiceToGroup(groupName, defaultCwd)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
          >
            <Plus className="size-3" /> {messages.groups.addService.replace(/^\+\s*/, '')}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {apps.map((app) => (
            <AppCard
              key={app.id}
              app={app}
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
    </div>
  );
}
