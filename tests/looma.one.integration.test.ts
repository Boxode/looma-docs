import { describe, it, expect, beforeEach, vi } from 'vitest';

async function loadStore() {
  vi.resetModules();
  localStorage.clear();
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  const mod = await import('@/modules/ai-assistant/store/useAiMcpStore');
  const svc = await import('@/modules/ai-assistant/services/aiMcpService');
  const store = mod.useAiMcpStore;
  store.setState({
    config: {
      ...svc.DEFAULT_AI_CONFIG,
      providers: [
        ...svc.DEFAULT_AI_CONFIG.providers,
        { id: 'looma-one', name: 'Looma One', vendor: 'looma-one', apiKey: '', model: 'looma-one', baseUrl: '', enabled: true },
      ],
    },
  });
  return store;
}

beforeEach(() => vi.unstubAllGlobals());

describe('IA compartida con Looma One (modo automático)', () => {
  it('por defecto la IA de Looma One se usa automáticamente cuando está abierto', async () => {
    const store = await loadStore();
    expect(store.getState().config.autoLoomaOne).toBe(true);
  });

  it('elegir a mano otro proveedor apaga el modo automático y elegir Looma One lo enciende', async () => {
    const store = await loadStore();
    await store.getState().setActiveProvider('anthropic');
    expect(store.getState().config.activeProviderId).toBe('anthropic');
    expect(store.getState().config.autoLoomaOne).toBe(false);
    await store.getState().setActiveProvider('looma-one');
    expect(store.getState().config.autoLoomaOne).toBe(true);
    expect(store.getState().config.activeProviderId).toBe('looma-one');
  });

  it('sin la aplicación de escritorio, Looma One cuenta como no disponible y no rompe nada', async () => {
    const store = await loadStore();
    await store.getState().refreshLoomaOne();
    expect(store.getState().loomaOneUp).toBe(false);
  });
});

describe('contrato con Looma One (versión del repositorio)', () => {
  it('Docs lee el puerto y el token de la carpeta compartida y nunca confía en la URL del archivo', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src-tauri/src/suite/looma_gateway.rs', 'utf8');
    expect(src).toContain('tokens');
    expect(src).toContain('looma-docs');
    expect(src).toMatch(/http:\/\/127\.0\.0\.1:\{port\}\/v1/);
  });
  it('Docs no usa los puertos de Looma One (gateway 11430-11436, motor 11440+)', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src-tauri/src/ai/local_ai.rs', 'utf8');
    expect(src).toMatch(/LOCAL_AI_PORT: u16 = 11439/);
    expect(src).toMatch(/FALLBACK_PORT_START: u16 = 114[6-9]\d/);
  });
});

describe('versión de la aplicación', () => {
  it('la interfaz muestra la versión real y no una escrita a mano', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const walk = (d: string): string[] =>
      fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    const offenders = walk('src').filter((f) => /\.tsx?$/.test(f) && /['"`>\s]v0\.\d+\.\d+\b/.test(fs.readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
