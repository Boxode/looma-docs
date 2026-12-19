import { describe, it, expect } from 'vitest';
import { lookupWordCorrection } from '@/services/spellcheck/dictionary';

const none = new Set<string>();
describe('lookupWordCorrection', () => {
  it.each([
    ['informacion', 'información'], ['Informacion', 'Información'], ['INFORMACION', 'INFORMACIÓN'],
    ['solucion', 'solución'], ['decision', 'decisión'],
  ])('%s → %s', (inp, out) => {
    expect(lookupWordCorrection(inp, none)?.suggestion).toBe(out);
  });
  it('respeta palabras ignoradas y longitudes mínimas', () => {
    expect(lookupWordCorrection('informacion', new Set(['informacion']))).toBeNull();
    expect(lookupWordCorrection('ab', none)).toBeNull();
    expect(lookupWordCorrection('', none)).toBeNull();
  });
  it('no corrige palabras ya correctas', () => {
    for (const w of ['información', 'casa', 'documento', 'hello', 'Looma']) expect(lookupWordCorrection(w, none)).toBeNull();
  });
  it('entradas hostiles no lanzan', () => {
    for (const w of ['x'.repeat(100000), '\u0000\u0000\u0000', '__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(() => lookupWordCorrection(w, none)).not.toThrow();
    }
  });
});
