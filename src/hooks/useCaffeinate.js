import { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { toast } from 'sonner';

const DEFAULT_STATUS = {
  active: false,
  mode: 'system',
  durationMinutes: null,
  expiresAt: null
};

/**
 * Manages the OS keep-awake (caffeinate) state, mode, and optional timer
 * synchronized with the Tauri backend and system tray.
 */
export function useCaffeinate(messages) {
  const [status, setStatus] = useState(DEFAULT_STATUS);
  const [busy, setBusy] = useState(false);

  const syncStatus = useCallback(() => {
    invoke('get_caffeinate_status')
      .then((res) => {
        if (res && typeof res === 'object') {
          setStatus(res);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    syncStatus();

    let unlisten = null;
    listen('caffeinate-changed', (event) => {
      if (event.payload && typeof event.payload === 'object') {
        setStatus(event.payload);
      }
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, [syncStatus]);

  // Refresh status periodically while a timed session is active so expiry is reflected immediately.
  useEffect(() => {
    if (!status.active || !status.expiresAt) return undefined;
    const timer = setInterval(syncStatus, 10000);
    return () => clearInterval(timer);
  }, [status.active, status.expiresAt, syncStatus]);

  const configureKeepAwake = useCallback(
    async ({ enabled, mode = status.mode, durationMinutes = status.durationMinutes }, silent = false) => {
      if (busy) return;
      setBusy(true);
      try {
        const next = await invoke('set_caffeinate_enabled', {
          enabled,
          mode,
          durationMinutes
        });
        setStatus(next);
        if (!silent) {
          toast[next.active ? 'success' : 'info'](
            next.active ? messages.toasts.keepAwakeOn : messages.toasts.keepAwakeOff
          );
        }
      } catch (err) {
        toast.error(String(err));
      } finally {
        setBusy(false);
      }
    },
    [busy, messages.toasts.keepAwakeOff, messages.toasts.keepAwakeOn, status.durationMinutes, status.mode]
  );

  const toggleKeepAwake = useCallback(
    () => configureKeepAwake({ enabled: !status.active }),
    [configureKeepAwake, status.active]
  );

  return {
    keepAwakeStatus: status,
    caffeinateBusy: busy,
    configureKeepAwake,
    toggleKeepAwake
  };
}
