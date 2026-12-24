/**
 * Sinónimos de Wiktionary (se piden solo cuando la persona los busca).
 * La edición portable sustituye este archivo por `synonyms.portable.ts`.
 */
import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime } from '@/shared/native/nativeCompute';

export interface SynonymResult {
  meanings: { kind: string; words: string[] }[];
  source: string;
}

/** Abre en el navegador la página de Wiktionary citada como fuente. */
export async function openSource(url: string): Promise<void> {
  await invoke('open_external_url', { url });
}

export async function findSynonyms(word: string, english: boolean): Promise<SynonymResult> {
  if (!isTauriRuntime()) throw new Error('Los sinónimos solo están disponibles en la aplicación de escritorio.');
  try {
    return await invoke<SynonymResult>('spellcheck_synonyms', { word, english });
  } catch (err) {
    throw new Error(typeof err === 'string' ? err : 'No se pudieron buscar sinónimos.');
  }
}
