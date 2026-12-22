import { describe, it, expect, beforeEach, vi } from 'vitest';

const releases = (tag: string) => [{ tag_name: tag, draft: false, prerelease: false, published_at: '2026-12-01T00:00:00Z' }];

async function load(tag: string, installed = false) {
  localStorage.clear();
  vi.resetModules();
  vi.doMock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async (cmd: string) => (cmd === 'looma_one_installed' ? installed : undefined)) }));
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(releases(tag)))));
  (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
  const mod = await import('@/modules/updates/store/useUpdateStore');
  const core = await import('@tauri-apps/api/core');
  return { store: mod.useUpdateStore, invoke: core.invoke as unknown as ReturnType<typeof vi.fn> };
}

beforeEach(() => {
  vi.unstubAllGlobals();
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
});

describe('aviso de nueva versión', () => {
  it('abre el aviso cuando hay una versión mayor', async () => {
    const { store } = await load('v9.0.0');
    expect(await store.getState().check()).toBe('available');
    expect(store.getState().dialogOpen).toBe(true);
    expect(store.getState().latest?.version).toBe('9.0.0');
  });

  it('no avisa si la versión es la misma o menor', async () => {
    const { store } = await load('v0.0.1');
    expect(await store.getState().check()).toBe('up-to-date');
    expect(store.getState().dialogOpen).toBe(false);
  });

  it('«Más tarde» cierra, «Omitir» no vuelve a avisar de esa versión (salvo búsqueda manual)', async () => {
    const { store } = await load('v9.0.0');
    await store.getState().check();
    store.getState().later();
    expect(store.getState().dialogOpen).toBe(false);
    await store.getState().check(); // automático: vuelve a avisar (solo se pospuso)
    expect(store.getState().dialogOpen).toBe(true);
    store.getState().skipThisVersion();
    expect(store.getState().dialogOpen).toBe(false);
    await store.getState().check();
    expect(store.getState().dialogOpen).toBe(false);
    await store.getState().check(true); // manual: siempre informa
    expect(store.getState().dialogOpen).toBe(true);
  });

  it('una versión aún más nueva vuelve a avisar aunque se haya omitido la anterior', async () => {
    const { store } = await load('v9.0.0');
    await store.getState().check();
    store.getState().skipThisVersion();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(releases('v9.1.0')))));
    await store.getState().check();
    expect(store.getState().dialogOpen).toBe(true);
  });

  it('el botón de Looma One solo aparece si Looma One está instalado', async () => {
    const a = await load('v9.0.0', true);
    await a.store.getState().check();
    expect(a.store.getState().looma1Installed).toBe(true);
    const b = await load('v9.0.0', false);
    await b.store.getState().check();
    expect(b.store.getState().looma1Installed).toBe(false);
  });

  it('«Ir a Looma One» abre exactamente el enlace de actualización de Docs y cierra el aviso', async () => {
    const { store, invoke } = await load('v9.0.0', true);
    await store.getState().check();
    await store.getState().openLoomaOne();
    expect(invoke).toHaveBeenCalledWith('open_looma_one', { link: 'looma://install/looma-docs' });
    expect(store.getState().dialogOpen).toBe(false);
  });

  it('«Descargar» abre la página de descargas de la web y cierra el aviso', async () => {
    const { store, invoke } = await load('v9.0.0');
    await store.getState().check();
    await store.getState().download();
    expect(invoke).toHaveBeenCalledWith('open_external_url', { url: 'https://getlooma.one/apps/docs' });
    expect(store.getState().dialogOpen).toBe(false);
  });

  it('sin internet no molesta con ningún aviso', async () => {
    const { store } = await load('v9.0.0');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    expect(await store.getState().check()).toBe('error');
    expect(store.getState().dialogOpen).toBe(false);
  });

  it('la comprobación automática se puede desactivar', async () => {
    const { store } = await load('v9.0.0');
    store.getState().setAutoCheck(false);
    expect(localStorage.getItem('looma_update_auto_check')).toBe('0');
    vi.useFakeTimers();
    const stop = store.getState().startAutoChecks();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(store.getState().dialogOpen).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    stop();
    vi.useRealTimers();
  });
});
