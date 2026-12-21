import { invoke } from '@tauri-apps/api/core';

/** Identidad que Looma One comparte con las apps de la suite (nunca la sesión ni tokens). */
export interface SharedUser {
  id: string;
  email: string;
  name: string;
  provider: string;
  avatarUrl: string | null;
}

export type SharedIdentity = { status: 'unreachable' } | { status: 'signed-out' } | { status: 'signed-in'; user: SharedUser };

const LS_KEY = 'looma_one_identity';
const AVATAR = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');

/** Interpreta la respuesta de Looma One con desconfianza: cualquier cosa rara cuenta como «sin conexión con Looma One». */
export function parseSharedIdentity(raw: string | null | undefined): SharedIdentity {
  if (!raw) return { status: 'unreachable' };
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return { status: 'unreachable' };
  }
  if (!v || typeof v !== 'object') return { status: 'unreachable' };
  const o = v as Record<string, unknown>;
  if (o.signedIn === false) return { status: 'signed-out' };
  if (o.signedIn !== true) return { status: 'unreachable' };
  const id = str(o.id, 64);
  if (!id) return { status: 'unreachable' };
  const email = str(o.email, 254);
  const name = str(o.name, 80) || email.split('@')[0] || '';
  const avatar = typeof o.avatar === 'string' && o.avatar.length <= 400_000 && AVATAR.test(o.avatar) ? o.avatar : null;
  return { status: 'signed-in', user: { id, email, name, provider: str(o.provider, 30) || 'email', avatarUrl: avatar } };
}

const isTauri = () => typeof window !== 'undefined' && Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__);

export async function fetchSharedIdentity(): Promise<SharedIdentity> {
  if (!isTauri()) return { status: 'unreachable' };
  try {
    return parseSharedIdentity(await invoke<string | null>('looma_one_account'));
  } catch {
    return { status: 'unreachable' };
  }
}

/** Última identidad vista: permite mostrar el nombre y la foto aunque Looma One esté cerrado o no haya internet. */
export function cacheIdentity(user: SharedUser | null): void {
  try {
    if (user) localStorage.setItem(LS_KEY, JSON.stringify(user));
    else localStorage.removeItem(LS_KEY);
  } catch {}
}

export function cachedIdentity(): SharedUser | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const r = parseSharedIdentity(JSON.stringify({ signedIn: true, ...JSON.parse(raw), avatar: JSON.parse(raw).avatarUrl }));
    return r.status === 'signed-in' ? r.user : null;
  } catch {
    return null;
  }
}
