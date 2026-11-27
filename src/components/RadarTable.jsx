import React from 'react';
import { ExternalLink, BookmarkPlus, Square } from 'lucide-react';

export function RadarTable({
  services,
  search,
  onSearchChange,
  showSystemDaemons,
  onToggleSystemDaemons,
  t,
  messages,
  onOpenUrl,
  onRegisterFromRadar,
  onKillPid
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-400">{messages.radar.description}</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showSystemDaemons}
              onChange={(e) => onToggleSystemDaemons(e.target.checked)}
              className="rounded border-slate-700"
            />
            {messages.radar.showSystem}
          </label>
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={messages.radar.searchPlaceholder}
            className="w-72 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto rounded-xl border border-slate-800 bg-slate-900/60">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 border-b border-slate-800 bg-slate-900 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-2.5">{messages.radar.colPort}</th>
              <th className="px-4 py-2.5">{messages.radar.colType}</th>
              <th className="px-4 py-2.5">{messages.radar.colProcess}</th>
              <th className="px-4 py-2.5">{messages.radar.colCwd}</th>
              <th className="px-4 py-2.5 text-right">{messages.radar.colActions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {services.map((svc) => (
              <tr key={svc.pid} className="hover:bg-slate-800/40">
                <td className="px-4 py-2.5 font-mono">
                  <div className="flex flex-wrap gap-1">
                    {(svc.ports && svc.ports.length ? svc.ports : [svc.port]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => onOpenUrl(`http://127.0.0.1:${p}`)}
                        title={`http://127.0.0.1:${p}`}
                        className={`rounded px-1.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                          p === svc.port
                            ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        :{p}
                      </button>
                    ))}
                  </div>
                  <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                    PID {svc.pid}{svc.pgid ? ` • PGID ${svc.pgid}` : ''}
                  </div>
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-200">{svc.kind}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${svc.mode === 'dev' ? 'bg-amber-500/15 text-amber-300' : 'bg-sky-500/15 text-sky-300'}`}>
                      {svc.mode}
                    </span>
                    {svc.managedByLauncher && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        {messages.radar.launcherBadge}
                      </span>
                    )}
                    {svc.registeredAppName && !svc.managedByLauncher && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                        {svc.registeredAppName}
                      </span>
                    )}
                  </div>
                </td>
                <td className="max-w-[300px] px-4 py-2.5">
                  <div className="font-medium text-slate-200">{svc.processName}</div>
                  <div className="truncate font-mono text-[11px] text-slate-400" title={svc.commandLine}>
                    {svc.commandLine}
                  </div>
                </td>
                <td className="max-w-[220px] px-4 py-2.5 font-mono text-[11px] text-slate-400">
                  <div className="truncate" title={svc.cwd}>{svc.cwd || '-'}</div>
                </td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onOpenUrl(`http://127.0.0.1:${svc.port}`)}
                      title={messages.actions.openBrowser}
                      className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 cursor-pointer"
                    >
                      <ExternalLink className="size-3.5" />
                    </button>
                    {!svc.registeredAppName && (
                      <button
                        type="button"
                        onClick={() => onRegisterFromRadar(svc)}
                        title={messages.actions.saveAsApp}
                        className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-emerald-400 hover:bg-slate-700 cursor-pointer"
                      >
                        <BookmarkPlus className="size-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onKillPid(svc.pid)}
                      title={t('launcher.actions.killPid', { pid: svc.pid })}
                      className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-red-400 hover:bg-red-500/20 cursor-pointer"
                    >
                      <Square className="size-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
