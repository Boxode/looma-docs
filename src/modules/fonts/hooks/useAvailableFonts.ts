import { useEffect, useMemo, useState } from 'react';
import { nativeCompute } from '@/shared/native/nativeCompute';
import { FONT_FAMILIES, FontOption } from '../fontCatalog';

let cachedSystemFonts: string[] | null = null;
let inflightPromise: Promise<string[]> | null = null;

async function loadSystemFontsOnce(): Promise<string[]> {
  if (cachedSystemFonts !== null) return cachedSystemFonts;
  if (!inflightPromise) {
    inflightPromise = nativeCompute.listSystemFonts().then((fonts) => {
      cachedSystemFonts = fonts;
      return fonts;
    });
  }
  return inflightPromise;
}

/**
 * Fusiona el catálogo curado de Looma Docs (53 fuentes) con todas las fuentes
 * instaladas en la computadora del usuario (detectadas nativamente en Rust).
 */
export function useAvailableFonts() {
  const [systemFonts, setSystemFonts] = useState<string[]>(cachedSystemFonts ?? []);

  useEffect(() => {
    let active = true;
    loadSystemFontsOnce().then((fonts) => {
      if (active) setSystemFonts(fonts);
    });
    return () => {
      active = false;
    };
  }, []);

  const allFonts = useMemo<FontOption[]>(() => {
    const existingFamilies = new Set(
      FONT_FAMILIES.map((f) => f.family.trim().toLowerCase())
    );
    const extras: FontOption[] = [];
    for (const family of systemFonts) {
      const key = family.trim().toLowerCase();
      if (!key || existingFamilies.has(key)) continue;
      existingFamilies.add(key);
      extras.push({
        label: family,
        family,
        category: 'Instaladas en tu equipo',
        source: 'system',
      });
    }
    return [...FONT_FAMILIES, ...extras];
  }, [systemFonts]);

  return {
    allFonts,
    systemFontCount: systemFonts.length,
  };
}
