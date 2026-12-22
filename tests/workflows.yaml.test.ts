// @vitest-environment node
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * GitHub rejects the whole workflow if a value written without quotes contains «: » (for example
 * `run: cargo test suite:: -- …`) and only says so after the push. This catches that mistake locally.
 * It is not a full YAML parser.
 */
function unquotedColons(yaml: string): number[] {
  const bad: number[] = [];
  let block = -1; // indentation of the key that opened a `|` or `>` block
  yaml.split(/\r?\n/).forEach((line, i) => {
    const indent = line.length - line.trimStart().length;
    if (block >= 0) {
      if (!line.trim() || indent > block) return;
      block = -1;
    }
    const m = /^(\s*(?:- )?)[\w.-]+:\s+(.*)$/.exec(line);
    if (!m) return;
    const value = m[2].trim();
    if (/^[|>][+-]?\d*$/.test(value)) block = m[1].length;
    else if (!/^["'{[]/.test(value) && /:(\s|$)/.test(value.replace(/\s#.*$/, ''))) bad.push(i + 1);
  });
  return bad;
}

const dir = path.resolve(import.meta.dirname, '../.github/workflows');

describe('GitHub workflows syntax', () => {
  it('detects an unquoted value containing «: »', () => {
    expect(unquotedColons('    run: cargo test suite:: -- x\n')).toEqual([1]);
    expect(unquotedColons("    run: 'cargo test suite:: -- x'\n    run: |\n      echo a: b\n    key: value # note: ok\n")).toEqual([]);
  });
  it.each(fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)))('%s has no such values', (file) => {
    expect(unquotedColons(fs.readFileSync(path.join(dir, file), 'utf8'))).toEqual([]);
  });
});
