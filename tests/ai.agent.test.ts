import { describe, it, expect } from 'vitest';
import { formatMcpResult } from '@/services/ai/agentRunner';
import { DOCUMENT_TOOLS, isDocumentTool, DOC_TOOL_PREFIX } from '@/services/ai/documentTools';
import { DEFAULT_AI_CONFIG, makeDocMemoryId } from '@/services/ai/aiMcpService';

describe('formatMcpResult', () => {
  it('texto plano, null y string', () => {
    expect(formatMcpResult(null).text).toBeTruthy();
    expect(formatMcpResult('hola')).toEqual({ text: 'hola', isError: false });
  });
  it('une bloques de texto y marca errores', () => {
    const r = formatMcpResult({ content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }], isError: true });
    expect(r).toEqual({ text: 'a\nb', isError: true });
  });
  it('recursos, imágenes y enlaces', () => {
    const r = formatMcpResult({ content: [{ type: 'resource', resource: { uri: 'file:///x', text: 'contenido' } }, { type: 'image', data: 'AAAA' }, { type: 'resource_link', uri: 'https://x' }] });
    expect(r.text).toContain('contenido');
    expect(r.text).toContain('[imagen');
    expect(r.text).toContain('https://x');
    expect(r.text).not.toContain('AAAA');
  });
  it('recorta resultados gigantes (defensa contra desbordar el contexto del modelo)', () => {
    const r = formatMcpResult({ content: [{ type: 'text', text: 'x'.repeat(2_000_000) }] });
    expect(r.text.length).toBeLessThan(200_000);
    expect(r.text).toContain('recortado');
  });
  it('estructuras raras no lanzan', () => {
    for (const v of [undefined, 1, true, [], {}, { content: 'x' }, { content: [null] }, { content: [{ type: 'otro' }] }]) {
      expect(() => formatMcpResult(v as unknown)).not.toThrow();
    }
  });
});

describe('herramientas del documento', () => {
  it('todas usan el prefijo looma_ y esquema JSON válido', () => {
    expect(DOCUMENT_TOOLS.length).toBeGreaterThan(3);
    const names = new Set<string>();
    for (const t of DOCUMENT_TOOLS) {
      expect(t.name.startsWith(DOC_TOOL_PREFIX)).toBe(true);
      expect(names.has(t.name)).toBe(false);
      names.add(t.name);
      expect(t.description.length).toBeGreaterThan(10);
      expect((t.inputSchema as { type?: string }).type).toBe('object');
      expect(isDocumentTool(t.name)).toBe(true);
    }
    expect(isDocumentTool('fs_read_file')).toBe(false);
  });
});

describe('configuración por defecto de IA', () => {
  it('no incluye claves API y los proveedores son únicos', () => {
    const ids = DEFAULT_AI_CONFIG.providers.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of DEFAULT_AI_CONFIG.providers) {
      expect(p.apiKey).toBe('');
      if (p.baseUrl) expect(p.baseUrl).toMatch(/^https?:\/\//);
    }
  });
  it('makeDocMemoryId es estable y distingue documentos', () => {
    expect(makeDocMemoryId('A', 'C:/a.docx')).toBe(makeDocMemoryId('A', 'C:/a.docx'));
    expect(makeDocMemoryId('A', 'C:/a.docx')).not.toBe(makeDocMemoryId('A', 'C:/b.docx'));
  });
});
