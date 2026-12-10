import React, { useEffect, useRef, useState } from 'react';
import { Terminal, X, Copy, Check, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

export function LogConsole({ selectedApp, t, messages, onClearLogs, onClose }) {
  const logsEndRef = useRef(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedApp?.id, selectedApp?.logs?.length]);

  useEffect(() => {
    setCopied(false);
  }, [selectedApp?.id]);

  if (!selectedApp) return null;

  const hasLogs = Boolean(selectedApp.logs?.length);

  async function handleCopy() {
    if (!hasLogs) return;
    try {
      await navigator.clipboard.writeText(selectedApp.logs.join('\n'));
      setCopied(true);
      toast.success(messages.logs.copiedToast);
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      toast.error(String(err));
    }
  }

  return (
    <div className="flex min-h-[260px] flex-col overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900/90 lg:col-span-6">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-200">
          <Terminal className="size-3.5 shrink-0 text-emerald-400" />
          <span className="truncate">{t('launcher.logs.title', { name: selectedApp.name })}</span>
          {hasLogs && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              {selectedApp.logs.length}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={!hasLogs}
            onClick={handleCopy}
            title={messages.actions.copyLogs}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="size-3 text-emerald-400" />
            ) : (
              <Copy className="size-3" />
            )}
            <span>{copied ? messages.actions.copiedLogs : messages.actions.copyLogs}</span>
          </button>
          <button
            type="button"
            disabled={!hasLogs}
            onClick={() => onClearLogs(selectedApp.id)}
            title={messages.actions.clearLogs}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Trash2 className="size-3" />
            <span>{messages.actions.clearLogs}</span>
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
      <div className="flex-1 overflow-y-auto bg-slate-950/70 p-3 font-mono text-[11px] leading-relaxed text-slate-300 select-text">
        {!hasLogs ? (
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
