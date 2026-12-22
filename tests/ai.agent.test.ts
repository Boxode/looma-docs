import { describe, it, expect } from 'vitest';
import { formatMcpResult } from '@/modules/ai-assistant/services/agentRunner';
import { DOCUMENT_TOOLS, isDocumentTool, DOC_TOOL_PREFIX } from '@/modules/ai-assistant/services/documentTools';
import { DEFAULT_AI_CONFIG, makeDocMemoryId } from '@/modules/ai-assistant/services/aiMcpService';

describe('formatMcpResult', () => {
  it('plain text, null and string', () => {
    expect(formatMcpResult(null).text).toBeTruthy();
    expect(formatMcpResult('hola')).toEqual({ text: 'hola', isError: false });
  });
  it('joins text blocks and flags errors', () => {
    const r = formatMcpResult({ content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }], isError: true });
    expect(r).toEqual({ text: 'a\nb', isError: true });
  });
  it('resources, images and links', () => {
    const r = formatMcpResult({ content: [{ type: 'resource', resource: { uri: 'file:///x', text: 'contenido' } }, { type: 'image', data: 'AAAA' }, { type: 'resource_link', uri: 'https://x' }] });
    expect(r.text).toContain('contenido');
    expect(r.text).toContain('[imagen');
    expect(r.text).toContain('https://x');
    expect(r.text).not.toContain('AAAA');
  });
  it('truncates giant results (guards against overflowing the model context)', () => {
    const r = formatMcpResult({ content: [{ type: 'text', text: 'x'.repeat(2_000_000) }] });
    expect(r.text.length).toBeLessThan(200_000);
    expect(r.text).toContain('recortado');
  });
  it('odd structures do not throw', () => {
    for (const v of [undefined, 1, true, [], {}, { content: 'x' }, { content: [null] }, { content: [{ type: 'otro' }] }]) {
      expect(() => formatMcpResult(v as unknown)).not.toThrow();
    }
  });
});

describe('document tools', () => {
  it('all use the looma_ prefix and a valid JSON schema', () => {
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

describe('default AI configuration', () => {
  it('includes no API keys and providers are unique', () => {
    const ids = DEFAULT_AI_CONFIG.providers.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of DEFAULT_AI_CONFIG.providers) {
      expect(p.apiKey).toBe('');
      if (p.baseUrl) expect(p.baseUrl).toMatch(/^https?:\/\//);
    }
  });
  it('makeDocMemoryId is stable and tells documents apart', () => {
    expect(makeDocMemoryId('A', 'C:/a.docx')).toBe(makeDocMemoryId('A', 'C:/a.docx'));
    expect(makeDocMemoryId('A', 'C:/a.docx')).not.toBe(makeDocMemoryId('A', 'C:/b.docx'));
  });
});
