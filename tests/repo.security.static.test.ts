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

describe('Tauri configuration', () => {
  const conf = JSON.parse(read('src-tauri/tauri.conf.json'));
  const csp: string = conf.app.security.csp;
  it('defines a restrictive CSP (not null)', () => {
    expect(typeof csp).toBe('string');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
  });
  it("the CSP allows neither inline scripts nor eval", () => {
    const script = csp.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(script).not.toMatch(/\*|https?:/);
  });
  it('minimal capabilities: no shell, fs or http plugins', () => {
    const cap = JSON.parse(read('src-tauri/capabilities/default.json'));
    const perms = JSON.stringify(cap.permissions);
    expect(perms).not.toMatch(/shell:|fs:|http:|process:|opener:/);
    expect(cap.windows).toEqual(['main']);
  });
  it('the installer has no dangerous wildcards', () => {
    expect(JSON.stringify(conf)).not.toMatch(/"dangerousDisableAssetCspModification"\s*:\s*true|"dangerousRemoteDomainIpcAccess"/);
  });
});

describe('frontend source code', () => {
  it('does not use eval, new Function or document.write outside the print iframe', () => {
    for (const f of srcFiles) {
      const code = fs.readFileSync(f, 'utf8');
      const rel = path.relative(root, f);
      expect(code, `${rel} usa eval`).not.toMatch(/\beval\s*\(/);
      expect(code, `${rel} usa new Function`).not.toMatch(/new Function\s*\(/);
      if (!rel.endsWith('pdfExporter.ts')) expect(code, `${rel} usa document.write`).not.toMatch(/document\.write\s*\(/);
    }
  });
  it('dangerouslySetInnerHTML is not used', () => {
    for (const f of srcFiles) expect(fs.readFileSync(f, 'utf8'), f).not.toContain('dangerouslySetInnerHTML');
  });
  it('document.write only receives sanitized HTML', () => {
    const code = read('src/modules/printing/services/pdfExporter.ts');
    expect(code).toContain('sanitizeHtml(markup.bodyHtml)');
    expect(code).not.toMatch(/\$\{markup\.(bodyHtml|stylesHtml)\}/);
  });
  it('there are no embedded API keys or tokens', () => {
    const patterns = [/sk-[A-Za-z0-9]{20,}/, /sk-ant-[A-Za-z0-9_-]{20,}/, /AIza[0-9A-Za-z_-]{35}/, /ghp_[A-Za-z0-9]{30,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /xox[baprs]-[A-Za-z0-9-]{10,}/, /sb_secret_[A-Za-z0-9_-]{10,}/];
    const files = [...srcFiles, ...walk(path.join(root, 'src-tauri/src'), ['.rs']), path.join(root, 'src-tauri/tauri.conf.json'), ...walk(path.join(root, '.github'), ['.yml'])];
    for (const f of files) {
      const code = fs.readFileSync(f, 'utf8');
      for (const p of patterns) expect(code, `${path.relative(root, f)} contiene un secreto (${p})`).not.toMatch(p);
    }
  });
  it('fonts are served locally (no third-party CDN in index.html)', () => {
    const html = read('index.html');
    expect(html).not.toMatch(/fonts\.googleapis|fonts\.gstatic|cdn\.|unpkg|jsdelivr/);
  });
  it('external URLs that get opened use https', () => {
    for (const f of srcFiles) {
      const code = fs.readFileSync(f, 'utf8');
      for (const m of code.matchAll(/window\.open\(\s*['"`](http:\/\/[^'"`]+)/g)) throw new Error(`${f}: window.open http inseguro ${m[1]}`);
    }
  });
});

describe('GitHub Actions workflows', () => {
  const release = read('.github/workflows/release.yml');
  it('the build only runs if the tests pass', () => {
    expect(release).toMatch(/^\s{2}tests:/m);
    expect(release).toMatch(/needs:\s*\[?[^\n]*tests/);
  });
  it('minimal permissions and actions pinned by major version', () => {
    expect(release).toMatch(/permissions:\s*\n\s+contents:\s*write/);
    for (const m of release.matchAll(/uses:\s*([^\s@]+)@(\S+)/g)) expect(m[2], m[1]).toMatch(/^(v\d+|stable|[0-9a-f]{40})$/);
  });
  it('a CI exists for pull requests', () => {
    expect(fs.existsSync(path.join(root, '.github/workflows/ci.yml'))).toBe(true);
  });
});

describe('Looma account', () => {
  it('the client only uses public keys, injected at build time (not embedded)', () => {
    const cfg = read('src/modules/account/config.ts');
    expect(cfg).toContain('import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY');
    expect(cfg).not.toMatch(/sb_publishable_[A-Za-z0-9]/);
    expect(read('.gitignore')).toMatch(/\.env\.local/);
    expect(fs.existsSync(path.join(root, '.env.example'))).toBe(true);
    for (const line of read('.env.example').split(/\r?\n/).filter((l) => l && !l.startsWith('#'))) expect(line.split('=')[1] ?? '').toBe('');
  });
  it('the session is not stored under foreign localStorage keys and uses PKCE', () => {
    const svc = read('src/modules/account/services/accountService.ts');
    expect(svc).toContain("flowType: 'pkce'");
    expect(svc).toContain("storageKey: 'looma_account_session'");
    expect(svc).toContain("http://127.0.0.1:");
    expect(svc).not.toMatch(/service_role/);
  });
});

describe('template privacy', () => {
  it('no template embeds a personal author name in the code', () => {
    for (const f of ['src/modules/templates/services/catalog.ts', 'src/modules/templates/services/documentTemplates.ts']) {
      expect(read(f)).not.toMatch(/Fabi[aá]n|ctofa|contactofabian/i);
    }
  });
});

describe('versionado y actualizaciones', () => {
  it('la versión es la misma en package.json, tauri.conf.json y Cargo.toml', () => {
    const pkg = JSON.parse(read('package.json')).version;
    const tauri = JSON.parse(read('src-tauri/tauri.conf.json')).version;
    const cargo = /^version\s*=\s*"([^"]+)"/m.exec(read('src-tauri/Cargo.toml'))?.[1];
    expect(tauri).toBe(pkg);
    expect(cargo).toBe(pkg);
    expect(pkg).toMatch(/^\d+\.\d+\.\d+$/);
  });
  it('el aviso solo abre la web de Looma y enlaces looma:// de la lista cerrada de Rust', () => {
    const cfg = read('src/modules/updates/config.ts');
    expect(cfg).toContain("'https://getlooma.one/apps/docs'");
    const link = /LOOMA_ONE_UPDATE_LINK\s*=\s*'([^']+)'/.exec(cfg)?.[1];
    expect(read('src-tauri/src/suite/looma_one.rs')).toContain(`"${link}"`);
  });
  it('las etiquetas de versión deben coincidir con la versión de la app', () => {
    expect(read('.github/workflows/release.yml')).toMatch(/tauri\.conf\.json/);
    expect(read('.github/workflows/release.yml')).toMatch(/no coincide con la versión/);
  });
});
