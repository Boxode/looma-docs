import { describe, it, expect } from 'vitest';
import { TEMPLATE_CATALOG, TEMPLATE_ALIASES, findTemplateMeta, buildCatalogTemplate } from '@/services/templates/catalog';
import { buildDocumentTemplate } from '@/services/templates/documentTemplates';

const AUTHOR = 'Fabián Martínez Test';

describe('catálogo de plantillas', () => {
  it('ids únicos y metadatos completos en ES y EN', () => {
    const ids = TEMPLATE_CATALOG.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of TEMPLATE_CATALOG) {
      expect(t.title.es.length).toBeGreaterThan(2);
      expect(t.title.en.length).toBeGreaterThan(2);
      expect(t.description.es.length).toBeGreaterThan(10);
      expect(t.description.en.length).toBeGreaterThan(10);
      expect(t.accent).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(t.keywords.length).toBeGreaterThan(3);
      if (t.margins) expect(t.margins.every((m) => m >= 0 && m <= 300)).toBe(true);
    }
  });
  it('los alias apuntan a plantillas existentes', () => {
    for (const real of Object.values(TEMPLATE_ALIASES)) expect(findTemplateMeta(real)).toBeDefined();
  });
  it.each(TEMPLATE_CATALOG.flatMap((t) => [[t.id, 'es'], [t.id, 'en']] as const))('«%s» (%s) se construye con contenido válido', (id, lang) => {
    const b = buildCatalogTemplate(id, lang, AUTHOR);
    expect(b).not.toBeNull();
    expect(b!.title.length).toBeGreaterThan(2);
    expect(b!.elements.length).toBeGreaterThan(5);
    const dump = JSON.stringify(b);
    // Nunca debe insertarse el nombre de la cuenta.
    expect(dump).not.toContain('Fabián');
    expect(dump).not.toContain('Martínez Test');
    // Sin restos de plantilla sin resolver ni valores inválidos.
    expect(dump).not.toMatch(/undefined|NaN|\[object Object\]/);
  });
  it('id inexistente devuelve null', () => {
    expect(buildCatalogTemplate('no-existe', 'es', AUTHOR)).toBeNull();
  });
});

describe('plantillas básicas', () => {
  it.each(['blank', 'tour'])('%s (es/en)', (id) => {
    for (const lang of ['es', 'en'] as const) {
      const t = buildDocumentTemplate(id, lang, AUTHOR);
      expect(t.elements.length).toBeGreaterThan(0);
      expect(JSON.stringify(t)).not.toContain('Fabián');
    }
  });
  it('el tour inicia el recorrido interactivo', () => {
    expect(buildDocumentTemplate('tour', 'es', AUTHOR).startInteractiveTour).toBe(true);
  });
});
