/**
 * Edición de la aplicación, decidida al compilar (variable VITE_LOOMA_EDITION).
 *  - «full»     (por defecto): con asistente de IA, servidores MCP, claves API y sugerencias en gris.
 *  - «portable»: la aplicación pura de procesamiento de textos, SIN nada de IA/MCP/claves API.
 *    Pensada para ejecutarse desde una USB sin instalar y sin guardar nada en el equipo anfitrión.
 */
export const EDITION: 'full' | 'portable' = import.meta.env.VITE_LOOMA_EDITION === 'portable' ? 'portable' : 'full';
export const IS_PORTABLE = EDITION === 'portable';
/** Falso en la edición portable: la interfaz de IA/MCP ni se muestra ni se carga. */
export const AI_ENABLED = !IS_PORTABLE;
