import React from 'react';
import { RefreshCw, Radar, Cpu, Globe, ArrowUpCircle, Plug } from 'lucide-react';
import { KeepAwakePopover } from './KeepAwakePopover';

const ICON_BTN =
  'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg p-2 text-xs font-medium text-slate-400 hover:bg-slate-800/80 hover:text-slate-100 transition-colors cursor-pointer';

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
  t,
  messages
}) {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-slate-800/80 bg-slate-900/75 px-5 py-3 backdrop-blur">
      {/* Left: Brand */}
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
          <span className="hidden font-mono text-xs text-slate-500 xl:inline">v{appVersion}</span>
          {activeCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              {t('launcher.brand.activeCount', { count: activeCount })}
            </span>
          )}
        </div>
      </div>

      {/* Center: View Switcher */}
      <nav className="flex shrink-0 rounded-xl border border-slate-800 bg-slate-950/90 p-1 text-xs">
        <button
          type="button"
          onClick={() => onViewChange('apps')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer ${
            view === 'apps'
              ? 'bg-slate-800 text-white shadow-xs'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Cpu className="size-3.5 shrink-0" />
          <span>{t('launcher.nav.apps', { count: appsCount })}</span>
        </button>
        <button
          type="button"
          onClick={() => onViewChange('radar')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer ${
            view === 'radar'
              ? 'bg-slate-800 text-emerald-400 shadow-xs'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Radar className="size-3.5 shrink-0" />
          <span>{t('launcher.nav.radar', { count: radarCount })}</span>
        </button>
      </nav>

      {/* Right: Keep Awake + Utility Icons */}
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
          className={`${ICON_BTN} px-2`}
        >
          <Globe className="size-3.5" />
          <span>{locale === 'pt-BR' ? 'PT' : 'EN'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenApiModal}
          title={messages.nav.apiMcp}
          className={ICON_BTN}
        >
          <Plug className="size-3.5 text-emerald-400" />
        </button>
        <button
          type="button"
          onClick={onCheckUpdates}
          title={messages.nav.checkUpdates}
          className={ICON_BTN}
        >
          <ArrowUpCircle className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={onRefresh}
          title={messages.nav.refresh}
          className={ICON_BTN}
        >
          <RefreshCw className="size-3.5" />
        </button>
      </div>
    </header>
  );
}
