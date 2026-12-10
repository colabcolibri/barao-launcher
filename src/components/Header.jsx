import React from 'react';
import { Plus, RefreshCw, Radar, Cpu, Globe, ArrowUpCircle, Plug } from 'lucide-react';
import { KeepAwakePopover } from './KeepAwakePopover';

const GHOST_BTN =
  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer';

export function Header({
  appVersion,
  activeCount,
  appsCount,
  radarCount,
  view,
  onViewChange,
  locale,
  onToggleLocale,
  keepAwakeStatus,
  caffeinateBusy,
  onConfigureKeepAwake,
  onOpenApiModal,
  onCheckUpdates,
  onRefresh,
  onNewApp,
  workspaceControls,
  t,
  messages
}) {
  return (
    <header className="border-b border-slate-800/70 bg-slate-900/60 backdrop-blur">
      {/* Row 1: Brand + global utilities */}
      <div className="flex items-center justify-between gap-3 px-5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/barao-logo.jpg"
            alt={messages.brand.title}
            className="size-8 shrink-0 rounded-lg object-cover ring-1 ring-slate-700/80"
          />
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-base font-semibold tracking-tight text-slate-100">
              {messages.brand.title}
            </h1>
            <span className="font-mono text-xs text-slate-500">v{appVersion}</span>
            {activeCount > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                {t('launcher.brand.activeCount', { count: activeCount })}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <KeepAwakePopover
            status={keepAwakeStatus}
            busy={caffeinateBusy}
            onConfigure={onConfigureKeepAwake}
            messages={messages}
          />

          <div className="mx-1 h-4 w-px shrink-0 bg-slate-800" />

          <button
            type="button"
            onClick={onToggleLocale}
            title="PT / EN"
            className={GHOST_BTN}
          >
            <Globe className="size-3.5 text-slate-400" />
            <span>{locale === 'pt-BR' ? 'PT' : 'EN'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenApiModal}
            title={messages.nav.apiMcp}
            className={GHOST_BTN}
          >
            <Plug className="size-3.5 text-emerald-400" />
            <span>{messages.nav.apiMcp}</span>
          </button>
          <button
            type="button"
            onClick={onCheckUpdates}
            title={messages.nav.checkUpdates}
            className={GHOST_BTN}
          >
            <ArrowUpCircle className="size-3.5 text-slate-400" />
          </button>
          <button
            type="button"
            onClick={onRefresh}
            title={messages.nav.refresh}
            className={GHOST_BTN}
          >
            <RefreshCw className="size-3.5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Row 2: Unified workspace bar (tabs + context controls + primary CTA) */}
      <div className="flex items-center justify-between gap-3 border-t border-slate-800/50 bg-slate-950/35 px-5 py-2">
        <div className="flex shrink-0 rounded-lg border border-slate-800/90 bg-slate-950/80 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onViewChange('apps')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1 font-medium transition-colors cursor-pointer ${
              view === 'apps' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="size-3.5 shrink-0" /> {t('launcher.nav.apps', { count: appsCount })}
          </button>
          <button
            type="button"
            onClick={() => onViewChange('radar')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1 font-medium transition-colors cursor-pointer ${
              view === 'radar'
                ? 'bg-slate-800 text-emerald-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radar className="size-3.5 shrink-0" /> {t('launcher.nav.radar', { count: radarCount })}
          </button>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          {workspaceControls}
          <button
            type="button"
            onClick={onNewApp}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
          >
            <Plus className="size-3.5 shrink-0" /> {messages.nav.newApp}
          </button>
        </div>
      </div>
    </header>
  );
}
