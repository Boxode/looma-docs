/** Lectura de los campos de texto con los que se registra un servidor MCP local (stdio). */

/**
 * Separa los argumentos por espacios respetando las comillas dobles o simples, para admitir rutas con espacios.
 * La barra invertida es un carácter normal (rutas de Windows). Lanza un error si queda una comilla sin cerrar.
 */
export function parseMcpArgs(text: string): string[] {
  const out: string[] = [];
  let current = '';
  let started = false;
  let quote = '';
  for (const ch of text) {
    if (quote) {
      if (ch === quote) quote = '';
      else current += ch;
    } else if (ch === '"' || (ch === "'" && !current)) {
      // La comilla simple solo agrupa al empezar un argumento: dentro de una ruta es un apóstrofo.
      quote = ch;
      started = true;
    } else if (/\s/.test(ch)) {
      if (started) out.push(current);
      current = '';
      started = false;
    } else {
      current += ch;
      started = true;
    }
  }
  if (quote) throw new Error('Falta cerrar una comilla en los argumentos.');
  if (started) out.push(current);
  return out;
}

/** Muestra los argumentos como se escribirían en el formulario. */
export function formatMcpArgs(args: string[]): string {
  return args.map((a) => (a === '' || /\s/.test(a) ? `"${a}"` : a)).join(' ');
}

/** Lee variables de entorno, una por línea: NOMBRE=valor. Ignora líneas vacías y las que empiezan por #. */
export function parseMcpEnv(text: string): Record<string, string> {
  const env: Record<string, string> = {};
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const eq = line.indexOf('=');
    const name = eq < 0 ? '' : line.slice(0, eq).trim();
    // El mensaje no repite la línea: puede contener una clave.
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error(`La línea ${i + 1} de las variables debe tener la forma NOMBRE=valor.`);
    env[name] = line.slice(eq + 1).trim();
  });
  return env;
}
