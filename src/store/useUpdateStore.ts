import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { APP_VERSION, LOOMA_ONE_UPDATE_LINK, UPDATE_CHECK_INTERVAL_MS, WEB_DOWNLOAD_URL } from '@/config/update';
import { checkForUpdate, type UpdateCheckResult } from '@/services/update/updateService';
import type { LatestRelease } from '@/services/update/versioning';
import { openWeb } from '@/services/account/accountService';

const LS_SKIPPED = 'looma_update_skipped_version';
const LS_AUTO = 'looma_update_auto_check';
const LS_LAST_CHECK = 'looma_update_last_check';

const ls = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

const isTauri = () => typeof window !== 'undefined' && Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__);

interface UpdateStore {
  currentVersion: string;
  latest: LatestRelease | null;
  /** Se muestra el aviso (hay versión nueva, no omitida y no pospuesta en esta sesión). */
  dialogOpen: boolean;
  checking: boolean;
  lastResult: UpdateCheckResult['status'] | 'idle';
  autoCheck: boolean;
  looma1Installed: boolean;
  setAutoCheck: (v: boolean) => void;
  /** `manual`: ignora la versión omitida y siempre informa del resultado. */
  check: (manual?: boolean) => Promise<UpdateCheckResult['status']>;
  startAutoChecks: () => () => void;
  download: () => Promise<void>;
  openLoomaOne: () => Promise<void>;
  later: () => void;
  skipThisVersion: () => void;
}

export const useUpdateStore = create<UpdateStore>((set, get) => ({
  currentVersion: APP_VERSION,
  latest: null,
  dialogOpen: false,
  checking: false,
  lastResult: 'idle',
  autoCheck: ls.get(LS_AUTO) !== '0',
  looma1Installed: false,

  setAutoCheck: (autoCheck) => {
    ls.set(LS_AUTO, autoCheck ? '1' : '0');
    set({ autoCheck });
  },

  check: async (manual = false) => {
    if (get().checking) return get().lastResult === 'idle' ? 'error' : (get().lastResult as UpdateCheckResult['status']);
    set({ checking: true });
    const res = await checkForUpdate(get().currentVersion);
    ls.set(LS_LAST_CHECK, String(Date.now()));
    if (res.status === 'available') {
      const skipped = ls.get(LS_SKIPPED) === res.latest.version;
      let installed = false;
      if (isTauri()) {
        try {
          installed = await invoke<boolean>('looma_one_installed');
        } catch {}
      }
      set({
        checking: false,
        lastResult: 'available',
        latest: res.latest,
        looma1Installed: installed,
        dialogOpen: manual || !skipped,
      });
    } else {
      set({ checking: false, lastResult: res.status, latest: res.status === 'up-to-date' ? res.latest : get().latest });
    }
    return res.status;
  },

  startAutoChecks: () => {
    const run = () => {
      if (!get().autoCheck) return;
      void get().check(false);
    };
    // Primera comprobación unos segundos después de abrir (no compite con el arranque) si pasó el intervalo.
    const last = Number(ls.get(LS_LAST_CHECK) ?? 0);
    const first = setTimeout(() => {
      if (Date.now() - last >= 60_000) run();
    }, 6000);
    const timer = setInterval(run, UPDATE_CHECK_INTERVAL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  },

  download: async () => {
    await openWeb(WEB_DOWNLOAD_URL);
    set({ dialogOpen: false });
  },

  openLoomaOne: async () => {
    if (isTauri()) await invoke('open_looma_one', { link: LOOMA_ONE_UPDATE_LINK });
    set({ dialogOpen: false });
  },

  later: () => set({ dialogOpen: false }),

  skipThisVersion: () => {
    const v = get().latest?.version;
    if (v) ls.set(LS_SKIPPED, v);
    set({ dialogOpen: false });
  },
}));
