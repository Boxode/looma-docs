// Checks that the portable edition frontend does NOT contain the AI/MCP code (native commands, tools, config).
import fs from 'node:fs';
import path from 'node:path';

const dir = 'dist/assets';
const forbidden = ['mcp_connect_server', 'mcp_call_tool', 'ai_chat_step', 'ai_save_config', 'ai_suggest_inline', 'local_ai_install_and_start', 'looma_find_replace', 'spellcheck_suggest_online', 'looma.spelling.online', 'spellcheck_synonyms', 'ai_config.json'];
const js = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
const hits = forbidden.filter((k) => js.some((c) => c.includes(k)));
if (hits.length) {
  console.error('❌ The portable edition contains AI/MCP code:', hits.join(', '));
  process.exit(1);
}
console.log(`✅ Clean portable edition: none of the ${forbidden.length} AI/MCP markers is in the bundle.`);
