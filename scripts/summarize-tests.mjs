// Convierte la salida de `cargo test` o el JSON de Vitest en una tabla visible en la pestaña
// "Summary" de GitHub Actions. Uso: node scripts/summarize-tests.mjs <cargo|vitest> <archivo> "<título>"
import fs from 'node:fs';

const [kind, file, title = 'Tests'] = process.argv.slice(2);
const out = process.env.GITHUB_STEP_SUMMARY;
const rows = []; // { name, ok, ms? }

if (!fs.existsSync(file)) {
  rows.push({ name: '(no se generó salida: el paso falló antes de ejecutar tests)', ok: false });
} else if (kind === 'cargo') {
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^test (\S+) \.\.\. (ok|FAILED|ignored)/);
    if (m) rows.push({ name: m[1], ok: m[2] !== 'FAILED', skipped: m[2] === 'ignored' });
  }
} else {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const f of j.testResults ?? []) {
    const short = f.name.replace(/\\/g, '/').split('/tests/').pop();
    for (const t of f.assertionResults ?? []) {
      rows.push({ name: `${short} › ${t.ancestorTitles.join(' › ')} › ${t.title}`.replace(/ › {2}/g, ' › '), ok: t.status === 'passed', skipped: t.status === 'skipped', ms: t.duration });
    }
  }
}

const passed = rows.filter((r) => r.ok && !r.skipped).length;
const failed = rows.filter((r) => !r.ok).length;
const skipped = rows.filter((r) => r.skipped).length;
let md = `### ${failed ? '❌' : '✅'} ${title}\n\n**${passed} pasaron** · **${failed} fallaron** · ${skipped} omitidos · ${rows.length} en total\n\n`;
md += `<details${failed ? ' open' : ''}><summary>Ver los ${rows.length} tests uno por uno</summary>\n\n| | Test | Tiempo |\n|---|---|---|\n`;
for (const r of [...rows].sort((a, b) => Number(a.ok) - Number(b.ok))) {
  md += `| ${r.skipped ? '⏭️' : r.ok ? '✅' : '❌'} | \`${r.name.replace(/\|/g, '\\|')}\` | ${r.ms != null ? Math.round(r.ms) + ' ms' : ''} |\n`;
}
md += `\n</details>\n\n`;
if (out) fs.appendFileSync(out, md);
else console.log(md);
console.log(`${title}: ${passed} ok, ${failed} fallidos, ${skipped} omitidos`);
process.exit(0);
