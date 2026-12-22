import { describe, it, expect } from 'vitest';
import { parseVersion, compareVersions, pickLatestStable, isNewer } from '@/modules/updates/services/versioning';
import { checkForUpdate } from '@/modules/updates/services/updateService';

describe('parseVersion', () => {
  it.each(['1.2.3', 'v1.2.3', '0.0.1', '10.20.30', 'v1.0.0-beta.1', '1.0.0+build5'])('acepta %s', (v) => expect(parseVersion(v)).not.toBeNull());
  it.each(['build-42', '1.2', 'v1', '', 'latest', '1.2.3.4', 'a.b.c', '1.2.x', '-1.0.0', '1.2.3 ; rm -rf', '1'.repeat(30) + '.0.0'])('rechaza %j', (v) => expect(parseVersion(v)).toBeNull());
  it('tolera valores no string', () => {
    expect(parseVersion(undefined as never)).toBeNull();
    expect(parseVersion(null as never)).toBeNull();
    expect(parseVersion(5 as never)).toBeNull();
  });
});

describe('compareVersions / isNewer', () => {
  it('ordena numéricamente (no como texto)', () => {
    expect(isNewer('0.10.0', '0.9.0')).toBe(true);
    expect(isNewer('1.0.10', '1.0.9')).toBe(true);
    expect(isNewer('2.0.0', '1.99.99')).toBe(true);
    expect(isNewer('1.0.0', '1.0.0')).toBe(false);
    expect(isNewer('0.9.0', '0.10.0')).toBe(false);
  });
  it('una versión final es mayor que su pre-versión', () => {
    expect(isNewer('1.0.0', '1.0.0-beta.2')).toBe(true);
    expect(isNewer('1.0.0-beta.2', '1.0.0')).toBe(false);
    expect(isNewer('1.0.0-beta.10', '1.0.0-beta.2')).toBe(true);
    expect(isNewer('1.0.0-rc.1', '1.0.0-beta.9')).toBe(true);
  });
  it('si alguna versión no es válida, nunca avisa', () => {
    expect(isNewer('build-99', '0.1.0')).toBe(false);
    expect(isNewer('1.0.0', 'desconocida')).toBe(false);
  });
  it('es antisimétrico y reflexivo', () => {
    const vs = ['0.1.0', '0.1.1', '1.0.0', '1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-beta', '2.3.4'].map((v) => parseVersion(v)!);
    for (const a of vs) {
      expect(compareVersions(a, a)).toBe(0);
      for (const b of vs) expect(compareVersions(a, b) + 0).toBe(-compareVersions(b, a) + 0);
    }
  });
});

describe('pickLatestStable', () => {
  const rel = (tag: string, extra: Record<string, unknown> = {}) => ({ tag_name: tag, draft: false, prerelease: false, published_at: '2026-12-01T00:00:00Z', ...extra });
  it('elige la mayor versión estable e ignora build-N, borradores y pre-lanzamientos', () => {
    const out = pickLatestStable([rel('build-120', { prerelease: true }), rel('v0.2.0'), rel('v0.10.0'), rel('v0.9.0'), rel('v1.0.0', { draft: true }), rel('v2.0.0', { prerelease: true }), rel('v1.0.0-beta.1')]);
    expect(out).toEqual({ version: '0.10.0', tag: 'v0.10.0', publishedAt: '2026-12-01T00:00:00Z' });
  });
  it('devuelve null si no hay versiones válidas o la entrada es basura', () => {
    expect(pickLatestStable([rel('build-1', { prerelease: true })])).toBeNull();
    for (const bad of [null, undefined, {}, 'x', 5, [], [null], [{}], [{ tag_name: 5 }]]) expect(pickLatestStable(bad)).toBeNull();
  });
});

describe('checkForUpdate (GitHub simulado)', () => {
  const ok = (body: unknown, status = 200) => (async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })) as unknown as typeof fetch;
  const releases = [{ tag_name: 'v0.2.0', draft: false, prerelease: false }, { tag_name: 'build-9', draft: false, prerelease: true }];

  it('detecta una versión nueva', async () => {
    const r = await checkForUpdate('0.1.0', ok(releases));
    expect(r.status).toBe('available');
    if (r.status === 'available') expect(r.latest.version).toBe('0.2.0');
  });
  it('sin novedades cuando ya tienes la última (o una más nueva)', async () => {
    expect((await checkForUpdate('0.2.0', ok(releases))).status).toBe('up-to-date');
    expect((await checkForUpdate('0.3.0', ok(releases))).status).toBe('up-to-date');
  });
  it('maneja errores sin lanzar', async () => {
    expect(await checkForUpdate('0.1.0', ok({}, 404))).toEqual({ status: 'error', reason: 'not-found' });
    expect(await checkForUpdate('0.1.0', ok({}, 403))).toEqual({ status: 'error', reason: 'rate-limit' });
    expect(await checkForUpdate('0.1.0', ok({}, 500))).toEqual({ status: 'error', reason: 'bad-response' });
    expect(await checkForUpdate('0.1.0', ok('<html>no json</html>'))).toEqual({ status: 'error', reason: 'bad-response' });
    const down = (async () => { throw new TypeError('network'); }) as unknown as typeof fetch;
    expect(await checkForUpdate('0.1.0', down)).toEqual({ status: 'error', reason: 'offline' });
  });
  it('se rinde tras el tiempo límite', async () => {
    const hang = ((_u: string, init?: RequestInit) => new Promise((_res, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('abort'))))) as unknown as typeof fetch;
    const t = Date.now();
    expect(await checkForUpdate('0.1.0', hang, 50)).toEqual({ status: 'error', reason: 'offline' });
    expect(Date.now() - t).toBeLessThan(2000);
  });
  it('no envía credenciales ni referrer', async () => {
    let seen: RequestInit | undefined;
    await checkForUpdate('0.1.0', (async (_u: string, init?: RequestInit) => { seen = init; return new Response('[]'); }) as unknown as typeof fetch);
    expect(seen?.credentials).toBe('omit');
    expect(seen?.referrerPolicy).toBe('no-referrer');
  });
});
