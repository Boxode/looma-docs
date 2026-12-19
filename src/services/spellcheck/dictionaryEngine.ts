import nspell from 'nspell';
import { rankSuggestions } from './suggestionEngine';

/**
 * Diccionarios Hunspell completos (español + inglés) para el modo navegador/fallback.
 * En la app de escritorio el mismo análisis lo hace Rust (`spellcheck_words_rust`) con los mismos archivos.
 */
type Speller = ReturnType<typeof nspell>;

let spellers: Speller[] = [];
let loading: Promise<void> | null = null;
/** Vocabulario moderno (anglicismos, marcas, siglas tecnológicas) que Hunspell no incluye. */
const extraWords = new Set<string>();
let esSpeller: Speller | null = null;

// Buscar sugerencias es caro: se cachean y solo se calculan unas pocas nuevas por pasada.
const verdictCache = new Map<string, DictionaryVerdict>();
let budget = 0;

/** Cuántas sugerencias nuevas (≈150 ms cada una con nspell) se pueden calcular en esta pasada. */
export function beginSpellPass(suggestionLimit = 0): void {
  budget = suggestionLimit;
}

export function clearDictionaryCache(): void {
  verdictCache.clear();
  pending.clear();
}

async function loadOne(lang: 'es' | 'en'): Promise<Speller | null> {
  try {
    const [aff, dic] = await Promise.all(
      ['aff', 'dic'].map(async (ext) => {
        const res = await fetch(`/dict/${lang}.${ext}`);
        if (!res.ok) throw new Error(`${lang}.${ext}: ${res.status}`);
        return res.text();
      })
    );
    return nspell(aff, dic);
  } catch (err) {
    console.warn(`[Looma] No se pudo cargar el diccionario ${lang}:`, err);
    return null;
  }
}

export function loadDictionaries(): Promise<void> {
  if (!loading) {
    const extra = fetch('/dict/extra-words.txt')
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => t.split(/\r?\n/).forEach((w) => w.trim() && extraWords.add(w.trim().toLowerCase())))
      .catch(() => undefined);
    loading = Promise.all([loadOne('es'), loadOne('en'), extra]).then(([es, en]) => {
      esSpeller = es;
      spellers = [es, en].filter((s): s is Speller => s !== null);
    });
  }
  return loading;
}

export function dictionariesReady(): boolean {
  return spellers.length > 0;
}

function edgeTrim(word: string): string {
  return word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

function acceptsAny(word: string): boolean {
  if (extraWords.has(word.toLowerCase())) return true;
  return spellers.some((s) => s.correct(word));
}

function isDictionaryWord(raw: string): boolean {
  if (acceptsAny(raw)) return true;
  const norm = raw.replace(/\u2019/g, "'");
  if (norm !== raw && acceptsAny(norm)) return true;
  const parts = norm.split(/[-']/).filter(Boolean);
  if (parts.length > 1) return parts.every((p) => p.length < 2 || acceptsAny(p));
  return false;
}

function shouldSkip(word: string): boolean {
  if (/[\d@/_]/.test(word)) return true;
  const letters = [...word].filter((c) => c.toLowerCase() !== c.toUpperCase());
  if (letters.length < 2) return true;
  const upper = letters.filter((c) => c === c.toUpperCase()).length;
  return upper === letters.length || upper > 1 || (upper === 1 && letters[0] !== letters[0].toUpperCase());
}

function distance(a: string, b: string): number {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  let prev = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[y.length];
}

export type DictionaryVerdict =
  | { status: 'skip' }
  | { status: 'ok' }
  | { status: 'unknown'; suggestion: string };

const pending = new Set<string>();

const manyCache = new Map<string, string[]>();

/** Varias sugerencias ordenadas (más probable primero), con contexto opcional de la palabra anterior. */
export function suggestMany(rawWord: string, prev?: string, max = 6): string[] {
  const word = edgeTrim(rawWord.trim());
  if (!dictionariesReady() || !word) return [];
  const cacheKey = `${word}|${(prev ?? '').toLowerCase()}|${max}`;
  const hit = manyCache.get(cacheKey);
  if (hit) return hit;
  const lib: string[] = [];
  for (const speller of spellers) {
    try {
      lib.push(...speller.suggest(word).slice(0, 5));
    } catch {
      /* palabras raras: sin ayuda de la librería */
    }
  }
  const out = rankSuggestions(word, {
    isCorrect: acceptsAny,
    isPreferred: (w) => (esSpeller ? esSpeller.correct(w) || extraWords.has(w.toLowerCase()) : false),
    librarySuggestions: lib,
    prev,
    max,
  });
  if (manyCache.size > 500) manyCache.clear();
  manyCache.set(cacheKey, out);
  return out;
}

function findSuggestion(word: string): string {
  return suggestMany(word)[0] ?? word;
}

/** Evalúa una palabra contra ES+EN. Requiere que `loadDictionaries()` haya terminado. */
export function checkWithDictionaries(rawWord: string): DictionaryVerdict {
  const word = edgeTrim(rawWord.trim());
  if (!dictionariesReady() || word.length < 3 || shouldSkip(word)) return { status: 'skip' };
  const cached = verdictCache.get(word);
  if (cached) {
    // Palabra ya marcada pero sin sugerencia real: se completa cuando haya presupuesto.
    if (pending.has(word) && budget > 0) {
      budget--;
      const done: DictionaryVerdict = { status: 'unknown', suggestion: findSuggestion(word) };
      verdictCache.set(word, done);
      pending.delete(word);
      return done;
    }
    return cached;
  }
  if (verdictCache.size > 40000) {
    verdictCache.clear();
    pending.clear();
  }
  if (isDictionaryWord(word)) {
    const ok: DictionaryVerdict = { status: 'ok' };
    verdictCache.set(word, ok);
    return ok;
  }
  if (budget <= 0) {
    const placeholder: DictionaryVerdict = { status: 'unknown', suggestion: word };
    verdictCache.set(word, placeholder);
    pending.add(word);
    return placeholder;
  }
  budget--;
  const verdict: DictionaryVerdict = { status: 'unknown', suggestion: findSuggestion(word) };
  verdictCache.set(word, verdict);
  return verdict;
}

/** Fuerza el cálculo de la sugerencia de una palabra (lento con nspell: usar solo bajo demanda). */
export function suggestNow(rawWord: string): string {
  const word = edgeTrim(rawWord.trim());
  if (!dictionariesReady() || !word) return rawWord;
  const cached = verdictCache.get(word);
  if (cached && cached.status === 'unknown' && !pending.has(word)) return cached.suggestion;
  const suggestion = findSuggestion(word);
  verdictCache.set(word, { status: 'unknown', suggestion });
  pending.delete(word);
  return suggestion;
}
