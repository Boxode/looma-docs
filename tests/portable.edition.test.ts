import { describe, it, expect, vi, afterEach } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const AI_WORDS = /\b(IA|MCP|API Key|asistente de IA|AI assistant|ghost|Copilot|Ctrl \+ Shift \+ I)\b|Sugerencias en gris|Modelos IA/i;

async function load(edition: 'portable' | 'full') {
  vi.stubEnv('VITE_LOOMA_EDITION', edition);
  vi.resetModules();
  const [ed, help, tpl, sc] = await Promise.all([
    import('@/shared/config/edition'),
    import('@/modules/help/helpContent'),
    import('@/modules/templates/services/documentTemplates'),
    import('@/modules/editor/core/shortcuts'),
  ]);
  return { ed, help, tpl, sc };
}

describe('portable edition (no AI / MCP / API keys)', () => {
  it('the edition is decided by VITE_LOOMA_EDITION', async () => {
    const p = await load('portable');
    expect(p.ed.IS_PORTABLE).toBe(true);
    expect(p.ed.AI_ENABLED).toBe(false);
    const f = await load('full');
    expect(f.ed.AI_ENABLED).toBe(true);
  });

  it('help offers nothing about AI or MCP', async () => {
    const { help } = await load('portable');
    expect(help.ARTICLES.length).toBeGreaterThan(5);
    for (const a of help.ARTICLES) {
      expect(a.category).not.toBe('IA y MCP');
      expect(a.action?.run.kind).not.toBe('ai-panel');
    }
    for (const t of [...help.TROUBLESHOOTING, ...help.TUTORIALS]) expect(t.action?.run.kind).not.toBe('ai-panel');
    expect(help.TUTORIALS.length).toBeGreaterThan(0);
  });

  it('the full edition keeps all the AI help', async () => {
    const { help } = await load('full');
    expect(help.ARTICLES.some((a) => a.category === 'IA y MCP')).toBe(true);
    expect(help.TUTORIALS.some((t) => t.action?.run.kind === 'ai-panel')).toBe(true);
  });

  it('the portable welcome tour does not mention AI and stays valid', async () => {
    const { tpl } = await load('portable');
    for (const lang of ['es', 'en'] as const) {
      const t = tpl.buildDocumentTemplate('tour', lang, 'x');
      const text = JSON.stringify(t);
      expect(t.startInteractiveTour).toBe(true);
      expect(t.elements.length).toBeGreaterThan(8);
      expect(text).not.toMatch(AI_WORDS);
      expect(text).not.toMatch(/Ctrl \+ Shift \+ I|Alt \+ (Space|Espacio)/);
      expect(text).toContain('Ctrl + K');
    }
  });

  it('the full tour does include AI', async () => {
    const { tpl } = await load('full');
    expect(JSON.stringify(tpl.buildDocumentTemplate('tour', 'es', 'x'))).toMatch(/asistente de IA/);
  });

  it('the shortcut catalog still has the ai group (hidden in the UI, not in the data)', async () => {
    const { sc } = await load('portable');
    expect(sc.SHORTCUTS.some((s) => s.group === 'ai')).toBe(true);
  });
});

describe('portable: AI code is not compiled in Rust', () => {
  it('lib.rs registers AI commands only with the "ai" feature', async () => {
    const fs = await import('node:fs');
    const lib = fs.readFileSync('src-tauri/src/lib.rs', 'utf8');
    expect(lib).toContain('#[cfg(not(feature = "ai"))]');
    const portablePart = lib.split('#[cfg(not(feature = "ai"))]')[1];
    expect(portablePart).not.toMatch(/\bai::|ai_|mcp_|local_ai_|looma_gateway|spelling::online|spelling::synonyms/);
    const spelling = fs.readFileSync('src-tauri/src/spelling/mod.rs', 'utf8');
    expect(spelling).toMatch(/#\[cfg\(feature = "ai"\)\]\s*\npub mod online;/);
    expect(lib).toMatch(/#\[cfg\(feature = "ai"\)\]\s*\npub mod ai;/);
    const suite = fs.readFileSync('src-tauri/src/suite/mod.rs', 'utf8');
    expect(suite).toMatch(/#\[cfg\(feature = "ai"\)\]\s*\npub mod looma_gateway;/);
    const cargo = fs.readFileSync('src-tauri/Cargo.toml', 'utf8');
    expect(cargo).toMatch(/ureq = \{[^}]*optional = true/);
  });
});
