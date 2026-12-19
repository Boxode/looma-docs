import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import { ACCOUNT_CONFIGURED } from '@/config/account';
import { deriveDisplayName, type AccountProvider } from '@/services/account/displayName';
import * as account from '@/services/account/accountService';
import { useDocumentStore } from './useDocumentStore';

export const DEFAULT_LOCAL_NAME = 'Usuario Local Looma';
const LS_LINKED = 'looma_account_linked';
const LS_LOCAL_NAME = 'looma_local_author_name';

export interface AccountUser {
  id: string;
  email: string;
  name: string;
  provider: string;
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
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
  init: () => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<boolean>;
  signInWithProvider: (provider: AccountProvider) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

let initialized = false;

export const useAccountStore = create<AccountStore>((set) => ({
  configured: ACCOUNT_CONFIGURED,
  ready: !ACCOUNT_CONFIGURED,
  user: null,
  busy: null,
  error: null,
  dialogOpen: false,
  setDialogOpen: (dialogOpen) => set({ dialogOpen, error: null }),
  clearError: () => set({ error: null }),

  init: async () => {
    if (initialized || !ACCOUNT_CONFIGURED) return;
    initialized = true;
    const client = account.getAccountClient();
    if (!client) return;
    const apply = (u: User | null) => {
      const au = toAccountUser(u);
      set({ user: au, ready: true });
      syncAuthorWithAccount(au);
    };
    try {
      const { data } = await client.auth.getSession();
      apply(data.session?.user ?? null);
    } catch {
      set({ ready: true });
    }
    client.auth.onAuthStateChange((_event, session) => apply(session?.user ?? null));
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
    try {
      await account.signOut();
    } finally {
      set({ user: null, error: null });
      syncAuthorWithAccount(null);
    }
  },
}));
