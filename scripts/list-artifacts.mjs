// Lista en el Summary de GitHub los instaladores que generó tauri-action (recibe el JSON por argumento).
try {
  const files = JSON.parse(process.argv[2] || '[]');
  if (files.length === 0) console.log('- (ninguno)');
  for (const f of files) console.log('- `' + String(f).split(/[\\/]/).pop() + '`');
} catch {
  console.log('- (ninguno: la compilación falló antes de generar instaladores)');
}
