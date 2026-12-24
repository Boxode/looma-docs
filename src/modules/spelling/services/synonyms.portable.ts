/** Edición portable: sin consultas a internet. */
import type { SynonymResult } from './synonyms';

export async function openSource(_url: string): Promise<void> {}

export async function findSynonyms(_word: string, _english: boolean): Promise<SynonymResult> {
  return { meanings: [], source: '' };
}
