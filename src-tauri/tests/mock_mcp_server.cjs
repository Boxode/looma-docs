// Servidor MCP de prueba (stdio) para los tests de Looma: dos herramientas, paginación y un ping del servidor.
const rl = require('readline').createInterface({ input: process.stdin });
const send = (o) => process.stdout.write(JSON.stringify(o) + '\n');
const tools1 = [{ name: 'echo', description: 'Devuelve el texto', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } }];
const tools2 = [{ name: 'sumar', description: 'Suma a y b', inputSchema: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number' } } } }];
let initialized = false;
rl.on('line', (line) => {
  let m; try { m = JSON.parse(line); } catch { return; }
  if (m.method === 'notifications/initialized') { initialized = true; return; }
  if (m.id === undefined) return;
  if (m.method === 'initialize') {
    send({ jsonrpc: '2.0', method: 'notifications/message', params: { level: 'info', data: 'hola' } });
    return send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'mock-mcp', version: '1' } } });
  }
  if (!initialized) return send({ jsonrpc: '2.0', id: m.id, error: { code: -32002, message: 'not initialized' } });
  if (m.method === 'tools/list') {
    return m.params && m.params.cursor === 'p2'
      ? send({ jsonrpc: '2.0', id: m.id, result: { tools: tools2 } })
      : send({ jsonrpc: '2.0', id: m.id, result: { tools: tools1, nextCursor: 'p2' } });
  }
  if (m.method === 'tools/call') {
    const { name, arguments: a } = m.params;
    if (name === 'echo') return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: 'eco:' + a.text }] } });
    if (name === 'sumar') return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: String(a.a + a.b) }], isError: false } });
    return send({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'Unknown tool: ' + name } });
  }
  send({ jsonrpc: '2.0', id: m.id, result: {} });
});
