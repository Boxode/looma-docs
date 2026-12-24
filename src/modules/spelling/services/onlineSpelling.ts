/**
 * Sugerencias en línea opcionales (servidor compatible con LanguageTool).
 * Desactivadas por defecto. La edición portable sustituye este archivo por `onlineSpelling.portable.ts`.
 */
import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime } from '@/shared/native/nativeCompute';
import { languageCode } from './languageCode';

export interface OnlineSpellingSettings {
  enabled: boolean;
  url: string;
}

const STORAGE_KEY = 'looma.spelling.online';
const DEFAULTS: OnlineSpellingSettings = { enabled: false, url: 'http://localhost:8081' };
/** Tras un fallo no se reintenta durante este tiempo, para no retrasar cada sugerencia sin conexión. */
const RETRY_AFTER_MS = 30_000;
const CACHE_LIMIT = 500;

const cache = new Map<string, string[]>();
let pausedUntil = 0;

export function getOnlineSettings(): OnlineSpellingSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return {
      enabled: saved?.enabled === true,
      url: typeof saved?.url === 'string' ? saved.url : DEFAULTS.url,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveOnlineSettings(settings: OnlineSpellingSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Sin almacenamiento disponible: la opción queda desactivada.
  }
  cache.clear();
  pausedUntil = 0;
}

/** Devuelve [] si está desactivado, no hay conexión o el servidor falla: entonces manda el diccionario interno. */
export async function onlineSuggestions(word: string, prev: string | undefined, documentLanguage: string): Promise<string[]> {
  const { enabled, url } = getOnlineSettings();
  if (!enabled || !isTauriRuntime() || Date.now() < pausedUntil) return [];

  const language = languageCode(documentLanguage);
  const key = JSON.stringify([url, language, prev ?? '', word]);
  const cached = cache.get(key);
  if (cached) return cached;

  try {
    const list = await invoke<string[]>('spellcheck_suggest_online', { url, word, prev: prev ?? null, language });
    if (cache.size >= CACHE_LIMIT) cache.clear();
    cache.set(key, list);
    return list;
  } catch {
    pausedUntil = Date.now() + RETRY_AFTER_MS;
    return [];
  }
}
