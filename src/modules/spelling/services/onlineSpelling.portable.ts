/** Edición portable: no hay sugerencias en línea ni se envía texto a ningún servidor. */
import type { OnlineSpellingSettings } from './onlineSpelling';

export function getOnlineSettings(): OnlineSpellingSettings {
  return { enabled: false, url: '' };
}

export function saveOnlineSettings(_settings: OnlineSpellingSettings): void {}

export async function onlineSuggestions(_word: string, _prev: string | undefined, _documentLanguage: string): Promise<string[]> {
  return [];
}
