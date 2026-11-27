import React, { useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { Toaster, toast } from 'sonner';
import {
  Play,
  Square,
  RotateCw,
  ExternalLink,
  Terminal,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  X,
  FolderOpen,
  Radar,
  Cpu,
  BookmarkPlus
} from 'lucide-react';
import { useI18n } from './i18n';

const EMPTY_FORM = {
  id: '',
  name: '',
  cwd: '',
  command: 'pnpm start',
  port: 3333,
  url: 'http://127.0.0.1:3333',
  autoOpen: true,
  autoStart: false
};

export default function App() {
  const { t, messages } = useI18n();
  const m = messages.launcher;

  const [view, setView] = useState('apps'); // 'apps' | 'radar'
  const [apps, setApps] = useState([]);
  const [systemServices, setSystemServices] = useState([]);
  const [radarSearch, setRadarSearch] = useState('');
  const [showSystemDaemons, setShowSystemDaemons] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState(null);
  const selectedLogIdRef = useRef(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busyId, setBusyId] = useState(null);
  const logsEndRef = useRef(null);

  useEffect(() => {
    selectedLogIdRef.current = selectedLogId;
  }, [selectedLogId]);

  async function refresh() {
    try {
      const [list, discovered] = await Promise.all([
        invoke('get_apps_status'),
        invoke('discover_running_services')
      ]);
      setApps(list);
      setSystemServices(discovered);
      if (!selectedLogIdRef.current && list.length > 0) {
        setSelectedLogId(list[0].id);
      }
    } catch (err) {
      toast.error(String(err));
    }
  }

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 2500);
    let unlisten = null;
    listen('app-log', (event) => {
      const { id, line } = event.payload || {};
      if (!id) return;
      setApps((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, logs: [...(a.logs || []).slice(-299), line] } : a
        )
      );
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      clearInterval(timer);
      if (unlisten) unlisten();
    };
  }, []);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [apps, selectedLogId]);

  async function handleStart(app) {
    setBusyId(app.id);
    try {
      await invoke('start_app', { id: app.id });
      setSelectedLogId(app.id);
      toast.success(t('launcher.toasts.started', { name: app.name }));
      await refresh();
    } catch (err) {
      toast.error(String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleStop(app) {
    setBusyId(app.id);
    try {
      await invoke('stop_app', { id: app.id });
      toast.info(t('launcher.toasts.stopped', { name: app.name }));
      await refresh();
    } catch (err) {
      toast.error(String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRestart(app) {
    setBusyId(app.id);
    try {
      await invoke('stop_app', { id: app.id });
      await new Promise((r) => setTimeout(r, 400));
      await invoke('start_app', { id: app.id });
      setSelectedLogId(app.id);
      toast.success(t('launcher.toasts.restarted', { name: app.name }));
      await refresh();
    } catch (err) {
      toast.error(String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleOpenUrl(url) {
    if (!url) return;
    await invoke('open_app_url', { url });
  }

  async function handleKillSystemPid(pid) {
    try {
      await invoke('kill_system_pid', { pid });
      toast.info(t('launcher.toasts.killedPid', { pid }));
      await new Promise((r) => setTimeout(r, 250));
      await refresh();
    } catch (err) {
      toast.error(String(err));
    }
  }

  async function handlePickFolder() {
    try {
      const selected = await openDialog({ directory: true, multiple: false });
      if (typeof selected === 'string' && selected) {
        setForm((prev) => ({ ...prev, cwd: selected }));
      }
    } catch (err) {
      toast.error(String(err));
    }
  }

  function handleRegisterFromRadar(svc) {
    const folderName = svc.cwd ? svc.cwd.split('/').filter(Boolean).pop() : '';
    const isGlobalTool = svc.processName.toLowerCase() === 'mailpit' || svc.kind === 'E-mail Local';
    setForm({
      id: '',
      name: isGlobalTool ? svc.processName : (folderName || `${svc.processName} (${svc.port})`),
      cwd: isGlobalTool ? '~' : (svc.cwd || '~'),
      command: svc.commandLine || svc.processName,
      port: svc.port,
      url: `http://127.0.0.1:${svc.port}`,
      autoOpen: true,
      autoStart: false
    });
    setShowForm(true);
  }

  async function handleSaveForm(e) {
    e.preventDefault();
    const payload = {
      ...form,
      id: form.id || form.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `app-${Date.now()}`,
      port: Number(form.port) || 0
    };
    try {
      await invoke('save_app_config', { config: payload });
      toast.success(t('launcher.toasts.saved', { name: payload.name }));
      setShowForm(false);
      setForm(EMPTY_FORM);
      setView('apps');
      await refresh();
    } catch (err) {
      toast.error(String(err));
    }
  }

  async function handleDelete(id) {
    await invoke('delete_app_config', { id });
    if (selectedLogId === id) setSelectedLogId(null);
    toast.info(m.toasts.deleted);
    await refresh();
  }

  async function handleClearLogs(id) {
    await invoke('clear_app_logs', { id });
    setApps((prev) => prev.map((a) => (a.id === id ? { ...a, logs: [] } : a)));
  }

  const filteredRadar = useMemo(() => {
    const q = radarSearch.trim().toLowerCase();
    return systemServices.filter((s) => {
      if (!showSystemDaemons && s.isSystem) return false;
      if (!q) return true;
      const portsText = (s.ports || [s.port]).join(' ');
      return (
        portsText.includes(q) ||
        s.processName.toLowerCase().includes(q) ||
        s.commandLine.toLowerCase().includes(q) ||
        s.cwd.toLowerCase().includes(q) ||
        s.kind.toLowerCase().includes(q)
      );
    });
  }, [systemServices, radarSearch, showSystemDaemons]);

  const activeCount = apps.filter((a) => a.state !== 'stopped').length;
  const selectedApp = apps.find((a) => a.id === selectedLogId) || apps[0] || null;

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-900/70 px-5 py-3.5 backdrop-blur">
        <div className="flex items-center gap-3">
          <img
            src="/barao-logo.jpg"
            alt={m.brand.title}
            className="size-9 rounded-lg object-cover ring-1 ring-slate-700"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight">{m.brand.title}</h1>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                {t('launcher.brand.activeCount', { count: activeCount })}
              </span>
            </div>
            <p className="text-xs text-slate-400">{m.brand.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setView('apps')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                view === 'apps' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="size-3.5" /> {t('launcher.nav.apps', { count: apps.length })}
            </button>
            <button
              type="button"
              onClick={() => setView('radar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                view === 'radar' ? 'bg-slate-800 text-emerald-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Radar className="size-3.5" /> {t('launcher.nav.radar', { count: systemServices.length })}
            </button>
          </div>

          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="size-3.5" /> {m.nav.refresh}
          </button>
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY_FORM);
              setShowForm(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <Plus className="size-3.5" /> {m.nav.newApp}
          </button>
        </div>
      </header>

      {view === 'apps' ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-5 lg:grid-cols-12">
          <div className="space-y-3 overflow-y-auto pr-1 lg:col-span-6">
            {apps.map((app) => {
              const isRunning = app.state !== 'stopped';
              const isExternal = app.state === 'running_external';
              const isBusy = busyId === app.id;
              const isSelected = selectedApp?.id === app.id;

              return (
                <div
                  key={app.id}
                  onClick={() => setSelectedLogId(app.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-emerald-500/60 bg-slate-900'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-sm font-semibold">{app.name}</h2>
                        {app.state === 'running_managed' && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                            <span className="size-1.5 rounded-full bg-emerald-400" />
                            {m.status.runningManaged}
                          </span>
                        )}
                        {isExternal && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-400">
                            <span className="size-1.5 rounded-full bg-sky-400" />
                            {m.status.runningExternal}
                          </span>
                        )}
                        {!isRunning && (
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                            {m.status.stopped}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-400">
                        {app.port > 0 && <span>:{app.port}</span>}
                        {app.pid && <span>PID {app.pid}</span>}
                        <span className="truncate">{app.command}</span>
                      </div>
                      <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-500">
                        <FolderOpen className="size-3 shrink-0" /> {app.cwd}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      {!isRunning ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStart(app)}
                          title={m.actions.start}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                        >
                          <Play className="size-3.5" /> {m.actions.start}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStop(app)}
                            title={m.actions.stop}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600/90 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
                          >
                            <Square className="size-3" /> {m.actions.stop}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRestart(app)}
                            title={m.actions.restart}
                            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 cursor-pointer"
                          >
                            <RotateCw className="size-3.5" />
                          </button>
                        </>
                      )}

                      {app.url && (
                        <button
                          type="button"
                          onClick={() => handleOpenUrl(app.url)}
                          title={m.actions.openBrowser}
                          className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 cursor-pointer"
                        >
                          <ExternalLink className="size-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setForm({ ...EMPTY_FORM, ...app });
                          setShowForm(true);
                        }}
                        title={m.actions.edit}
                        className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 cursor-pointer"
                      >
                        <Pencil className="size-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(app.id)}
                        title={m.actions.remove}
                        className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex min-h-[260px] flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <Terminal className="size-3.5 text-emerald-400" />
                <span>{t('launcher.logs.title', { name: selectedApp?.name || m.logs.noneSelected })}</span>
              </div>
              {selectedApp && (
                <button
                  type="button"
                  onClick={() => handleClearLogs(selectedApp.id)}
                  className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {m.actions.clearLogs}
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto bg-slate-950/70 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              {!selectedApp || !selectedApp.logs?.length ? (
                <p className="text-slate-500">{m.logs.empty}</p>
              ) : (
                selectedApp.logs.map((line, i) => (
                  <div key={i} className={line.startsWith('[stderr]') ? 'text-amber-300' : line.startsWith('[launcher]') ? 'text-emerald-400' : ''}>
                    {line}
                  </div>
                ))
              )}
              <div ref={logsEndRef} />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">{m.radar.description}</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSystemDaemons}
                  onChange={(e) => setShowSystemDaemons(e.target.checked)}
                  className="rounded border-slate-700"
                />
                {m.radar.showSystem}
              </label>
              <input
                value={radarSearch}
                onChange={(e) => setRadarSearch(e.target.value)}
                placeholder={m.radar.searchPlaceholder}
                className="w-72 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto rounded-xl border border-slate-800 bg-slate-900/60">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-800 bg-slate-900 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">{m.radar.colPort}</th>
                  <th className="px-4 py-2.5">{m.radar.colType}</th>
                  <th className="px-4 py-2.5">{m.radar.colProcess}</th>
                  <th className="px-4 py-2.5">{m.radar.colCwd}</th>
                  <th className="px-4 py-2.5 text-right">{m.radar.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredRadar.map((svc) => (
                  <tr key={svc.pid} className="hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono">
                      <div className="flex flex-wrap gap-1">
                        {(svc.ports && svc.ports.length ? svc.ports : [svc.port]).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => handleOpenUrl(`http://127.0.0.1:${p}`)}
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
                            {m.radar.launcherBadge}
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
                          onClick={() => handleOpenUrl(`http://127.0.0.1:${svc.port}`)}
                          title={m.actions.openBrowser}
                          className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 cursor-pointer"
                        >
                          <ExternalLink className="size-3.5" />
                        </button>
                        {!svc.registeredAppName && (
                          <button
                            type="button"
                            onClick={() => handleRegisterFromRadar(svc)}
                            title={m.actions.saveAsApp}
                            className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-emerald-400 hover:bg-slate-700 cursor-pointer"
                          >
                            <BookmarkPlus className="size-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleKillSystemPid(svc.pid)}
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
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveForm}
            className="w-full max-w-md space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{form.id ? m.form.editTitle : m.form.createTitle}</h3>
              <button type="button" onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-slate-300">{m.form.nameLabel}</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={m.form.namePlaceholder}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">{m.form.cwdLabel}</label>
                <div className="flex gap-1.5">
                  <input
                    required
                    value={form.cwd}
                    onChange={(e) => setForm({ ...form, cwd: e.target.value })}
                    placeholder={m.form.cwdPlaceholder}
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handlePickFolder}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    <FolderOpen className="size-3.5" /> {m.actions.chooseFolder}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="mb-1 block text-slate-300">{m.form.commandLabel}</label>
                  <input
                    required
                    value={form.command}
                    onChange={(e) => setForm({ ...form, command: e.target.value })}
                    placeholder={m.form.commandPlaceholder}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">{m.form.portLabel}</label>
                  <input
                    type="number"
                    value={form.port}
                    onChange={(e) => setForm({ ...form, port: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-300">{m.form.urlLabel}</label>
                <input
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  placeholder={m.form.urlPlaceholder}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 outline-none focus:border-emerald-500"
                />
              </div>
              <label className="flex items-center gap-2 pt-1 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.autoOpen}
                  onChange={(e) => setForm({ ...form, autoOpen: e.target.checked })}
                  className="rounded border-slate-700"
                />
                {m.form.autoOpenLabel}
              </label>
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.autoStart}
                  onChange={(e) => setForm({ ...form, autoStart: e.target.checked })}
                  className="rounded border-slate-700"
                />
                {m.form.autoStartLabel}
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                {m.form.cancel}
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                {m.form.save}
              </button>
            </div>
          </form>
        </div>
      )}

      <Toaster richColors theme="dark" position="bottom-right" />
    </div>
  );
}
