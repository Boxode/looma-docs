// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
vi.mock('@/shared/native/nativeCompute', () => ({ isTauriRuntime: () => true }));

import { getOnlineSettings, onlineSuggestions, saveOnlineSettings } from '@/modules/spelling/services/onlineSpelling';
import { languageCode } from '@/modules/spelling/services/languageCode';

beforeEach(() => {
  localStorage.clear();
  invoke.mockReset();
  saveOnlineSettings({ enabled: false, url: 'http://localhost:8081' });
});

describe('online spelling suggestions', () => {
  it('is off by default and sends nothing', async () => {
    localStorage.clear();
    expect(getOnlineSettings().enabled).toBe(false);
    expect(await onlineSuggestions('cansion', 'una', 'Español')).toEqual([]);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('asks the configured server once per word', async () => {
    saveOnlineSettings({ enabled: true, url: 'https://lt.example.com' });
    invoke.mockResolvedValue(['canción']);
    expect(await onlineSuggestions('cansion', 'una', 'Español (España)')).toEqual(['canción']);
    await onlineSuggestions('cansion', 'una', 'Español (España)');
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith('spellcheck_suggest_online', {
      url: 'https://lt.example.com',
      word: 'cansion',
      prev: 'una',
      language: 'es',
    });
  });

  it('falls back and pauses after a failure', async () => {
    saveOnlineSettings({ enabled: true, url: 'http://localhost:8081' });
    invoke.mockRejectedValue('offline');
    expect(await onlineSuggestions('uno', undefined, 'es')).toEqual([]);
    expect(await onlineSuggestions('dos', undefined, 'es')).toEqual([]);
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it('maps the document language', () => {
    expect(languageCode('English (US)')).toBe('en-US');
    expect(languageCode('es-MX')).toBe('es');
    expect(languageCode('')).toBe('auto');
  });
});
