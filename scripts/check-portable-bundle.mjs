// Comprueba que el frontend de la edición portable NO contiene el código de IA/MCP (comandos nativos, herramientas, config).
import fs from 'node:fs';
import path from 'node:path';

const dir = 'dist/assets';
const forbidden = ['mcp_connect_server', 'mcp_call_tool', 'ai_chat_step', 'ai_save_config', 'ai_suggest_inline', 'local_ai_install_and_start', 'looma_find_replace', 'ai_config.json'];
const js = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
const hits = forbidden.filter((k) => js.some((c) => c.includes(k)));
if (hits.length) {
  console.error('❌ La edición portable contiene código de IA/MCP:', hits.join(', '));
  process.exit(1);
}
console.log(`✅ Edición portable limpia: ninguno de los ${forbidden.length} marcadores de IA/MCP está en el paquete.`);
