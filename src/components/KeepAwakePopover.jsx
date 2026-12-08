import React, { useEffect, useRef, useState } from 'react';
import { Coffee, ChevronDown, Monitor, Cpu, Clock, Info } from 'lucide-react';

const DURATION_OPTIONS = [
  { value: null, key: 'indefinite' },
  { value: 30, label: '30m' },
  { value: 60, label: '1h' },
  { value: 120, label: '2h' },
  { value: 240, label: '4h' }
];

function formatCountdown(expiresAt, nowSecs) {
  if (!expiresAt) return null;
  const remaining = Math.max(0, expiresAt - nowSecs);
  const hours = Math.floor(remaining / 3600);
  const mins = Math.floor((remaining % 3600) / 60);
  const secs = remaining % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function KeepAwakePopover({ status, busy, onConfigure, messages }) {
  const [open, setOpen] = useState(false);
  const [nowSecs, setNowSecs] = useState(() => Math.floor(Date.now() / 1000));
  const containerRef = useRef(null);
  const ka = messages.nav.keepAwake;

  useEffect(() => {
    if (!status.active || !status.expiresAt) return undefined;
    setNowSecs(Math.floor(Date.now() / 1000));
    const timer = setInterval(() => {
      setNowSecs(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [status.active, status.expiresAt]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const countdown = status.active ? formatCountdown(status.expiresAt, nowSecs) : null;

  const handleModeSelect = (mode) => {
    onConfigure(
      { enabled: status.active, mode, durationMinutes: status.durationMinutes },
      !status.active
    );
  };

  const handleDurationSelect = (durationMinutes) => {
    onConfigure(
      { enabled: status.active, mode: status.mode, durationMinutes },
      !status.active
    );
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
        title={status.active ? messages.nav.keepAwakeTooltipOn : messages.nav.keepAwakeTooltipOff}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
          status.active
            ? 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/20'
            : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
        }`}
      >
        <Coffee className={`size-3.5 shrink-0 ${status.active ? 'text-amber-400' : ''}`} />
        <span>{status.active ? messages.nav.keepAwakeOn : messages.nav.keepAwakeOff}</span>
        {countdown && (
          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-amber-200">
            {countdown}
          </span>
        )}
        {status.active && !countdown && (
          <span className="size-1.5 rounded-full bg-amber-400 animate-pulse" />
        )}
        <ChevronDown className="size-3 shrink-0 opacity-70" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 whitespace-normal rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-2xl shadow-black/60">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Coffee className={`size-4 ${status.active ? 'text-amber-400' : 'text-slate-400'}`} />
              <span className="text-xs font-semibold text-slate-100">{ka.title}</span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onConfigure({
                  enabled: !status.active,
                  mode: status.mode,
                  durationMinutes: status.durationMinutes
                })
              }
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                status.active
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {status.active ? ka.on : ka.off}
            </button>
          </div>

          {status.active && countdown && (
            <div className="mt-3 flex items-center justify-between rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs">
              <span className="text-amber-200/80">{ka.remainingLabel}</span>
              <span className="font-mono font-semibold tabular-nums text-amber-300">
                {countdown}
              </span>
            </div>
          )}

          <div className="mt-3 space-y-3">
            <div>
              <p className="mb-1.5 text-[11px] font-medium text-slate-400">{ka.modeLabel}</p>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => handleModeSelect('display')}
                  className={`flex w-full items-start gap-2.5 rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                    status.mode === 'display'
                      ? 'border-amber-500/40 bg-amber-500/10 text-slate-100'
                      : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <Monitor className="mt-0.5 size-3.5 shrink-0 text-amber-400" />
                  <div>
                    <div className="text-xs font-medium text-slate-200">{ka.modeDisplay}</div>
                    <div className="text-[11px] leading-snug text-slate-400">
                      {ka.modeDisplayDesc}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleModeSelect('system')}
                  className={`flex w-full items-start gap-2.5 rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                    status.mode === 'system'
                      ? 'border-amber-500/40 bg-amber-500/10 text-slate-100'
                      : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <Cpu className="mt-0.5 size-3.5 shrink-0 text-amber-400" />
                  <div>
                    <div className="text-xs font-medium text-slate-200">{ka.modeSystem}</div>
                    <div className="text-[11px] leading-snug text-slate-400">
                      {ka.modeSystemDesc}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <Clock className="size-3" /> {ka.durationLabel}
              </p>
              <div className="grid grid-cols-5 gap-1">
                {DURATION_OPTIONS.map((opt) => {
                  const selected = status.durationMinutes === opt.value;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => handleDurationSelect(opt.value)}
                      title={opt.key ? ka[opt.key] : opt.label}
                      className={`rounded-md border px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                          : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      {opt.value === null ? '∞' : opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {!status.active && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onConfigure({
                    enabled: true,
                    mode: status.mode,
                    durationMinutes: status.durationMinutes
                  })
                }
                className="w-full rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer disabled:opacity-50"
              >
                {ka.activateWithDuration}
                {status.durationMinutes ? ` (${status.durationMinutes >= 60 ? `${status.durationMinutes / 60}h` : `${status.durationMinutes}m`})` : ''}
              </button>
            )}

            <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5 text-[11px] leading-relaxed text-slate-400">
              <div className="mb-1 flex items-center gap-1.5 font-medium text-slate-300">
                <Info className="size-3 text-sky-400" /> {ka.howItWorksTitle}
              </div>
              <p>{ka.howItWorks}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
