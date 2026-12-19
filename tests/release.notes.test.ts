// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error: plain ES module script without type declarations
import { categorize, collectContributors, loginFromEmail, parseCommit, renderNotes } from '../scripts/release-notes.mjs';

const REPO = 'Boxode/looma-docs';
const ana = { login: 'ana', name: 'Ana Pérez', email: '1+ana@users.noreply.github.com' };
const luis = { login: 'luis', name: 'Luis Gómez', email: 'luis@example.com' };

const commit = (sha: string, message: string, author = ana) => ({ sha: sha.padEnd(40, '0'), message, author });

describe('parseCommit', () => {
  it('reads type, scope and text', () => {
    expect(parseCommit('fix(engine): stop nested tables from losing borders')).toMatchObject({
      type: 'fix',
      scope: 'engine',
      text: 'stop nested tables from losing borders',
      breaking: false,
      pr: null,
    });
  });

  it('extracts the pull request number and removes it from the text', () => {
    const c = parseCommit('feat(editor): add section breaks (#42)');
    expect(c.pr).toBe(42);
    expect(c.text).toBe('add section breaks');
  });

  it('detects breaking changes by "!" and by footer', () => {
    expect(parseCommit('feat(api)!: drop the old format').breaking).toBe(true);
    const c = parseCommit('refactor: rename settings\n\nBREAKING CHANGE: the settings file moved to LoomaData');
    expect(c.breaking).toBe(true);
    expect(c.breakingNote).toBe('the settings file moved to LoomaData');
  });

  it('keeps non-conventional messages as "other" and never throws', () => {
    expect(parseCommit('Fixed a thing').type).toBe('other');
    expect(parseCommit('').skipped).toBe(true);
    expect(() => parseCommit(undefined as unknown as string)).not.toThrow();
  });

  it('skips merge and release commits', () => {
    expect(parseCommit('Merge pull request #3 from x/y').skipped).toBe(true);
    expect(parseCommit('chore(release): 0.2.0').skipped).toBe(true);
  });

  it('reads Co-authored-by trailers', () => {
    const c = parseCommit('feat: x\n\nCo-authored-by: Luis Gómez <luis@example.com>');
    expect(c.coAuthors).toEqual([{ name: 'Luis Gómez', email: 'luis@example.com' }]);
  });
});

describe('categorize', () => {
  it('maps types to sections and folds the rest into maintenance', () => {
    expect(categorize(parseCommit('feat: a'))).toBe('feat');
    expect(categorize(parseCommit('fix: a'))).toBe('fix');
    expect(categorize(parseCommit('perf: a'))).toBe('perf');
    expect(categorize(parseCommit('docs: a'))).toBe('docs');
    expect(categorize(parseCommit('ci: a'))).toBe('maintenance');
    expect(categorize(parseCommit('build(deps): a'))).toBe('maintenance');
    expect(categorize(parseCommit('Something else'))).toBe('maintenance');
  });

  it('gives security fixes and breaking changes their own section', () => {
    expect(categorize(parseCommit('fix(security): validate MCP commands'))).toBe('security');
    expect(categorize(parseCommit('feat!: new file format'))).toBe('breaking');
  });
});

describe('contributors', () => {
  it('extracts the login from GitHub no-reply addresses', () => {
    expect(loginFromEmail('12345+octo-cat@users.noreply.github.com')).toBe('octo-cat');
    expect(loginFromEmail('octo@users.noreply.github.com')).toBe('octo');
    expect(loginFromEmail('someone@example.com')).toBeNull();
  });

  it('credits people once, counts commits and drops bots and AI assistants', () => {
    const commits = [
      commit('a1', 'feat: one', ana),
      commit('b2', 'fix: two', ana),
      commit('c3', 'feat: three\n\nCo-authored-by: Claude Sonnet 5.5 <noreply@anthropic.com>', luis),
      commit('d4', 'ci: bump', { login: 'github-actions[bot]', name: 'github-actions[bot]', email: 'x@users.noreply.github.com' }),
    ].map((c) => ({ ...c, parsed: parseCommit(c.message) }));
    const people = collectContributors(commits);
    expect(people.map((p: { login: string }) => p.login)).toEqual(['ana', 'luis']);
    expect(people[0].commits).toBe(2);
  });
});

describe('renderNotes', () => {
  const commits = [
    commit('a1', 'feat(editor): add section breaks (#12)', ana),
    commit('b2', 'fix(engine): stop nested tables from losing borders', luis),
    commit('c3', 'fix(security): reject hostile MCP commands', ana),
    commit('d4', 'perf(spell): cache suggestions', ana),
    commit('e5', 'docs(readme): clarify macOS requirements', luis),
    commit('f6', 'ci(release): publish automatically', ana),
    commit('a7', 'chore: bump deps', ana),
    commit('b8', 'Merge pull request #9 from x/y', ana),
  ];
  const contributors = collectContributors(commits.map((c) => ({ ...c, parsed: parseCommit(c.message) })));
  const base = { repo: REPO, tag: 'v0.2.0', prevTag: 'v0.1.0', stable: true, commits, contributors, newcomers: [] };

  it('orders the sections and links commits and pull requests', () => {
    const notes = renderNotes(base);
    const order = ['✨ New features', '🐛 Bug fixes', '🔒 Security', '⚡ Performance', '📚 Documentation', '📦 Downloads', '🙌 Contributors'];
    const positions = order.map((title) => notes.indexOf(title));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(notes).toContain('- **editor:** Add section breaks ([`a100000`](https://github.com/Boxode/looma-docs/commit/');
    expect(notes).toContain('[#12](https://github.com/Boxode/looma-docs/pull/12)');
  });

  it('puts security fixes in Security and not in Bug fixes', () => {
    const notes = renderNotes(base);
    const bugs = notes.slice(notes.indexOf('🐛 Bug fixes'), notes.indexOf('🔒 Security'));
    expect(bugs).not.toContain('hostile MCP');
    expect(notes.slice(notes.indexOf('🔒 Security'))).toContain('Reject hostile MCP commands');
  });

  it('collapses maintenance, hides merges and credits authors when there are several', () => {
    const notes = renderNotes(base);
    expect(notes).toContain('<summary>🧰 Maintenance and internals (2)</summary>');
    expect(notes).not.toContain('Merge pull request');
    expect(notes).toContain('— [@luis](https://github.com/luis)');
  });

  it('shows the authors row, thanks and the new contributors', () => {
    const luisPerson = contributors.find((p: { login: string }) => p.login === 'luis');
    const notes = renderNotes({ ...base, newcomers: [luisPerson] });
    expect(notes).toContain('https://github.com/ana.png?size=64');
    expect(notes).toContain('Thank you to [@ana](https://github.com/ana), [@luis](https://github.com/luis)');
    expect(notes).toContain('🎉 **New contributors:** [@luis](https://github.com/luis)');
  });

  it('does not repeat the author on every line when there is a single contributor', () => {
    const solo = commits.filter((c) => c.author.login === 'ana');
    const people = collectContributors(solo.map((c) => ({ ...c, parsed: parseCommit(c.message) })));
    const notes = renderNotes({ ...base, commits: solo, contributors: people });
    expect(notes).not.toContain('— [@ana]');
  });

  it('puts breaking changes first and uses the BREAKING CHANGE note', () => {
    const notes = renderNotes({
      ...base,
      commits: [commit('a1', 'feat!: new format\n\nBREAKING CHANGE: old .looma files must be re-saved', ana), commit('b2', 'fix: x', ana)],
    });
    expect(notes.indexOf('⚠️ Breaking changes')).toBeLessThan(notes.indexOf('🐛 Bug fixes'));
    expect(notes).toContain('Old .looma files must be re-saved');
  });

  it('adds the changelog link and the download table', () => {
    const notes = renderNotes(base);
    expect(notes).toContain('**Full changelog:** [v0.1.0…v0.2.0](https://github.com/Boxode/looma-docs/compare/v0.1.0...v0.2.0)');
    expect(notes).toContain('`*-setup.exe` (recommended)');
    expect(notes).toContain('macOS** 13.3+');
  });

  it('marks pre-release builds clearly and compares against the last stable tag', () => {
    const notes = renderNotes({ ...base, tag: 'build-7', stable: false });
    expect(notes.startsWith('> 🧪 **Pre-release build.**')).toBe(true);
    expect(notes).toContain('everything since **v0.1.0**');
    expect(notes).toContain('compare/v0.1.0...');
  });

  it('writes the first release from the intro and the people, without listing setup commits', () => {
    const notes = renderNotes({
      repo: REPO,
      tag: 'v0.1.0',
      prevTag: null,
      stable: true,
      commits: [],
      intro: '## 🎉 The first public release\n\nA word processor with a Rust engine.',
      contributors: [{ login: 'ana', name: 'ana', commits: 40, emails: new Set() }],
      newcomers: [],
    });
    expect(notes.startsWith('## 🎉 The first public release')).toBe(true);
    expect(notes).not.toContain('No user-facing changes');
    expect(notes).toContain('**Full history:**');
    expect(notes).toContain('[@ana](https://github.com/ana)');
  });

  it('says so when nothing user-facing changed', () => {
    const notes = renderNotes({ ...base, commits: [commit('a1', 'Merge pull request #1 from a/b')], contributors: [] });
    expect(notes).toContain('No user-facing changes were recorded for this release.');
    expect(notes).not.toContain('🙌 Contributors');
  });
});
