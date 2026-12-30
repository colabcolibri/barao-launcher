import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { Toaster, toast } from 'sonner';
import { Header } from './components/Header';
import { AppsToolbar } from './components/AppsToolbar';
import { AppCard } from './components/AppCard';
import { ProjectGroupCard } from './components/ProjectGroupCard';
import { TagGroupCard } from './components/TagGroupCard';
import { LogConsole } from './components/LogConsole';
import { RadarTable } from './components/RadarTable';
import { AppFormModal } from './components/AppFormModal';
import { ApiMcpModal } from './components/ApiMcpModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { useCaffeinate } from './hooks/useCaffeinate';
import { useLauncherApps } from './hooks/useLauncherApps';
import { DragGhostOverlay, usePointerReorder } from './hooks/usePointerReorder';
import {
  filterApps,
  sortApps,
  groupApps,
  getUniqueGroups,
  getTagStats,
  normalizeTags,
  reorderKeysList,
  reorderSingleAppIds,
  reorderProjectTopEntries
} from './utils/appFilters';
import { useI18n } from './i18n';

const EMPTY_FORM = {
  id: '',
  name: '',
  group: '',
  tags: [],
  cwd: '',
  command: 'pnpm start',
  port: 3333,
  url: 'http://127.0.0.1:3333',
  autoOpen: true,
  autoStart: false
};

function readStoredJsonArray(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const { locale, setLocale, t, messages } = useI18n();
  const m = messages.launcher;

  const [view, setView] = useState('apps');
  const [appVersion, setAppVersion] = useState('0.4.0');
  const [appsSearch, setAppsSearch] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);
  const [selectedTags, setSelectedTags] = useState([]);
  const [groupBy, setGroupBy] = useState(
    () => localStorage.getItem('barao.apps.groupBy') || 'project'
  );
  const [sortBy, setSortBy] = useState(
    () => localStorage.getItem('barao.apps.sortBy') || 'default'
  );
  const [tagOrder, setTagOrder] = useState(() => readStoredJsonArray('barao.apps.tagOrder'));
  const [radarSearch, setRadarSearch] = useState('');
  const [showSystemDaemons, setShowSystemDaemons] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showApiModal, setShowApiModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [confirmState, setConfirmState] = useState(null);

  const { keepAwakeStatus, caffeinateBusy, configureKeepAwake } = useCaffeinate(m);
  const {
    apps,
    systemServices,
    busyId,
    refresh,
    startApp,
    stopApp,
    restartApp,
    startGroup,
    stopGroup,
    restartGroup,
    startTag,
    stopTag,
    restartTag,
    reorderApps,
    saveApp,
    deleteApp,
    clearLogs,
    killSystemPid,
    openUrl
  } = useLauncherApps({ t, messages: m });

  useEffect(() => {
    getVersion().then(setAppVersion).catch(() => {});
  }, []);

  async function handleCheckUpdates() {
    try {
      const res = await fetch(
        'https://api.github.com/repos/colabcolibri/barao-launcher/releases/latest'
      );
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const latest = String(data.tag_name || '').replace(/^v/, '');
      if (latest && latest !== appVersion) {
        toast.info(t('launcher.nav.newVersionAvailable', { version: `v${latest}` }), {
          action: {
            label: m.actions.openBrowser,
            onClick: () =>
              openUrl(data.html_url || 'https://github.com/colabcolibri/barao-launcher/releases')
          }
        });
      } else {
        toast.success(t('launcher.nav.upToDate', { version: `v${appVersion}` }));
      }
    } catch {
      toast.error(m.nav.updateCheckError);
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
    const isGlobalTool =
      svc.processName.toLowerCase() === 'mailpit' || svc.kind === 'E-mail Local';
    setForm({
      id: '',
      name: isGlobalTool ? svc.processName : folderName || `${svc.processName} (${svc.port})`,
      group: '',
      tags: svc.kind ? [svc.kind] : [],
      cwd: isGlobalTool ? '~' : svc.cwd || '~',
      command: svc.commandLine || svc.processName,
      port: svc.port,
      url: `http://127.0.0.1:${svc.port}`,
      autoOpen: true,
      autoStart: false
    });
    setShowForm(true);
  }

  async function handleSaveForm(e, finalTagsOverride) {
    e?.preventDefault?.();
    const tags = normalizeTags(finalTagsOverride ?? form.tags);
    const payload = {
      ...form,
      tags,
      id:
        form.id ||
        form.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') ||
        `app-${Date.now()}`,
      port: Number(form.port) || 0
    };
    try {
      await saveApp(payload);
      setShowForm(false);
      setForm(EMPTY_FORM);
      setView('apps');
    } catch (err) {
      toast.error(String(err));
    }
  }

  function requestDelete(id) {
    const target = apps.find((a) => a.id === id);
    if (!target) return;
    setConfirmState({
      title: t('launcher.confirm.deleteAppTitle', { name: target.name }),
      description: m.confirm.deleteAppDesc,
      confirmLabel: m.confirm.deleteAppAction,
      onConfirm: async () => {
        setConfirmState(null);
        await deleteApp(id);
        if (selectedLogId === id) setSelectedLogId(null);
      }
    });
  }

  function requestStop(app) {
    if (app.state !== 'running_external') {
      stopApp(app);
      return;
    }
    setConfirmState({
      title: t('launcher.confirm.stopExternalTitle', { name: app.name }),
      description: t('launcher.confirm.stopExternalDesc', { port: app.port }),
      confirmLabel: m.confirm.stopExternalAction,
      onConfirm: async () => {
        setConfirmState(null);
        await stopApp(app);
      }
    });
  }

  function requestStopGroup(groupName, groupAppsList) {
    const hasExternal = groupAppsList.some((a) => a.state === 'running_external');
    if (!hasExternal) {
      stopGroup(groupName);
      return;
    }
    setConfirmState({
      title: t('launcher.confirm.stopGroupExternalTitle', { group: groupName }),
      description: m.confirm.stopGroupExternalDesc,
      confirmLabel: m.confirm.stopGroupExternalAction,
      onConfirm: async () => {
        setConfirmState(null);
        await stopGroup(groupName);
      }
    });
  }

  function requestStopTag(tagKey, displayLabel, tagAppsList) {
    const hasExternal = tagAppsList.some((a) => a.state === 'running_external');
    if (!hasExternal) {
      stopTag(tagKey, displayLabel);
      return;
    }
    setConfirmState({
      title: t('launcher.confirm.stopTagExternalTitle', { tag: displayLabel }),
      description: m.confirm.stopTagExternalDesc,
      confirmLabel: m.confirm.stopTagExternalAction,
      onConfirm: async () => {
        setConfirmState(null);
        await stopTag(tagKey, displayLabel);
      }
    });
  }

  function handleAddServiceToGroup(groupName, cwd) {
    setForm({
      ...EMPTY_FORM,
      group: groupName,
      cwd: cwd || ''
    });
    setShowForm(true);
  }

  function handleAddServiceToTag(initialTags) {
    setForm({
      ...EMPTY_FORM,
      tags: initialTags
    });
    setShowForm(true);
  }

  function requestKillPid(pid) {
    const svc = systemServices.find((s) => s.pid === pid);
    setConfirmState({
      title: t('launcher.confirm.killPidTitle', { pid }),
      description: t('launcher.confirm.killPidDesc', { name: svc?.processName || `PID ${pid}` }),
      confirmLabel: m.confirm.killPidAction,
      onConfirm: async () => {
        setConfirmState(null);
        await killSystemPid(pid);
      }
    });
  }

  const handleSortChange = useCallback((next) => {
    setSortBy(next);
    localStorage.setItem('barao.apps.sortBy', next);
  }, []);

  const handleGroupByChange = useCallback((next) => {
    setGroupBy(next);
    localStorage.setItem('barao.apps.groupBy', next);
  }, []);

  const handleToggleTagFilter = useCallback((tagKey) => {
    setSelectedTags((prev) =>
      prev.includes(tagKey) ? prev.filter((k) => k !== tagKey) : [...prev, tagKey]
    );
  }, []);

  const tagStats = useMemo(() => getTagStats(apps, tagOrder), [apps, tagOrder]);

  // Keep selectedTags clean if a tag was deleted from all apps
  useEffect(() => {
    if (selectedTags.length === 0) return;
    const validKeys = new Set(tagStats.tags.map((t) => t.key));
    if (tagStats.untaggedCount > 0) validKeys.add('__untagged__');
    setSelectedTags((prev) => {
      const filtered = prev.filter((k) => validKeys.has(k));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [tagStats, selectedTags.length]);

  const visibleApps = useMemo(
    () =>
      sortApps(
        filterApps(apps, { search: appsSearch, activeOnly, selectedTags }),
        sortBy
      ),
    [apps, appsSearch, activeOnly, selectedTags, sortBy]
  );

  const groupedEntries = useMemo(
    () => groupApps(visibleApps, { groupBy, tagOrder }),
    [visibleApps, groupBy, tagOrder]
  );
  const existingGroups = useMemo(() => getUniqueGroups(apps), [apps]);

  const handlePointerReorder = useCallback(
    ({ scope, sourceKey, targetKey, position }) => {
      if (scope === 'tag-sections') {
        const allSectionKeys = groupApps(apps, { groupBy: 'tag', tagOrder }).map((e) => e.tagKey);
        const mergedKeys = [
          ...allSectionKeys,
          ...tagOrder.filter((k) => !allSectionKeys.includes(k))
        ];
        const nextTagOrder = reorderKeysList(mergedKeys, sourceKey, targetKey, position);
        setTagOrder(nextTagOrder);
        localStorage.setItem('barao.apps.tagOrder', JSON.stringify(nextTagOrder));
        return;
      }

      const baseApps = sortBy === 'default' ? apps : sortApps(apps, sortBy);
      if (sortBy !== 'default') {
        handleSortChange('default');
        toast.info(m.toasts.switchedToCustomOrder);
      }

      const nextIds =
        scope === 'project-top'
          ? reorderProjectTopEntries(baseApps, sourceKey, targetKey, position)
          : reorderSingleAppIds(baseApps, sourceKey, targetKey, position);

      reorderApps(nextIds);
    },
    [apps, tagOrder, sortBy, handleSortChange, m.toasts.switchedToCustomOrder, reorderApps]
  );

  const { dragState, getItemDragProps, getDragStatus } = usePointerReorder({
    onReorder: handlePointerReorder
  });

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
  const selectedApp = apps.find((a) => a.id === selectedLogId) || null;
  const hasAnyFilter = Boolean(appsSearch || activeOnly || selectedTags.length > 0);
  const singleTopScope = groupBy === 'none' ? 'flat' : 'project-top';

  return (
    <div className="flex h-screen flex-col overflow-x-hidden bg-slate-950 text-slate-100">
      <Header
        appVersion={appVersion}
        activeCount={activeCount}
        appsCount={apps.length}
        radarCount={systemServices.length}
        view={view}
        onViewChange={setView}
        locale={locale}
        onToggleLocale={() => setLocale(locale === 'pt-BR' ? 'en-US' : 'pt-BR')}
        keepAwakeStatus={keepAwakeStatus}
        caffeinateBusy={caffeinateBusy}
        onConfigureKeepAwake={configureKeepAwake}
        onOpenApiModal={() => setShowApiModal(true)}
        onCheckUpdates={handleCheckUpdates}
        onRefresh={refresh}
        t={t}
        messages={m}
      />

      {view === 'apps' ? (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden p-5">
          <div className={selectedApp ? 'mb-4' : 'mx-auto mb-4 w-full max-w-5xl'}>
            <AppsToolbar
              search={appsSearch}
              onSearchChange={setAppsSearch}
              activeOnly={activeOnly}
              onToggleActiveOnly={setActiveOnly}
              activeCount={activeCount}
              groupBy={groupBy}
              onGroupByChange={handleGroupByChange}
              sortBy={sortBy}
              onSortChange={handleSortChange}
              tagStats={tagStats}
              selectedTags={selectedTags}
              onToggleTag={handleToggleTagFilter}
              onClearTags={() => setSelectedTags([])}
              onNewApp={() => {
                setForm(EMPTY_FORM);
                setShowForm(true);
              }}
              messages={m}
            />
          </div>

          <div
            className={`min-h-0 flex-1 ${
              selectedApp ? 'grid grid-cols-1 gap-4 lg:grid-cols-12' : 'overflow-y-auto'
            }`}
          >
            {visibleApps.length === 0 ? (
              <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center lg:col-span-6">
                <p className="text-sm text-slate-400">
                  {apps.length === 0 ? m.appsToolbar.emptyAll : m.appsToolbar.emptyFiltered}
                </p>
                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setAppsSearch('');
                      setActiveOnly(false);
                      setSelectedTags([]);
                    }}
                    className="mt-3 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    {m.appsToolbar.clearFilters}
                  </button>
                )}
              </div>
            ) : (
              <div
                className={
                  selectedApp
                    ? 'space-y-2.5 overflow-y-auto pr-1 py-1 lg:col-span-6'
                    : 'mx-auto w-full max-w-5xl space-y-2.5 py-1 pb-4'
                }
              >
                {groupedEntries.map((entry) => {
                  if (entry.type === 'group') {
                    return (
                      <ProjectGroupCard
                        key={entry.key}
                        entryKey={entry.key}
                        topScope="project-top"
                        groupName={entry.groupName}
                        apps={entry.apps}
                        selectedAppId={selectedApp?.id}
                        selectedTags={selectedTags}
                        compact={Boolean(selectedApp)}
                        busyId={busyId}
                        getItemDragProps={getItemDragProps}
                        getDragStatus={getDragStatus}
                        t={t}
                        messages={m}
                        onSelect={setSelectedLogId}
                        onTagClick={handleToggleTagFilter}
                        onStart={startApp}
                        onStop={requestStop}
                        onRestart={restartApp}
                        onOpenUrl={openUrl}
                        onEdit={(a) => {
                          setForm({ ...EMPTY_FORM, ...a, tags: a.tags || [] });
                          setShowForm(true);
                        }}
                        onDelete={requestDelete}
                        onStartGroup={startGroup}
                        onStopGroup={requestStopGroup}
                        onRestartGroup={restartGroup}
                        onAddServiceToGroup={handleAddServiceToGroup}
                      />
                    );
                  }

                  if (entry.type === 'tag') {
                    return (
                      <TagGroupCard
                        key={entry.key}
                        tagKey={entry.tagKey}
                        tagName={entry.tagName}
                        isUntagged={entry.isUntagged}
                        apps={entry.apps}
                        selectedAppId={selectedApp?.id}
                        selectedTags={selectedTags}
                        compact={Boolean(selectedApp)}
                        busyId={busyId}
                        getItemDragProps={getItemDragProps}
                        getDragStatus={getDragStatus}
                        t={t}
                        messages={m}
                        onSelect={setSelectedLogId}
                        onTagClick={handleToggleTagFilter}
                        onStart={startApp}
                        onStop={requestStop}
                        onRestart={restartApp}
                        onOpenUrl={openUrl}
                        onEdit={(a) => {
                          setForm({ ...EMPTY_FORM, ...a, tags: a.tags || [] });
                          setShowForm(true);
                        }}
                        onDelete={requestDelete}
                        onStartTag={startTag}
                        onStopTag={requestStopTag}
                        onRestartTag={restartTag}
                        onAddServiceToTag={handleAddServiceToTag}
                      />
                    );
                  }

                  const cardDragProps = getItemDragProps({
                    scope: singleTopScope,
                    itemKey: entry.app.id,
                    label: entry.app.name
                  });
                  const cardStatus = getDragStatus(singleTopScope, entry.app.id);

                  return (
                    <AppCard
                      key={entry.key}
                      app={entry.app}
                      compact={Boolean(selectedApp)}
                      showGroupBadge={groupBy === 'none'}
                      selectedTags={selectedTags}
                      isSelected={selectedApp?.id === entry.app.id}
                      isBusy={busyId === entry.app.id}
                      isDragging={cardStatus.isDragging}
                      dropPosition={cardStatus.dropPosition}
                      dragProps={cardDragProps}
                      messages={m}
                      onSelect={setSelectedLogId}
                      onTagClick={handleToggleTagFilter}
                      onStart={startApp}
                      onStop={requestStop}
                      onRestart={restartApp}
                      onOpenUrl={openUrl}
                      onEdit={(a) => {
                        setForm({ ...EMPTY_FORM, ...a, tags: a.tags || [] });
                        setShowForm(true);
                      }}
                      onDelete={requestDelete}
                    />
                  );
                })}
              </div>
            )}

            <LogConsole
              selectedApp={selectedApp}
              t={t}
              messages={m}
              onClearLogs={clearLogs}
              onClose={() => setSelectedLogId(null)}
            />
          </div>
        </main>
      ) : (
        <RadarTable
          services={filteredRadar}
          search={radarSearch}
          onSearchChange={setRadarSearch}
          showSystemDaemons={showSystemDaemons}
          onToggleSystemDaemons={setShowSystemDaemons}
          t={t}
          messages={m}
          onOpenUrl={openUrl}
          onRegisterFromRadar={handleRegisterFromRadar}
          onKillPid={requestKillPid}
        />
      )}

      <AppFormModal
        open={showForm}
        form={form}
        existingGroups={existingGroups}
        existingTags={tagStats.tags}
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

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || m.confirm.deleteAppAction}
        cancelLabel={m.confirm.cancel}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />

      <DragGhostOverlay dragState={dragState} />
      <Toaster richColors theme="dark" position="bottom-right" />
    </div>
  );
}
