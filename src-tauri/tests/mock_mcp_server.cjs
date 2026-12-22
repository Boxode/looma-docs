// Test MCP server (stdio) for the Looma tests: two tools, pagination and a server ping.
const rl = require('readline').createInterface({ input: process.stdin });
const send = (o) => process.stdout.write(JSON.stringify(o) + '\n');
const tools1 = [{ name: 'echo', description: 'Devuelve el texto', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } }];
const tools2 = [{ name: 'sumar', description: 'Suma a y b', inputSchema: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number' } } } }];
let initialized = false;
let client = null;
rl.on('line', (line) => {
  let m; try { m = JSON.parse(line); } catch { return; }
  if (m.method === 'notifications/initialized') { initialized = true; return; }
  if (m.id === undefined) return;
  if (m.method === 'initialize') {
    client = m.params && m.params.clientInfo;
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
    // Not listed: lets the tests see the arguments, environment and client info that reached the process.
    if (name === 'inspect') return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify({ argv: process.argv.slice(2), env: process.env.LOOMA_TEST_KEY, client }) }] } });
    if (name === 'echo') return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: 'eco:' + a.text }] } });
    if (name === 'sumar') return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: String(a.a + a.b) }], isError: false } });
    return send({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'Unknown tool: ' + name } });
  }
  send({ jsonrpc: '2.0', id: m.id, result: {} });
});
