// @vitest-environment node
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// Keeps the Screaming Architecture described in docs/ARCHITECTURE.md from eroding over time.
const root = path.resolve(import.meta.dirname, '..');
const posix = (p: string) => p.split(path.sep).join('/');
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const ls = (dir: string) => fs.readdirSync(path.join(root, dir)).sort();
const files = walk(path.join(root, 'src')).filter((f) => /\.tsx?$/.test(f));

/** Every project import of a file, as a path relative to the repository root. */
function importsOf(file: string): string[] {
  const code = fs.readFileSync(file, 'utf8');
  return [...code.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*)(['"])([@.][^'"\n]*)\1/g)]
    .map((m) => m[2])
    .filter((s) => s.startsWith('@/') || s.startsWith('.'))
    .map((s) => posix(path.relative(root, s.startsWith('@/') ? path.join(root, 'src', s.slice(2)) : path.resolve(path.dirname(file), s))));
}
const violations = (layer: string, forbidden: RegExp) =>
  files
    .filter((f) => posix(path.relative(root, f)).startsWith(layer))
    .flatMap((f) => importsOf(f).filter((i) => forbidden.test(i)).map((i) => `${posix(path.relative(root, f))} -> ${i}`));

describe('project architecture', () => {
  it('src only has the app, modules and shared layers', () => {
    expect(ls('src')).toEqual(['app', 'modules', 'shared', 'vite-env.d.ts']);
  });
  it('shared knows nothing about the domain modules or the app', () => {
    expect(violations('src/shared/', /^src\/(modules|app)\//)).toEqual([]);
  });
  it('modules never import the app shell', () => {
    expect(violations('src/modules/', /^src\/app\//)).toEqual([]);
  });
  it('modules reach other modules through @/, never with ../../', () => {
    const bad = files.filter((f) => {
      const own = posix(path.relative(root, f)).split('/').slice(0, 3).join('/');
      if (!own.startsWith('src/modules/')) return false;
      return [...fs.readFileSync(f, 'utf8').matchAll(/from\s+['"](\.[^'"]*)['"]/g)].some(
        (m) => !posix(path.relative(root, path.resolve(path.dirname(f), m[1]))).startsWith(own),
      );
    });
    expect(bad).toEqual([]);
  });
  it('the Rust core is organized by domain, without a generic commands folder', () => {
    expect(ls('src-tauri/src')).toEqual(['account.rs', 'ai', 'documents', 'engine', 'fonts.rs', 'lib.rs', 'main.rs', 'platform', 'printing.rs', 'spelling', 'suite']);
  });
});

describe('public assets', () => {
  it('public has no loose files, only one folder per kind of asset', () => {
    expect(ls('public')).toEqual(['brand', 'dict', 'favicon']);
  });
  it('every asset referenced from index.html and logos.ts exists', () => {
    const text = fs.readFileSync(path.join(root, 'index.html'), 'utf8') + fs.readFileSync(path.join(root, 'src/shared/brand/logos.ts'), 'utf8');
    const refs = [...text.matchAll(/['"](\/(?:brand|favicon)\/[^'"?]+)/g)].map((m) => m[1]);
    expect(refs.length).toBe(9);
    for (const r of refs) expect(fs.existsSync(path.join(root, 'public', r)), r).toBe(true);
  });
  it('logo paths are written only in shared/brand/logos.ts', () => {
    const bad = files.filter((f) => !f.endsWith('logos.ts') && /['"`]\/(brand|favicon)\//.test(fs.readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});
