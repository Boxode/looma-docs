import { describe, it, expect } from 'vitest';
import { formatMcpArgs, parseMcpArgs, parseMcpEnv } from '@/modules/ai-assistant/services/mcpServerForm';

describe('MCP server form', () => {
  it('splits arguments on spaces and keeps quoted paths together', () => {
    expect(parseMcpArgs('  -y  @scope/server   C:\\Projects ')).toEqual(['-y', '@scope/server', 'C:\\Projects']);
    expect(parseMcpArgs('-y pkg "C:\\Mis documentos\\Informes" --root=\'x\'')).toEqual(['-y', 'pkg', 'C:\\Mis documentos\\Informes', "--root='x'"]);
    expect(parseMcpArgs('--dir="C:\\Mis documentos\\" \'a b\' ""')).toEqual(['--dir=C:\\Mis documentos\\', 'a b', '']);
    expect(parseMcpArgs("C:\\Users\\O'Neil x")).toEqual(["C:\\Users\\O'Neil", 'x']);
    expect(parseMcpArgs('')).toEqual([]);
  });
  it('reports an unclosed quote instead of guessing', () => {
    expect(() => parseMcpArgs('"C:\\Mis documentos')).toThrow(/comilla/);
  });
  it('shows arguments the way they are typed', () => {
    const args = ['-y', 'C:\\Mis documentos', ''];
    expect(parseMcpArgs(formatMcpArgs(args))).toEqual(args);
  });
  it('reads environment variables, one per line', () => {
    expect(parseMcpEnv('API_KEY = a=b c \r\n\n# nota\nMODE=')).toEqual({ API_KEY: 'a=b c', MODE: '' });
  });
  it('rejects malformed lines without repeating their content', () => {
    for (const bad of ['secreto123', '1A=x', 'A B=x', '=x']) expect(() => parseMcpEnv(`OK=1\n${bad}`)).toThrow('La línea 2');
    try { parseMcpEnv('secreto123'); } catch (e) { expect(String(e)).not.toContain('secreto123'); }
  });
});
