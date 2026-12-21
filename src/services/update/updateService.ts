import { UPDATE_REPO } from '@/config/update';
import { isNewer, pickLatestStable, type LatestRelease } from './versioning';

export type UpdateCheckResult =
  | { status: 'available'; latest: LatestRelease }
  | { status: 'up-to-date'; latest: LatestRelease | null }
  | { status: 'error'; reason: 'offline' | 'rate-limit' | 'not-found' | 'bad-response' };

/** Consulta las versiones publicadas en GitHub (solo lectura, sin credenciales ni datos del usuario). */
export async function checkForUpdate(currentVersion: string, fetchImpl: typeof fetch = fetch, timeoutMs = 8000): Promise<UpdateCheckResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${UPDATE_REPO}/releases?per_page=30`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: ctrl.signal,
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (res.status === 403 || res.status === 429) return { status: 'error', reason: 'rate-limit' };
    if (res.status === 404) return { status: 'error', reason: 'not-found' };
    if (!res.ok) return { status: 'error', reason: 'bad-response' };
    const text = await res.text();
    if (text.length > 5_000_000) return { status: 'error', reason: 'bad-response' };
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return { status: 'error', reason: 'bad-response' };
    }
    const latest = pickLatestStable(json);
    if (latest && isNewer(latest.version, currentVersion)) return { status: 'available', latest };
    return { status: 'up-to-date', latest };
  } catch {
    return { status: 'error', reason: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}
