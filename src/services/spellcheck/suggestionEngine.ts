/**
 * Motor de sugerencias ortográficas (español + inglés), independiente del diccionario concreto.
 *
 * Nspell/Hunspell proponen pocas palabras y a veces absurdas («socialez» → «sociaces»). Aquí se generan
 * candidatos propios (confusiones fonéticas del español, tildes, transposiciones, letras de más/menos,
 * teclas vecinas), se validan contra el diccionario y se ordenan por un coste de edición ponderado:
 * lo que suena igual (s/z/c, b/v, ll/y, g/j, h muda…) cuesta mucho menos que cambiar una letra al azar.
 * Las sugerencias de la propia librería se mezclan como candidatos extra.
 *
 * El equivalente en Rust vive en src-tauri/src/commands/spell_suggest.rs (mismo algoritmo).
 */

const LETTERS = 'abcdefghijklmnopqrstuvwxyzñáéíóúü';
const ACCENT_MAP: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };
const ACCENT_OF: Record<string, string[]> = {
  a: ['á'],
  e: ['é'],
  i: ['í'],
  o: ['ó'],
  u: ['ú', 'ü'],
};

/** Reescrituras fonéticas (de → a) que se prueban en cada posición. */
const PHONETIC: Array<[string, string]> = [
  ['s', 'z'],
  ['z', 's'],
  ['s', 'c'],
  ['c', 's'],
  ['z', 'c'],
  ['c', 'z'],
  ['b', 'v'],
  ['v', 'b'],
  ['ll', 'y'],
  ['y', 'll'],
  ['g', 'j'],
  ['j', 'g'],
  ['', 'h'],
  ['h', ''],
  ['x', 's'],
  ['s', 'x'],
  ['k', 'c'],
  ['c', 'k'],
  ['qu', 'k'],
  ['k', 'qu'],
  ['qu', 'c'],
  ['c', 'qu'],
  ['nb', 'mb'],
  ['np', 'mp'],
  ['mb', 'nb'],
  ['mp', 'np'],
  ['n', 'ñ'],
  ['ñ', 'n'],
  ['ñ', 'ni'],
  ['i', 'y'],
  ['y', 'i'],
  ['cc', 'c'],
  ['c', 'cc'],
  ['rr', 'r'],
  ['r', 'rr'],
  ['ss', 's'],
  ['s', 'ss'],
  ['ct', 'cc'],
  ['cs', 'x'],
  ['gu', 'g'],
  ['g', 'gu'],
  ['gü', 'gu'],
  ['gu', 'gü'],
  ['w', 'u'],
  ['u', 'w'],
  ['ph', 'f'],
  ['f', 'ph'],
  ['sc', 's'],
  ['s', 'sc'],
];

const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const NEIGHBORS: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  KEY_ROWS.forEach((row, r) => {
    [...row].forEach((ch, i) => {
      let n = '';
      if (row[i - 1]) n += row[i - 1];
      if (row[i + 1]) n += row[i + 1];
      for (const dr of [-1, 1]) {
        const o = KEY_ROWS[r + dr];
        if (!o) continue;
        for (const di of [-1, 0, 1]) if (o[i + di]) n += o[i + di];
      }
      map[ch] = n;
    });
  });
  map['ñ'] = 'nlp';
  return map;
})();

export function stripAccents(s: string): string {
  return [...s].map((c) => ACCENT_MAP[c] ?? c).join('');
}

/** Clave fonética del español (seseo + h muda + b/v + ll/y …): palabras que suenan igual comparten clave. */
export function phoneticKey(word: string): string {
  let s = stripAccents(word.toLowerCase());
  s = s
    .replace(/qu(?=[ei])/g, 'k')
    .replace(/gu(?=[ei])/g, '\u0001')
    .replace(/c(?=[ei])/g, 's')
    .replace(/z/g, 's')
    .replace(/c/g, 'k')
    .replace(/q/g, 'k')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/x/g, 'ks')
    .replace(/h/g, '')
    .replace(/v/g, 'b')
    .replace(/w/g, 'u')
    .replace(/ll/g, 'y')
    .replace(/ñ/g, 'ny')
    .replace(/(?<=[aeiou])i(?=$)/g, 'y')
    .replace(/m(?=[bp])/g, 'n')
    .replace(/\u0001/g, 'g');
  return s.replace(/(.)\1+/g, '$1');
}

/** Distancia Damerau–Levenshtein ponderada (letras que suenan igual y tildes cuestan poco). */
export function weightedDistance(a: string, b: string): number {
  const x = [...a.toLowerCase()];
  const y = [...b.toLowerCase()];
  const n = x.length;
  const m = y.length;
  const subCost = (p: string, q: string): number => {
    if (p === q) return 0;
    if (ACCENT_MAP[p] === q || ACCENT_MAP[q] === p || (ACCENT_MAP[p] && ACCENT_MAP[p] === ACCENT_MAP[q])) return 0.25;
    const pa = stripAccents(p);
    const qa = stripAccents(q);
    if (pa === qa) return 0.25;
    const key = phoneticKey(pa) === phoneticKey(qa) && phoneticKey(pa) !== '';
    if (key) return 0.45;
    if (NEIGHBORS[pa]?.includes(qa)) return 0.8;
    return 1;
  };
  const insCost = (c: string) => (c === 'h' ? 0.45 : 1);
  const d: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) d[i][0] = d[i - 1][0] + insCost(x[i - 1]);
  for (let j = 1; j <= m; j++) d[0][j] = d[0][j - 1] + insCost(y[j - 1]);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const doubled = (c: string, prevc: string | undefined) => (c === prevc ? 0.6 : undefined);
      const del = d[i - 1][j] + (doubled(x[i - 1], x[i - 2]) ?? insCost(x[i - 1]));
      const ins = d[i][j - 1] + (doubled(y[j - 1], y[j - 2]) ?? insCost(y[j - 1]));
      let best = Math.min(del, ins, d[i - 1][j - 1] + subCost(x[i - 1], y[j - 1]));
      if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) best = Math.min(best, d[i - 2][j - 2] + 0.8);
      d[i][j] = best;
    }
  }
  return d[n][m];
}

/** ¿Empiezan igual (o suenan igual al inicio: b/v, s/z, c/k, h muda)? Un error en la primera letra es poco frecuente. */
function sameInitial(a: string, b: string): boolean {
  const first = (w: string) => stripAccents(w).replace(/^h+/, '')[0];
  const x = first(a);
  const y = first(b);
  if (!x || !y) return true;
  return x === y || phoneticKey(x) === phoneticKey(y);
}

function accentVariants(word: string): string[] {
  const out: string[] = [];
  const chars = [...word];
  chars.forEach((c, i) => {
    const base = ACCENT_MAP[c] ?? c;
    const options = new Set<string>([base, ...(ACCENT_OF[base] ?? [])]);
    options.delete(c);
    options.forEach((o) => out.push(chars.slice(0, i).join('') + o + chars.slice(i + 1).join('')));
  });
  return out;
}

function phoneticVariants(word: string): string[] {
  const out: string[] = [];
  for (const [from, to] of PHONETIC) {
    if (from === '') {
      for (let i = 0; i <= word.length; i++) out.push(word.slice(0, i) + to + word.slice(i));
      continue;
    }
    let idx = word.indexOf(from);
    while (idx !== -1) {
      out.push(word.slice(0, idx) + to + word.slice(idx + from.length));
      idx = word.indexOf(from, idx + 1);
    }
  }
  return out;
}

/** Todas las combinaciones de letras que suenan igual (s/c/z, b/v, g/j) en la palabra, con tope. */
function familyPermutations(word: string): string[] {
  const families = ['scz', 'bv', 'gj'];
  let results = new Set<string>([word]);
  for (const fam of families) {
    const next = new Set<string>();
    for (const w of results) {
      const positions: number[] = [];
      [...w].forEach((c, i) => {
        if (fam.includes(c)) positions.push(i);
      });
      if (positions.length === 0 || positions.length > 4) {
        next.add(w);
        continue;
      }
      const total = Math.pow(fam.length, positions.length);
      for (let k = 0; k < total; k++) {
        const chars = [...w];
        let n = k;
        for (const pos of positions) {
          chars[pos] = fam[n % fam.length];
          n = Math.floor(n / fam.length);
        }
        next.add(chars.join(''));
      }
    }
    results = next;
    if (results.size > 400) break;
  }
  results.delete(word);
  return [...results];
}

function deletesAndTransposes(word: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < word.length; i++) out.push(word.slice(0, i) + word.slice(i + 1));
  for (let i = 0; i < word.length - 1; i++) {
    out.push(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2));
  }
  return out;
}

function insertsAndReplaces(word: string): string[] {
  const out: string[] = [];
  for (let i = 0; i <= word.length; i++) {
    for (const c of LETTERS) {
      out.push(word.slice(0, i) + c + word.slice(i));
      if (i < word.length) out.push(word.slice(0, i) + c + word.slice(i + 1));
    }
  }
  return out;
}

const PLURAL_PREV = new Set(['los', 'las', 'unos', 'unas', 'mis', 'tus', 'sus', 'estos', 'estas', 'esos', 'esas', 'nuestros', 'nuestras', 'muchos', 'muchas', 'varios', 'varias', 'the', 'these', 'those']);
const SINGULAR_MASC_PREV = new Set(['el', 'un', 'este', 'ese', 'aquel', 'mi', 'tu', 'su', 'nuestro']);
const SINGULAR_FEM_PREV = new Set(['la', 'una', 'esta', 'esa', 'aquella', 'nuestra']);

function contextAdjustment(prev: string | undefined, candidate: string): number {
  if (!prev) return 0;
  const p = prev.toLowerCase();
  const c = candidate.toLowerCase();
  if (PLURAL_PREV.has(p)) return c.endsWith('s') ? -0.12 : 0.12;
  if (SINGULAR_MASC_PREV.has(p)) return c.endsWith('s') ? 0.12 : c.endsWith('o') || c.endsWith('or') ? -0.08 : 0;
  if (SINGULAR_FEM_PREV.has(p)) return c.endsWith('s') ? 0.12 : c.endsWith('a') || c.endsWith('ión') || c.endsWith('dad') ? -0.08 : 0;
  return 0;
}

const SPLIT_PREPOSITIONS = new Set(['a', 'en', 'de', 'con', 'por', 'sin', 'que', 'sobre', 'entre', 'hasta']);

export const MAX_WORD_LEN = 48;

export interface SuggestOptions {
  /** ¿La palabra (en minúsculas o Capitalizada) existe en algún diccionario? */
  isCorrect: (word: string) => boolean;
  /** ¿Es una palabra del idioma principal (español)? Las que solo existen en el otro idioma bajan de posición. */
  isPreferred?: (word: string) => boolean;
  /** Sugerencias propias de la librería de diccionario (se usan como candidatos extra). */
  librarySuggestions?: string[];
  /** Palabra anterior, para concordancia (los/las → plural, el/la → singular). */
  prev?: string;
  max?: number;
}

function matchCase(original: string, s: string): string {
  const letters = [...original].filter((c) => c.toLowerCase() !== c.toUpperCase());
  if (letters.length > 1 && letters.every((c) => c === c.toUpperCase())) return s.toUpperCase();
  if (original[0] && original[0] !== original[0].toLowerCase()) return s.charAt(0).toUpperCase() + s.slice(1);
  return s;
}

/** Devuelve hasta `max` palabras correctas ordenadas de más a menos probable. */
export function rankSuggestions(rawWord: string, opts: SuggestOptions): string[] {
  const word = rawWord.trim();
  if (!word) return [];
  // Una «palabra» de cientos de letras (URL, hash, base64) no es un error ortográfico y generar
  // candidatos sería cuadrático en memoria/tiempo: se descarta.
  if ([...word].length > MAX_WORD_LEN) return [];
  const lower = word.toLowerCase();
  const max = opts.max ?? 6;
  const validCache = new Map<string, boolean>();
  const valid = (w: string): boolean => {
    if (!w || w === lower) return false;
    let v = validCache.get(w);
    if (v === undefined) {
      v = opts.isCorrect(w) || opts.isCorrect(w.charAt(0).toUpperCase() + w.slice(1));
      validCache.set(w, v);
    }
    return v;
  };

  const libSet = new Map<string, number>();
  (opts.librarySuggestions ?? []).filter((x) => /^\p{L}+$/u.test(x)).forEach((sug, i) => {
    const l = sug.toLowerCase();
    if (!libSet.has(l)) libSet.set(l, i);
  });
  const key = phoneticKey(lower);
  const scored: Array<{ w: string; cost: number }> = [];
  const seen = new Set<string>();
  const evaluate = (batch: Iterable<string>) => {
    for (const cand of batch) {
      if (seen.has(cand)) continue;
      seen.add(cand);
      if (cand.length < 2 || !valid(cand)) continue;
      let cost = weightedDistance(lower, cand);
      const ck = phoneticKey(cand);
      if (ck === key) cost = Math.min(cost, 0.4 + (stripAccents(cand) === stripAccents(lower) ? 0 : 0.1));
      else cost = Math.min(cost, 0.45 + weightedDistance(key, ck) * 0.95);
      if (!sameInitial(lower, cand)) cost += 0.35;
      if (opts.isPreferred && !opts.isPreferred(cand) && !opts.isPreferred(cand.charAt(0).toUpperCase() + cand.slice(1))) cost += 0.4;
      if (libSet.has(cand)) cost -= 0.01 * Math.max(0, 3 - (libSet.get(cand) as number)) + 0.01;
      cost += Math.abs(cand.length - lower.length) * 0.02 + contextAdjustment(opts.prev, cand);
      scored.push({ w: cand, cost });
    }
  };

  // Etapa 1 (rápida): ediciones baratas, una letra de más/menos y familias fonéticas con tilde.
  const stage1 = new Set<string>([
    ...phoneticVariants(lower),
    ...accentVariants(lower),
    ...deletesAndTransposes(lower),
    ...insertsAndReplaces(lower),
    ...libSet.keys(),
  ]);
  for (const c of [lower, ...familyPermutations(lower)]) {
    if (c !== lower) stage1.add(c);
    accentVariants(c).forEach((v) => stage1.add(v));
    const noH = c.replace(/h/g, '');
    stage1.add(noH);
    accentVariants(noH).forEach((v) => stage1.add(v));
  }
  evaluate(stage1);

  // Etapa 2 (solo si no hay ninguna opción clara): fonética y tildes combinadas con otra edición.
  if (!scored.some((x) => x.cost <= 0.5)) {
    const phon1 = [...phoneticVariants(lower), ...accentVariants(lower)];
    const stage2 = new Set<string>();
    for (const c of phon1) {
      phoneticVariants(c).forEach((v) => stage2.add(v));
      accentVariants(c).forEach((v) => stage2.add(v));
      deletesAndTransposes(c).forEach((v) => stage2.add(v));
    }
    for (const c of phon1.slice(0, 16)) insertsAndReplaces(c).forEach((v) => stage2.add(v));
    evaluate(stage2);
  }

  // Palabras pegadas que deberían ir separadas: «aveces» → «a veces», «enserio» → «en serio».
  const bestSingle = scored.reduce((m, x) => Math.min(m, x.cost), Infinity);
  if (lower.length >= 4) {
    for (let i = 1; i < lower.length; i++) {
      const left = lower.slice(0, i);
      const right = lower.slice(i);
      const fn = SPLIT_PREPOSITIONS.has(left);
      if (fn ? right.length < 4 : left.length < 4 || right.length < 4) continue;
      if (!opts.isCorrect(left)) continue;
      let bestRight: { r: string; c: number } | null = valid(right) ? { r: right, c: 0 } : null;
      if (!bestRight) {
        for (const v of new Set([
          ...phoneticVariants(right),
          ...accentVariants(right),
          ...familyPermutations(right),
          ...familyPermutations(right).flatMap(accentVariants),
        ])) {
          if (!valid(v)) continue;
          const c = weightedDistance(right, v);
          if (c <= 1 && (fn || false) && (!bestRight || c < bestRight.c)) bestRight = { r: v, c };
        }
      }
      if (!bestRight) continue;
      let cost = (fn ? 0.3 : 0.9) + bestRight.c * 0.6;
      if (!fn && bestSingle <= 0.5) cost = Math.max(cost, bestSingle + 0.6);
      scored.push({ w: left + ' ' + bestRight.r, cost });
    }
  }
  scored.sort((a, b) => a.cost - b.cost || a.w.length - b.w.length || a.w.localeCompare(b.w, 'es'));
  if (!scored.length) return [];
  const limit = scored[0].cost + 1.4;
  const out: string[] = [];
  const shownSet = new Set<string>();
  for (const s of scored) {
    if (s.cost > limit || out.length >= max) break;
    const shown = matchCase(word, s.w);
    if (!shownSet.has(shown) && shown !== word) {
      shownSet.add(shown);
      out.push(shown);
    }
  }
  return out;
}
