import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { ACCOUNT_CONFIGURED, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/config/account';
import type { AccountProvider } from './displayName';

const SUPABASE_PROVIDER: Record<AccountProvider, 'google' | 'github' | 'azure'> = {
  google: 'google',
  github: 'github',
  microsoft: 'azure',
};

let client: SupabaseClient | null = null;

export function getAccountClient(): SupabaseClient | null {
  if (!ACCOUNT_CONFIGURED) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'looma_account_session',
      },
    });
  }
  return client;
}

const isTauri = () => typeof window !== 'undefined' && Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__);

export class AccountError extends Error {
  constructor(public code: 'not_configured' | 'invalid_credentials' | 'network' | 'cancelled' | 'timeout' | 'desktop_only' | 'failed', message: string) {
    super(message);
  }
}

export async function signInWithPassword(email: string, password: string): Promise<User> {
  const c = getAccountClient();
  if (!c) throw new AccountError('not_configured', 'La cuenta de Looma no está configurada en esta compilación.');
  let res;
  try {
    res = await c.auth.signInWithPassword({ email: email.trim(), password });
  } catch {
    throw new AccountError('network', 'No se pudo conectar con Looma. Revisa tu conexión.');
  }
  if (res.error || !res.data.user) {
    const status = (res.error as { status?: number } | null)?.status;
    if (status === 400 || status === 401 || /invalid|credentials/i.test(res.error?.message ?? '')) {
      throw new AccountError('invalid_credentials', 'Correo o contraseña incorrectos (o el correo aún no está confirmado).');
    }
    throw new AccountError('failed', 'No se pudo iniciar sesión. Inténtalo de nuevo.');
  }
  return res.data.user;
}

/** Inicio de sesión con Google / GitHub / Microsoft mediante el navegador del sistema y un puerto local. */
export async function signInWithProvider(provider: AccountProvider): Promise<User> {
  const c = getAccountClient();
  if (!c) throw new AccountError('not_configured', 'La cuenta de Looma no está configurada en esta compilación.');
  if (!isTauri()) throw new AccountError('desktop_only', 'El inicio de sesión con proveedores solo está disponible en la aplicación de escritorio.');

  // Se escucha el evento ANTES de abrir el navegador para no perder una respuesta rápida.
  let resolveCb!: (v: { code: string | null; error: string | null }) => void;
  const callback = new Promise<{ code: string | null; error: string | null }>((r) => (resolveCb = r));
  const unlisten = await listen<{ code: string | null; error: string | null }>('looma-oauth-callback', (e) => resolveCb(e.payload));
  try {
    const port = await invoke<number>('account_oauth_listen');
    const { data, error } = await c.auth.signInWithOAuth({
      provider: SUPABASE_PROVIDER[provider],
      options: {
        redirectTo: `http://127.0.0.1:${port}/callback`,
        skipBrowserRedirect: true,
        ...(provider === 'microsoft' ? { scopes: 'email profile openid' } : {}),
      },
    });
    if (error || !data?.url) throw new AccountError('failed', 'No se pudo iniciar el acceso con ese proveedor.');
    await invoke('open_external_url', { url: data.url });

    const cb = await callback;
    if (cb.error === 'timeout') throw new AccountError('timeout', 'Se agotó el tiempo de espera del inicio de sesión.');
    if (!cb.code) throw new AccountError('cancelled', 'Inicio de sesión cancelado.');
    const ex = await c.auth.exchangeCodeForSession(cb.code);
    if (ex.error || !ex.data.user) throw new AccountError('failed', 'No se pudo completar el inicio de sesión.');
    return ex.data.user;
  } finally {
    unlisten();
  }
}

export async function signOut(): Promise<void> {
  const c = getAccountClient();
  if (!c) return;
  // «local»: cierra la sesión en este equipo aunque no haya conexión.
  await c.auth.signOut({ scope: 'local' });
}

export async function openWeb(url: string): Promise<void> {
  if (isTauri()) await invoke('open_external_url', { url });
  else window.open(url, '_blank', 'noopener,noreferrer');
}
