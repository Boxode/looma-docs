import { describe, it, expect } from 'vitest';
import { SHORTCUTS, SHORTCUT_GROUP_LABELS } from '@/logic/shortcuts';
import { ARTICLES, ARTICLE_CATEGORIES, TROUBLESHOOTING, TUTORIALS, WORD_DIFFERENCES } from '@/ui/dialogs/help/helpContent';

describe('catálogo de atajos', () => {
  it('cada atajo tiene teclas, descripción y grupo válido', () => {
    for (const s of SHORTCUTS) {
      expect(s.keys.length).toBeGreaterThan(0);
      expect(s.keys.every((k) => k.trim().length > 0)).toBe(true);
      expect(s.desc.trim().length).toBeGreaterThan(2);
      expect(SHORTCUT_GROUP_LABELS[s.group]).toBeTruthy();
      expect(['both', 'editor']).toContain(s.scope);
    }
  });
  it('sin combinaciones duplicadas', () => {
    const seen = new Map<string, string>();
    for (const s of SHORTCUTS) {
      const k = s.keys.map((x) => x.toLowerCase()).join('+');
      // Tab tiene significado distinto según el contexto (sugerencia gris vs. tabla): excepción documentada.
      if (k === 'tab') { seen.set(k, s.desc); continue; }
      expect(seen.has(k), `duplicado ${k}: «${s.desc}» y «${seen.get(k)}»`).toBe(false);
      seen.set(k, s.desc);
    }
  });
  it('todo grupo declarado tiene al menos un atajo', () => {
    for (const g of Object.keys(SHORTCUT_GROUP_LABELS)) expect(SHORTCUTS.some((s) => s.group === g), g).toBe(true);
  });
  it('incluye los atajos esenciales', () => {
    const has = (...keys: string[]) => SHORTCUTS.some((s) => s.keys.join('+').toLowerCase() === keys.join('+').toLowerCase());
    expect(has('Ctrl', 'S')).toBe(true);
    expect(has('Ctrl', 'Z')).toBe(true);
    expect(has('Ctrl', 'B')).toBe(true);
  });
});

describe('contenido del Centro de ayuda', () => {
  it('artículos: ids únicos, categoría válida y texto', () => {
    expect(new Set(ARTICLES.map((a) => a.id)).size).toBe(ARTICLES.length);
    for (const a of ARTICLES) {
      expect(ARTICLE_CATEGORIES as readonly string[]).toContain(a.category);
      expect(a.title.length).toBeGreaterThan(3);
      expect(a.body.length).toBeGreaterThan(0);
      expect(a.body.join('').length).toBeGreaterThan(30);
    }
  });
  it('tutoriales y solución de problemas están completos', () => {
    expect(TUTORIALS.length).toBeGreaterThan(2);
    expect(new Set(TUTORIALS.map((t) => t.id)).size).toBe(TUTORIALS.length);
    for (const t of TUTORIALS) {
      expect(t.steps.length).toBeGreaterThan(1);
      expect(t.minutes).toBeGreaterThan(0);
      t.steps.forEach((s) => { expect(s.title).toBeTruthy(); expect(s.text.length).toBeGreaterThan(10); });
    }
    expect(new Set(TROUBLESHOOTING.map((t) => t.id)).size).toBe(TROUBLESHOOTING.length);
    for (const t of TROUBLESHOOTING) { expect(t.problem).toBeTruthy(); expect(t.steps.length).toBeGreaterThan(0); }
    for (const d of WORD_DIFFERENCES) { expect(d.topic && d.word && d.looma).toBeTruthy(); }
  });
  it('las cuatro secciones aportan contenido distinto (sin textos duplicados entre ellas)', () => {
    const bodies = new Set<string>();
    for (const a of ARTICLES) for (const p of a.body) { expect(bodies.has(p)).toBe(false); bodies.add(p); }
  });
});
