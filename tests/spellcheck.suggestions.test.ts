// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import nspell from 'nspell';
import fs from 'node:fs';
import path from 'node:path';
import { rankSuggestions, stripAccents, phoneticKey, weightedDistance } from '@/modules/spelling/services/suggestionEngine';

const dir = path.resolve(import.meta.dirname, '../public/dict');
let es: ReturnType<typeof nspell>;
let en: ReturnType<typeof nspell>;
beforeAll(() => {
  es = nspell(fs.readFileSync(path.join(dir, 'es.aff')), fs.readFileSync(path.join(dir, 'es.dic')));
  en = nspell(fs.readFileSync(path.join(dir, 'en.aff')), fs.readFileSync(path.join(dir, 'en.dic')));
  for (const w of fs.readFileSync(path.join(dir, 'extra-words.txt'), 'utf8').split(/\r?\n/)) if (w.trim() && !w.startsWith('#')) es.add(w.trim());
});

const isCorrect = (w: string) => es.correct(w) || en.correct(w);
const isPreferred = (w: string) => es.correct(w);
const suggest = (w: string, prev?: string) =>
  rankSuggestions(w, { isCorrect, isPreferred, librarySuggestions: es.suggest(w).slice(0, 8), prev });

describe('engine utilities', () => {
  it('stripAccents', () => {
    expect(stripAccents('canción')).toBe('cancion');
    expect(stripAccents('pingüino')).toBe('pinguino');
  });
  it('phoneticKey equates Spanish sounds', () => {
    expect(phoneticKey('sociales')).toBe(phoneticKey('socialez'));
    expect(phoneticKey('vaca')).toBe(phoneticKey('baca'));
  });
  it('weightedDistance: what sounds the same costs less', () => {
    expect(weightedDistance('socialez', 'sociales')).toBeLessThan(weightedDistance('socialez', 'sociaces'));
    expect(weightedDistance('abc', 'abc')).toBe(0);
  });
});

describe('suggestion quality (Word level)', () => {
  const cases: Array<[string, string]> = [
    ['alcansó', 'alcanzó'],
    ['socialez', 'sociales'],
    ['desicion', 'decisión'],
    ['prueva', 'prueba'],
    ['haver', 'haber'],
    ['hazer', 'hacer'],
    ['exelente', 'excelente'],
    ['aveces', 'a veces'],
    ['ahi', 'ahí'],
    ['telefono', 'teléfono'],
    ['informacion', 'información'],
    ['organisacion', 'organización'],
    ['beneficio', 'beneficio'],
  ];
  it.each(cases)('«%s» suggests «%s» among the first results', (typo, expected) => {
    if (typo === expected) return;
    const s = suggest(typo);
    expect(s.length).toBeGreaterThan(0);
    expect(s.slice(0, 3).map((x) => x.toLowerCase())).toContain(expected);
  });
  it('never suggests the same word or non-alphabetic junk', () => {
    for (const w of ['hola', 'mundo', 'xyzzyq', 'qwerty', 'a', 'ñandú']) {
      const s = suggest(w);
      expect(s).not.toContain(w);
      s.forEach((x) => expect(x).toMatch(/^[\p{L} ]+$/u));
      expect(s.length).toBeLessThanOrEqual(6);
    }
  });
  it('respects capitalization', () => {
    expect(suggest('Socialez')[0]).toMatch(/^S/);
    expect(suggest('SOCIALEZ')[0]).toBe(suggest('SOCIALEZ')[0].toUpperCase());
  });
  it('empty word or word with spaces => []', () => {
    expect(rankSuggestions('', { isCorrect })).toEqual([]);
    expect(rankSuggestions('   ', { isCorrect })).toEqual([]);
  });
});

describe('performance and robustness', () => {
  it('each suggestion takes little time', () => {
    const words = ['alcansó', 'socialez', 'desicion', 'prueva', 'exelente', 'organisacion', 'telefono', 'zzzzzzzz'];
    const t = performance.now();
    for (const w of words) suggest(w);
    const per = (performance.now() - t) / words.length;
    console.log(`media por sugerencia: ${per.toFixed(1)} ms`);
    expect(per).toBeLessThan(1500);
  });
  it('extreme inputs do not blow up', () => {
    const weird = ['a'.repeat(200), '😀😀😀', '<script>', '\u0000', '١٢٣', 'ñ'.repeat(50), '-'.repeat(30), 'x'.repeat(5000)];
    for (const w of weird) {
      const t = performance.now();
      expect(() => rankSuggestions(w, { isCorrect, max: 5 })).not.toThrow();
      expect(performance.now() - t).toBeLessThan(5000);
    }
  });
});
