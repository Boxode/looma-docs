import { describe, it, expect } from 'vitest';
import { lookupWordCorrection } from '@/modules/spelling/services/dictionary';

const none = new Set<string>();
describe('lookupWordCorrection', () => {
  it.each([
    ['informacion', 'información'], ['Informacion', 'Información'], ['INFORMACION', 'INFORMACIÓN'],
    ['solucion', 'solución'], ['decision', 'decisión'],
  ])('%s → %s', (inp, out) => {
    expect(lookupWordCorrection(inp, none)?.suggestion).toBe(out);
  });
  it('respects ignored words and minimum lengths', () => {
    expect(lookupWordCorrection('informacion', new Set(['informacion']))).toBeNull();
    expect(lookupWordCorrection('ab', none)).toBeNull();
    expect(lookupWordCorrection('', none)).toBeNull();
  });
  it('does not correct words that are already correct', () => {
    for (const w of ['información', 'casa', 'documento', 'hello', 'Looma']) expect(lookupWordCorrection(w, none)).toBeNull();
  });
  it('hostile inputs do not throw', () => {
    for (const w of ['x'.repeat(100000), '\u0000\u0000\u0000', '__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(() => lookupWordCorrection(w, none)).not.toThrow();
    }
  });
});
