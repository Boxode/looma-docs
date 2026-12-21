import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import { ACCOUNT_CONFIGURED } from '@/config/account';
import { deriveDisplayName, type AccountProvider } from '@/services/account/displayName';
import * as account from '@/services/account/accountService';
import { invoke } from '@tauri-apps/api/core';
import { cacheIdentity, cachedIdentity, fetchSharedIdentity } from '@/services/account/loomaOneAccount';
import { useDocumentStore } from './useDocumentStore';

export const DEFAULT_LOCAL_NAME = 'Usuario Local Looma';
const LS_LINKED = 'looma_account_linked';
const LS_LOCAL_NAME = 'looma_local_author_name';

export interface AccountUser {
  id: string;
  email: string;
  name: string;
  provider: string;
  /** Foto de la cuenta (data URL entregada por Looma One) o null. */
  avatarUrl?: string | null;
  /** La sesión viene de Looma One: aquí no se inicia ni se cierra sesión. */
  shared?: boolean;
}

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
  del: (k: string) => {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};

/**
 * Vincula (o desvincula) el nombre del usuario local con la cuenta de Looma:
 * - Al iniciar sesión, el nombre pasa a ser el de la cuenta (y se recuerda el nombre local anterior).
 * - Al cerrar sesión, se restaura el nombre local que tenía la persona (editable como siempre).
 */
export function syncAuthorWithAccount(user: AccountUser | null): void {
  const doc = useDocumentStore.getState();
  const linked = ls.get(LS_LINKED) === '1';
  if (user) {
    if (!linked) ls.set(LS_LOCAL_NAME, doc.authorName || DEFAULT_LOCAL_NAME);
    ls.set(LS_LINKED, '1');
    if (user.name && doc.authorName !== user.name) doc.setAuthorName(user.name);
  } else if (linked) {
    ls.del(LS_LINKED);
    doc.setAuthorName(ls.get(LS_LOCAL_NAME) || DEFAULT_LOCAL_NAME);
    ls.del(LS_LOCAL_NAME);
  }
}

export function toAccountUser(u: User | null): AccountUser | null {
  if (!u) return null;
  const provider = String((u.app_metadata as Record<string, unknown> | undefined)?.provider ?? 'email');
  return { id: u.id, email: u.email ?? '', name: deriveDisplayName(u), provider };
}

interface AccountStore {
  configured: boolean;
  ready: boolean;
  user: AccountUser | null;
  busy: AccountProvider | 'password' | null;
  error: string | null;
  /** ¿Hay Looma One en este equipo (instalado o abierto)? Entonces la cuenta se inicia allí. */
  loomaOne: boolean;
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
  init: () => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<boolean>;
  signInWithProvider: (provider: AccountProvider) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

let initialized = false;

export const useAccountStore = create<AccountStore>((set, get) => ({
  configured: ACCOUNT_CONFIGURED,
  ready: !ACCOUNT_CONFIGURED,
  user: null,
  busy: null,
  error: null,
  loomaOne: false,
  dialogOpen: false,
  setDialogOpen: (dialogOpen) => set({ dialogOpen, error: null }),
  clearError: () => set({ error: null }),

  init: async () => {
    if (initialized) return;
    initialized = true;
    const client = ACCOUNT_CONFIGURED ? account.getAccountClient() : null;
    const apply = (u: User | null) => {
      // Si la cuenta viene de Looma One, manda ella: la sesión propia de Docs no la pisa.
      if (get().user?.shared) return;
      const au = toAccountUser(u);
      set({ user: au, ready: true });
      syncAuthorWithAccount(au);
    };
    // Cuenta compartida: se inicia sesión una sola vez, en Looma One. Docs sólo recibe nombre, correo y foto.
    const useShared = (u: NonNullable<ReturnType<typeof cachedIdentity>>) => {
      const au: AccountUser = { ...u, shared: true };
      set({ user: au, ready: true });
      syncAuthorWithAccount(au);
    };
    const syncShared = async () => {
      const r = await fetchSharedIdentity();
      if (r.status !== 'unreachable') set({ loomaOne: true });
      if (r.status === 'signed-in') {
        cacheIdentity(r.user);
        useShared(r.user);
      } else if (r.status === 'signed-out') {
        cacheIdentity(null);
        if (get().user?.shared) {
          set({ user: null });
          syncAuthorWithAccount(null);
          const own = client ? (await client.auth.getSession()).data.session?.user ?? null : null;
          apply(own);
        }
      }
      // 'unreachable': Looma One cerrado o sin gateway; se mantiene lo que ya se mostraba.
    };
    // ¿Looma One está instalado? (aunque ahora esté cerrado). Si lo está, aquí no se pide iniciar sesión.
    void invoke<boolean>('looma_one_installed').then((v) => v && set({ loomaOne: true })).catch(() => {});
    const cached = cachedIdentity();
    if (cached) useShared(cached);
    if (client) {
      try {
        const { data } = await client.auth.getSession();
        apply(data.session?.user ?? null);
      } catch {
        set({ ready: true });
      }
      client.auth.onAuthStateChange((_event, session) => apply(session?.user ?? null));
    } else {
      set({ ready: true });
    }
    void syncShared();
    window.addEventListener('focus', () => void syncShared());
    window.setInterval(() => void syncShared(), 30_000);
  },

  signInWithPassword: async (email, password) => {
    set({ busy: 'password', error: null });
    try {
      const u = await account.signInWithPassword(email, password);
      const au = toAccountUser(u);
      set({ user: au, busy: null });
      syncAuthorWithAccount(au);
      return true;
    } catch (e) {
      set({ busy: null, error: e instanceof Error ? e.message : 'No se pudo iniciar sesión.' });
      return false;
    }
  },

  signInWithProvider: async (provider) => {
    set({ busy: provider, error: null });
    try {
      const u = await account.signInWithProvider(provider);
      const au = toAccountUser(u);
      set({ user: au, busy: null });
      syncAuthorWithAccount(au);
      return true;
    } catch (e) {
      const cancelled = e instanceof account.AccountError && e.code === 'cancelled';
      set({ busy: null, error: cancelled ? null : e instanceof Error ? e.message : 'No se pudo iniciar sesión.' });
      return false;
    }
  },

  signOut: async () => {
    // La sesión compartida se cierra en Looma One.
    if (get().user?.shared) return;
    try {
      await account.signOut();
    } finally {
      set({ user: null, error: null });
      syncAuthorWithAccount(null);
    }
  },
}));
