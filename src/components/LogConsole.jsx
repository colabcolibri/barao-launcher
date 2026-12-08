import React, { useEffect, useRef } from 'react';
import { Terminal, X } from 'lucide-react';

export function LogConsole({ selectedApp, t, messages, onClearLogs, onClose }) {
  const logsEndRef = useRef(null);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedApp?.id, selectedApp?.logs?.length]);

  if (!selectedApp) return null;

  return (
    <div className="flex min-h-[260px] flex-col overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900/90 lg:col-span-6">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
          <Terminal className="size-3.5 text-emerald-400" />
          <span>{t('launcher.logs.title', { name: selectedApp.name })}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onClearLogs(selectedApp.id)}
            className="rounded px-2 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors cursor-pointer"
          >
            {messages.actions.clearLogs}
          </button>
          <button
            type="button"
            onClick={onClose}
            title={messages.actions.closeLogs}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto bg-slate-950/70 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
        {!selectedApp.logs?.length ? (
          <p className="text-slate-500">{messages.logs.empty}</p>
        ) : (
          selectedApp.logs.map((line, i) => (
            <div
              key={i}
              className={
                line.startsWith('[stderr]')
                  ? 'text-amber-300'
                  : line.startsWith('[launcher]')
                  ? 'text-emerald-400'
                  : ''
              }
            >
              {line}
            </div>
          ))
        )}
        <div ref={logsEndRef} />
      </div>
    </div>
  );
}
