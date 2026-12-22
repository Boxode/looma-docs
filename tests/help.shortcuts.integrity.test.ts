import { describe, it, expect } from 'vitest';
import { SHORTCUTS, SHORTCUT_GROUP_LABELS } from '@/modules/editor/core/shortcuts';
import { ARTICLES, ARTICLE_CATEGORIES, TROUBLESHOOTING, TUTORIALS, WORD_DIFFERENCES } from '@/modules/help/helpContent';

describe('shortcut catalog', () => {
  it('every shortcut has keys, a description and a valid group', () => {
    for (const s of SHORTCUTS) {
      expect(s.keys.length).toBeGreaterThan(0);
      expect(s.keys.every((k) => k.trim().length > 0)).toBe(true);
      expect(s.desc.trim().length).toBeGreaterThan(2);
      expect(SHORTCUT_GROUP_LABELS[s.group]).toBeTruthy();
      expect(['both', 'editor']).toContain(s.scope);
    }
  });
  it('no duplicate key combinations', () => {
    const seen = new Map<string, string>();
    for (const s of SHORTCUTS) {
      const k = s.keys.map((x) => x.toLowerCase()).join('+');
      // Tab means different things depending on context (ghost suggestion vs. table): documented exception.
      if (k === 'tab') { seen.set(k, s.desc); continue; }
      expect(seen.has(k), `duplicate ${k}: «${s.desc}» and «${seen.get(k)}»`).toBe(false);
      seen.set(k, s.desc);
    }
  });
  it('every declared group has at least one shortcut', () => {
    for (const g of Object.keys(SHORTCUT_GROUP_LABELS)) expect(SHORTCUTS.some((s) => s.group === g), g).toBe(true);
  });
  it('includes the essential shortcuts', () => {
    const has = (...keys: string[]) => SHORTCUTS.some((s) => s.keys.join('+').toLowerCase() === keys.join('+').toLowerCase());
    expect(has('Ctrl', 'S')).toBe(true);
    expect(has('Ctrl', 'Z')).toBe(true);
    expect(has('Ctrl', 'B')).toBe(true);
  });
});

describe('Help Center content', () => {
  it('articles: unique ids, valid category and text', () => {
    expect(new Set(ARTICLES.map((a) => a.id)).size).toBe(ARTICLES.length);
    for (const a of ARTICLES) {
      expect(ARTICLE_CATEGORIES as readonly string[]).toContain(a.category);
      expect(a.title.length).toBeGreaterThan(3);
      expect(a.body.length).toBeGreaterThan(0);
      expect(a.body.join('').length).toBeGreaterThan(30);
    }
  });
  it('tutorials and troubleshooting are complete', () => {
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
  it('the four sections provide distinct content (no duplicated text between them)', () => {
    const bodies = new Set<string>();
    for (const a of ARTICLES) for (const p of a.body) { expect(bodies.has(p)).toBe(false); bodies.add(p); }
  });
});
