// @vitest-environment node
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
function walk(dir: string, exts: string[], out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, exts, out);
    else if (exts.some((x) => e.name.endsWith(x))) out.push(full);
  }
  return out;
}
const srcFiles = walk(path.join(root, 'src'), ['.ts', '.tsx']);

describe('configuración de Tauri', () => {
  const conf = JSON.parse(read('src-tauri/tauri.conf.json'));
  const csp: string = conf.app.security.csp;
  it('define una CSP restrictiva (no null)', () => {
    expect(typeof csp).toBe('string');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
  });
  it("la CSP no permite scripts inline ni eval", () => {
    const script = csp.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(script).not.toMatch(/\*|https?:/);
  });
  it('capacidades mínimas: sin shell, fs ni http de plugins', () => {
    const cap = JSON.parse(read('src-tauri/capabilities/default.json'));
    const perms = JSON.stringify(cap.permissions);
    expect(perms).not.toMatch(/shell:|fs:|http:|process:|opener:/);
    expect(cap.windows).toEqual(['main']);
  });
  it('el instalador no lleva comodines peligrosos', () => {
    expect(JSON.stringify(conf)).not.toMatch(/"dangerousDisableAssetCspModification"\s*:\s*true|"dangerousRemoteDomainIpcAccess"/);
  });
});

describe('código fuente del frontend', () => {
  it('no usa eval, new Function ni document.write fuera del iframe de impresión', () => {
    for (const f of srcFiles) {
      const code = fs.readFileSync(f, 'utf8');
      const rel = path.relative(root, f);
      expect(code, `${rel} usa eval`).not.toMatch(/\beval\s*\(/);
      expect(code, `${rel} usa new Function`).not.toMatch(/new Function\s*\(/);
      if (!rel.endsWith('pdfExporter.ts')) expect(code, `${rel} usa document.write`).not.toMatch(/document\.write\s*\(/);
    }
  });
  it('dangerouslySetInnerHTML no se usa', () => {
    for (const f of srcFiles) expect(fs.readFileSync(f, 'utf8'), f).not.toContain('dangerouslySetInnerHTML');
  });
  it('document.write solo recibe HTML saneado', () => {
    const code = read('src/services/io/pdfExporter.ts');
    expect(code).toContain('sanitizeHtml(markup.bodyHtml)');
    expect(code).not.toMatch(/\$\{markup\.(bodyHtml|stylesHtml)\}/);
  });
  it('no hay claves API ni tokens incrustados', () => {
    const patterns = [/sk-[A-Za-z0-9]{20,}/, /sk-ant-[A-Za-z0-9_-]{20,}/, /AIza[0-9A-Za-z_-]{35}/, /ghp_[A-Za-z0-9]{30,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /xox[baprs]-[A-Za-z0-9-]{10,}/, /sb_secret_[A-Za-z0-9_-]{10,}/];
    const files = [...srcFiles, ...walk(path.join(root, 'src-tauri/src'), ['.rs']), path.join(root, 'src-tauri/tauri.conf.json'), ...walk(path.join(root, '.github'), ['.yml'])];
    for (const f of files) {
      const code = fs.readFileSync(f, 'utf8');
      for (const p of patterns) expect(code, `${path.relative(root, f)} contiene un secreto (${p})`).not.toMatch(p);
    }
  });
  it('las fuentes se sirven localmente (sin CDN de terceros en index.html)', () => {
    const html = read('index.html');
    expect(html).not.toMatch(/fonts\.googleapis|fonts\.gstatic|cdn\.|unpkg|jsdelivr/);
  });
  it('las URLs externas abiertas son https', () => {
    for (const f of srcFiles) {
      const code = fs.readFileSync(f, 'utf8');
      for (const m of code.matchAll(/window\.open\(\s*['"`](http:\/\/[^'"`]+)/g)) throw new Error(`${f}: window.open http inseguro ${m[1]}`);
    }
  });
});

describe('workflows de GitHub Actions', () => {
  const release = read('.github/workflows/release.yml');
  it('la compilación solo corre si pasan los tests', () => {
    expect(release).toMatch(/^\s{2}tests:/m);
    expect(release).toMatch(/needs:\s*\[?[^\n]*tests/);
  });
  it('permisos mínimos y acciones fijadas por versión mayor', () => {
    expect(release).toMatch(/permissions:\s*\n\s+contents:\s*write/);
    for (const m of release.matchAll(/uses:\s*([^\s@]+)@(\S+)/g)) expect(m[2], m[1]).toMatch(/^(v\d+|stable|[0-9a-f]{40})$/);
  });
  it('existe CI para pull requests', () => {
    expect(fs.existsSync(path.join(root, '.github/workflows/ci.yml'))).toBe(true);
  });
});

describe('cuenta de Looma', () => {
  it('el cliente solo usa claves públicas, inyectadas al compilar (no incrustadas)', () => {
    const cfg = read('src/config/account.ts');
    expect(cfg).toContain('import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY');
    expect(cfg).not.toMatch(/sb_publishable_[A-Za-z0-9]/);
    expect(read('.gitignore')).toMatch(/\.env\.local/);
    expect(fs.existsSync(path.join(root, '.env.example'))).toBe(true);
    for (const line of read('.env.example').split(/\r?\n/).filter((l) => l && !l.startsWith('#'))) expect(line.split('=')[1] ?? '').toBe('');
  });
  it('la sesión no se guarda en claves de localStorage ajenas y usa PKCE', () => {
    const svc = read('src/services/account/accountService.ts');
    expect(svc).toContain("flowType: 'pkce'");
    expect(svc).toContain("storageKey: 'looma_account_session'");
    expect(svc).toContain("http://127.0.0.1:");
    expect(svc).not.toMatch(/service_role/);
  });
});

describe('privacidad de las plantillas', () => {
  it('ninguna plantilla incrusta nombre de autor personal en el código', () => {
    for (const f of ['src/services/templates/catalog.ts', 'src/services/templates/documentTemplates.ts']) {
      expect(read(f)).not.toMatch(/Fabi[aá]n|ctofa|contactofabian/i);
    }
  });
});
