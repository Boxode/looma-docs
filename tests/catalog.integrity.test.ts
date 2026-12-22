import { describe, it, expect } from 'vitest';
import { TEMPLATE_CATALOG, TEMPLATE_ALIASES, findTemplateMeta, buildCatalogTemplate } from '@/modules/templates/services/catalog';
import { buildDocumentTemplate } from '@/modules/templates/services/documentTemplates';

const AUTHOR = 'Fabián Martínez Test';

describe('template catalog', () => {
  it('unique ids and complete metadata in ES and EN', () => {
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
  it('aliases point to existing templates', () => {
    for (const real of Object.values(TEMPLATE_ALIASES)) expect(findTemplateMeta(real)).toBeDefined();
  });
  it.each(TEMPLATE_CATALOG.flatMap((t) => [[t.id, 'es'], [t.id, 'en']] as const))('«%s» (%s) builds with valid content', (id, lang) => {
    const b = buildCatalogTemplate(id, lang, AUTHOR);
    expect(b).not.toBeNull();
    expect(b!.title.length).toBeGreaterThan(2);
    expect(b!.elements.length).toBeGreaterThan(5);
    const dump = JSON.stringify(b);
    // The account name must never be inserted.
    expect(dump).not.toContain('Fabián');
    expect(dump).not.toContain('Martínez Test');
    // No unresolved template leftovers or invalid values.
    expect(dump).not.toMatch(/undefined|NaN|\[object Object\]/);
  });
  it('a non-existent id returns null', () => {
    expect(buildCatalogTemplate('no-existe', 'es', AUTHOR)).toBeNull();
  });
});

describe('basic templates', () => {
  it.each(['blank', 'tour'])('%s (es/en)', (id) => {
    for (const lang of ['es', 'en'] as const) {
      const t = buildDocumentTemplate(id, lang, AUTHOR);
      expect(t.elements.length).toBeGreaterThan(0);
      expect(JSON.stringify(t)).not.toContain('Fabián');
    }
  });
  it('the tour starts the interactive walkthrough', () => {
    expect(buildDocumentTemplate('tour', 'es', AUTHOR).startInteractiveTour).toBe(true);
  });
});
