import React, { useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { getVersion } from '@tauri-apps/api/app';
import { listen } from '@tauri-apps/api/event';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { Toaster, toast } from 'sonner';
import { Plus, RefreshCw, Radar, Cpu, Globe, ArrowUpCircle, Plug } from 'lucide-react';
import { AppCard } from './components/AppCard';
import { LogConsole } from './components/LogConsole';
import { RadarTable } from './components/RadarTable';
import { AppFormModal } from './components/AppFormModal';
import { ApiMcpModal } from './components/ApiMcpModal';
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
  const { locale, setLocale, t, messages } = useI18n();
  const m = messages.launcher;

  const [view, setView] = useState('apps');
  const [appVersion, setAppVersion] = useState('0.1.0');
  const [apps, setApps] = useState([]);
  const [systemServices, setSystemServices] = useState([]);
  const [radarSearch, setRadarSearch] = useState('');
  const [showSystemDaemons, setShowSystemDaemons] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState(null);
  const selectedLogIdRef = useRef(null);
  const [showForm, setShowForm] = useState(false);
  const [showApiModal, setShowApiModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busyId, setBusyId] = useState(null);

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
    getVersion().then(setAppVersion).catch(() => {});
    refresh();
    const timer = setInterval(refresh, 2500);
    let unlistenLogs = null;
    let unlistenUpdates = null;
    listen('app-log', (event) => {
      const { id, line } = event.payload || {};
      if (!id) return;
      setApps((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, logs: [...(a.logs || []).slice(-299), line] } : a
        )
      );
    }).then((fn) => {
      unlistenLogs = fn;
    });
    listen('apps-updated', () => {
      refresh();
    }).then((fn) => {
      unlistenUpdates = fn;
    });

    return () => {
      clearInterval(timer);
      if (unlistenLogs) unlistenLogs();
      if (unlistenUpdates) unlistenUpdates();
    };
  }, []);

  async function runAppAction(appId, fn) {
    setBusyId(appId);
    try {
      await fn();
      await refresh();
    } catch (err) {
      toast.error(String(err));
    } finally {
      setBusyId(null);
    }
  }

  const handleStart = (app) =>
    runAppAction(app.id, async () => {
      await invoke('start_app', { id: app.id });
      setSelectedLogId(app.id);
      toast.success(t('launcher.toasts.started', { name: app.name }));
    });

  const handleStop = (app) =>
    runAppAction(app.id, async () => {
      await invoke('stop_app', { id: app.id });
      toast.info(t('launcher.toasts.stopped', { name: app.name }));
    });

  const handleRestart = (app) =>
    runAppAction(app.id, async () => {
      await invoke('stop_app', { id: app.id });
      await new Promise((r) => setTimeout(r, 400));
      await invoke('start_app', { id: app.id });
      setSelectedLogId(app.id);
      toast.success(t('launcher.toasts.restarted', { name: app.name }));
    });

  const handleOpenUrl = (url) => {
    if (url) invoke('open_app_url', { url });
  };

  async function handleCheckUpdates() {
    try {
      const res = await fetch('https://api.github.com/repos/colabcolibri/barao-launcher/releases/latest');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const latest = String(data.tag_name || '').replace(/^v/, '');
      if (latest && latest !== appVersion) {
        toast.info(t('launcher.nav.newVersionAvailable', { version: `v${latest}` }), {
          action: {
            label: m.actions.openBrowser,
            onClick: () => handleOpenUrl(data.html_url || 'https://github.com/colabcolibri/barao-launcher/releases')
          }
        });
      } else {
        toast.success(t('launcher.nav.upToDate', { version: `v${appVersion}` }));
      }
    } catch {
      toast.error(m.nav.updateCheckError);
    }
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
              <span className="font-mono text-[11px] text-slate-500">v{appVersion}</span>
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
            onClick={() => setLocale(locale === 'pt-BR' ? 'en-US' : 'pt-BR')}
            title="PT / EN"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Globe className="size-3.5" /> {locale === 'pt-BR' ? 'PT' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => setShowApiModal(true)}
            title={m.nav.apiMcp}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Plug className="size-3.5 text-emerald-400" /> {m.nav.apiMcp}
          </button>
          <button
            type="button"
            onClick={handleCheckUpdates}
            title={m.nav.checkUpdates}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <ArrowUpCircle className="size-3.5" />
          </button>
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
            {apps.map((app) => (
              <AppCard
                key={app.id}
                app={app}
                isSelected={selectedApp?.id === app.id}
                isBusy={busyId === app.id}
                messages={m}
                onSelect={setSelectedLogId}
                onStart={handleStart}
                onStop={handleStop}
                onRestart={handleRestart}
                onOpenUrl={handleOpenUrl}
                onEdit={(a) => {
                  setForm({ ...EMPTY_FORM, ...a });
                  setShowForm(true);
                }}
                onDelete={handleDelete}
              />
            ))}
          </div>

          <LogConsole
            selectedApp={selectedApp}
            t={t}
            messages={m}
            onClearLogs={handleClearLogs}
          />
        </div>
      ) : (
        <RadarTable
          services={filteredRadar}
          search={radarSearch}
          onSearchChange={setRadarSearch}
          showSystemDaemons={showSystemDaemons}
          onToggleSystemDaemons={setShowSystemDaemons}
          t={t}
          messages={m}
          onOpenUrl={handleOpenUrl}
          onRegisterFromRadar={handleRegisterFromRadar}
          onKillPid={handleKillSystemPid}
        />
      )}

      <AppFormModal
        open={showForm}
        form={form}
        onChange={setForm}
        onPickFolder={handlePickFolder}
        onClose={() => setShowForm(false)}
        onSubmit={handleSaveForm}
        messages={m}
      />

      <ApiMcpModal
        open={showApiModal}
        onClose={() => setShowApiModal(false)}
        messages={m}
      />

      <Toaster richColors theme="dark" position="bottom-right" />
    </div>
  );
}
