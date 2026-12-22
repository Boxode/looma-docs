import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { groupLocalModels, modelRoleLabel, formatGb, describeHardware } from '@/modules/ai-assistant/services/localModels';
import type { LocalModelInfo } from '@/modules/ai-assistant/services/aiMcpService';

const catalog = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../catalog/local-models.json'), 'utf8')) as {
  version: number;
  models: Array<Record<string, unknown>>;
};

describe('catálogo de modelos locales (catalog/local-models.json)', () => {
  const models = catalog.models as Array<{
    id: string; filename: string; url: string; sizeMb: number; minRamGb: number; quality: number; paramsB: number; name: string; description: string;
  }>;

  it('tiene variedad de tamaños, de equipos de 4 GB a estaciones de 48 GB', () => {
    expect(models.length).toBeGreaterThanOrEqual(12);
    expect(Math.min(...models.map((m) => m.minRamGb))).toBeLessThanOrEqual(4);
    expect(Math.max(...models.map((m) => m.minRamGb))).toBeGreaterThanOrEqual(32);
  });
  it('ids y archivos únicos y seguros', () => {
    expect(new Set(models.map((m) => m.id)).size).toBe(models.length);
    expect(new Set(models.map((m) => m.filename)).size).toBe(models.length);
    for (const m of models) {
      expect(m.id).toMatch(/^[a-z0-9][a-z0-9._-]{1,47}$/);
      expect(m.filename).toMatch(/^[A-Za-z0-9._-]{1,128}\.gguf$/);
      expect(m.filename).not.toContain('..');
    }
  });
  it('solo descarga de huggingface.co/<org>/<repo>/resolve/<rev>/<archivo>.gguf', () => {
    for (const m of models) {
      expect(m.url).toMatch(/^https:\/\/huggingface\.co\/[\w.-]+\/[\w.-]+\/resolve\/[\w.-]+\/[\w.-]+\.gguf$/);
      expect(m.url.endsWith('/' + m.filename)).toBe(true);
    }
  });
  it('valores dentro de rango y descripciones en español', () => {
    for (const m of models) {
      expect(m.sizeMb).toBeGreaterThanOrEqual(100);
      expect(m.sizeMb).toBeLessThanOrEqual(200_000);
      expect(m.minRamGb).toBeGreaterThanOrEqual(1);
      expect(m.quality).toBeGreaterThanOrEqual(1);
      expect(m.quality).toBeLessThanOrEqual(10);
      expect(m.paramsB).toBeGreaterThan(0);
      expect(m.description.length).toBeGreaterThan(20);
      expect(m.description.length).toBeLessThanOrEqual(300);
    }
  });
  it('un modelo con más parámetros nunca pide menos RAM que uno mucho menor', () => {
    const sorted = [...models].sort((a, b) => a.paramsB - b.paramsB);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].minRamGb).toBeGreaterThanOrEqual(sorted[i - 1].minRamGb - 4);
  });
});

const mk = (over: Partial<LocalModelInfo>): LocalModelInfo => ({
  id: 'x', name: 'X', description: 'd', tier: 'ligero', sizeMb: 1000, minRamGb: 4, paramsB: 1, quality: 3, filename: 'x.gguf',
  downloadUrl: '', installed: false, active: false, recommended: false, fit: 'good', speed: 'normal', needsGb: 2, estTokensPerS: 6,
  lowRamNow: false, diskOk: true, role: '', ...over,
});

describe('agrupación y textos de la IA local', () => {
  it('reparte por ajuste y deja visible lo instalado/activo/recomendado aunque sea pesado', () => {
    const g = groupLocalModels([
      mk({ id: 'rec', fit: 'smooth', recommended: true }),
      mk({ id: 'ok', fit: 'good' }),
      mk({ id: 'tight', fit: 'tight' }),
      mk({ id: 'heavy', fit: 'heavy' }),
      mk({ id: 'heavy-active', fit: 'heavy', active: true }),
    ]);
    expect(g.recommended.map((m) => m.id)).toEqual(['rec', 'ok', 'heavy-active']);
    expect(g.possible.map((m) => m.id)).toEqual(['tight']);
    expect(g.heavy.map((m) => m.id)).toEqual(['heavy']);
  });
  it('etiquetas de rol', () => {
    expect(modelRoleLabel(mk({ recommended: true }))).toMatch(/Recomendado/);
    expect(modelRoleLabel(mk({ role: 'lighter' }))).toMatch(/rápida/);
    expect(modelRoleLabel(mk({ role: 'stronger' }))).toMatch(/potente/);
    expect(modelRoleLabel(mk({}))).toBe('');
  });
  it('formatea tamaños y hardware', () => {
    expect(formatGb(806)).toBe('0.8 GB');
    expect(formatGb(2489)).toBe('2.5 GB');
    expect(formatGb(19851)).toBe('20 GB');
    expect(describeHardware({ systemRamGb: 32, availableRamGb: 18.4, safeThreads: 4, freeDiskGb: 210 })).toBe(
      '32 GB de RAM (18.4 GB libres) · 4 hilos seguros · 210 GB libres en disco',
    );
  });
});
