import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { toast } from 'sonner';

/**
 * Manages registered launcher apps, system radar services, and real-time log streaming.
 */
export function useLauncherApps({ t, messages }) {
  const [apps, setApps] = useState([]);
  const [systemServices, setSystemServices] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const refreshSeqRef = useRef(0);

  const refresh = useCallback(async () => {
    const seq = ++refreshSeqRef.current;
    try {
      const [list, discovered] = await Promise.all([
        invoke('get_apps_status'),
        invoke('discover_running_services')
      ]);
      if (seq === refreshSeqRef.current) {
        setApps(list);
        setSystemServices(discovered);
      }
    } catch (err) {
      toast.error(String(err));
    }
  }, []);

  useEffect(() => {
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
  }, [refresh]);

  const runAppAction = useCallback(
    async (appId, fn) => {
      setBusyId(appId);
      try {
        await fn();
        await refresh();
      } catch (err) {
        toast.error(String(err));
      } finally {
        setBusyId(null);
      }
    },
    [refresh]
  );

  const startApp = useCallback(
    (app) =>
      runAppAction(app.id, async () => {
        await invoke('start_app', { id: app.id });
        toast.success(t('launcher.toasts.started', { name: app.name }));
      }),
    [runAppAction, t]
  );

  const stopApp = useCallback(
    (app) =>
      runAppAction(app.id, async () => {
        await invoke('stop_app', { id: app.id });
        toast.info(t('launcher.toasts.stopped', { name: app.name }));
      }),
    [runAppAction, t]
  );

  const restartApp = useCallback(
    (app) =>
      runAppAction(app.id, async () => {
        await invoke('stop_app', { id: app.id });
        await new Promise((r) => setTimeout(r, 400));
        await invoke('start_app', { id: app.id, skipAutoOpen: true });
        toast.success(t('launcher.toasts.restarted', { name: app.name }));
      }),
    [runAppAction, t]
  );

  const startGroup = useCallback(
    (groupName) =>
      runAppAction(`group:${groupName}`, async () => {
        await invoke('start_group', { group: groupName });
        toast.success(t('launcher.toasts.groupStarted', { group: groupName }));
      }),
    [runAppAction, t]
  );

  const stopGroup = useCallback(
    (groupName) =>
      runAppAction(`group:${groupName}`, async () => {
        await invoke('stop_group', { group: groupName });
        toast.info(t('launcher.toasts.groupStopped', { group: groupName }));
      }),
    [runAppAction, t]
  );

  const restartGroup = useCallback(
    (groupName, groupAppsList) =>
      runAppAction(`group:${groupName}`, async () => {
        const running = groupAppsList.filter((a) => a.state !== 'stopped');
        for (const app of running) {
          await invoke('stop_app', { id: app.id });
        }
        await new Promise((r) => setTimeout(r, 400));
        for (const app of running) {
          await invoke('start_app', { id: app.id, skipAutoOpen: true });
        }
        toast.success(t('launcher.toasts.groupRestarted', { group: groupName }));
      }),
    [runAppAction, t]
  );

  const startTag = useCallback(
    (tagKey, displayLabel) =>
      runAppAction(`tag:${tagKey}`, async () => {
        await invoke('start_tag', { tag: tagKey });
        toast.success(t('launcher.toasts.tagStarted', { tag: displayLabel }));
      }),
    [runAppAction, t]
  );

  const stopTag = useCallback(
    (tagKey, displayLabel) =>
      runAppAction(`tag:${tagKey}`, async () => {
        await invoke('stop_tag', { tag: tagKey });
        toast.info(t('launcher.toasts.tagStopped', { tag: displayLabel }));
      }),
    [runAppAction, t]
  );

  const restartTag = useCallback(
    (tagKey, displayLabel, tagAppsList) =>
      runAppAction(`tag:${tagKey}`, async () => {
        const running = tagAppsList.filter((a) => a.state !== 'stopped');
        for (const app of running) {
          await invoke('stop_app', { id: app.id });
        }
        await new Promise((r) => setTimeout(r, 400));
        for (const app of running) {
          await invoke('start_app', { id: app.id, skipAutoOpen: true });
        }
        toast.success(t('launcher.toasts.tagRestarted', { tag: displayLabel }));
      }),
    [runAppAction, t]
  );

  const reorderApps = useCallback(
    async (orderedIds) => {
      // Bump sequence to prevent an in-flight poll from reverting optimistic order
      refreshSeqRef.current += 1;
      setApps((prev) => {
        const byId = new Map(prev.map((a) => [a.id, a]));
        const next = [];
        for (const id of orderedIds) {
          if (byId.has(id)) {
            next.push(byId.get(id));
            byId.delete(id);
          }
        }
        for (const rest of byId.values()) {
          next.push(rest);
        }
        return next;
      });

      try {
        await invoke('reorder_apps', { orderedIds });
      } catch (err) {
        toast.error(String(err));
        await refresh();
      }
    },
    [refresh]
  );

  const saveApp = useCallback(
    async (payload) => {
      await invoke('save_app_config', { config: payload });
      toast.success(t('launcher.toasts.saved', { name: payload.name }));
      await refresh();
    },
    [refresh, t]
  );

  const deleteApp = useCallback(
    async (id) => {
      await invoke('delete_app_config', { id });
      toast.info(messages.toasts.deleted);
      await refresh();
    },
    [messages.toasts.deleted, refresh]
  );

  const clearLogs = useCallback(async (id) => {
    await invoke('clear_app_logs', { id });
    setApps((prev) => prev.map((a) => (a.id === id ? { ...a, logs: [] } : a)));
  }, []);

  const killSystemPid = useCallback(
    async (pid) => {
      try {
        await invoke('kill_system_pid', { pid });
        toast.info(t('launcher.toasts.killedPid', { pid }));
        await new Promise((r) => setTimeout(r, 250));
        await refresh();
      } catch (err) {
        toast.error(String(err));
      }
    },
    [refresh, t]
  );

  const openUrl = useCallback((url) => {
    if (url) invoke('open_app_url', { url });
  }, []);

  return {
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
  };
}
