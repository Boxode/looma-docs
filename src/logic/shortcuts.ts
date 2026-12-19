import type Editor from '@hufe921/canvas-editor';
import { ListStyle, ListType, LocationPosition } from '@hufe921/canvas-editor';

/**
 * Fuente ÚNICA de verdad de los atajos de teclado de Looma Docs.
 * La pantalla «Atajos» de Ayuda se genera desde este catálogo, así que lo que se muestra
 * es exactamente lo que está implementado (editor normal) o registrado (vista nativa DOCX).
 */

export type ShortcutGroupId = 'file' | 'edit' | 'text' | 'paragraph' | 'structure' | 'review' | 'view' | 'ai' | 'help';

export interface ShortcutDef {
  /** Teclas para mostrar: ['Ctrl', 'Mayús', 'X'] */
  keys: string[];
  desc: string;
  group: ShortcutGroupId;
  /** 'both' = editor normal y vista nativa DOCX; 'editor' = solo editor normal */
  scope: 'both' | 'editor';
}

export const SHORTCUT_GROUP_LABELS: Record<ShortcutGroupId, string> = {
  file: 'Archivo',
  edit: 'Edición',
  text: 'Formato de texto',
  paragraph: 'Párrafo y alineación',
  structure: 'Títulos y listas',
  review: 'Buscar y revisar',
  view: 'Vista y zoom',
  ai: 'Inteligencia artificial',
  help: 'Ayuda',
};

export const SHORTCUTS: ShortcutDef[] = [
  // Archivo
  { group: 'file', keys: ['Ctrl', 'N'], desc: 'Documento nuevo', scope: 'both' },
  { group: 'file', keys: ['Ctrl', 'O'], desc: 'Abrir un documento', scope: 'both' },
  { group: 'file', keys: ['Ctrl', 'S'], desc: 'Guardar (también Ctrl + G)', scope: 'both' },
  { group: 'file', keys: ['Ctrl', 'Mayús', 'S'], desc: 'Guardar como…', scope: 'both' },
  { group: 'file', keys: ['Ctrl', 'P'], desc: 'Imprimir / exportar a PDF', scope: 'both' },
  // Edición
  { group: 'edit', keys: ['Ctrl', 'Z'], desc: 'Deshacer', scope: 'both' },
  { group: 'edit', keys: ['Ctrl', 'Y'], desc: 'Rehacer (también Ctrl + Mayús + Z)', scope: 'both' },
  { group: 'edit', keys: ['Ctrl', 'X'], desc: 'Cortar', scope: 'editor' },
  { group: 'edit', keys: ['Ctrl', 'C'], desc: 'Copiar', scope: 'editor' },
  { group: 'edit', keys: ['Ctrl', 'V'], desc: 'Pegar', scope: 'both' },
  { group: 'edit', keys: ['Ctrl', 'A'], desc: 'Seleccionar todo', scope: 'editor' },
  { group: 'edit', keys: ['Ctrl', 'Inicio'], desc: 'Ir al principio del documento', scope: 'editor' },
  { group: 'edit', keys: ['Ctrl', 'Fin'], desc: 'Ir al final del documento', scope: 'editor' },
  { group: 'edit', keys: ['Ctrl', 'Intro'], desc: 'Insertar salto de página', scope: 'editor' },
  { group: 'edit', keys: ['Tab'], desc: 'Sangría o siguiente celda de la tabla', scope: 'both' },
  { group: 'edit', keys: ['Mayús', 'Tab'], desc: 'Quitar sangría o celda anterior', scope: 'both' },
  // Texto
  { group: 'text', keys: ['Ctrl', 'B'], desc: 'Negrita', scope: 'both' },
  { group: 'text', keys: ['Ctrl', 'I'], desc: 'Cursiva', scope: 'both' },
  { group: 'text', keys: ['Ctrl', 'U'], desc: 'Subrayado', scope: 'both' },
  { group: 'text', keys: ['Ctrl', 'Mayús', 'X'], desc: 'Tachado', scope: 'both' },
  { group: 'text', keys: ['Ctrl', 'Mayús', '='], desc: 'Superíndice', scope: 'both' },
  { group: 'text', keys: ['Ctrl', '='], desc: 'Subíndice', scope: 'both' },
  { group: 'text', keys: ['Ctrl', ']'], desc: 'Aumentar tamaño de letra', scope: 'editor' },
  { group: 'text', keys: ['Ctrl', '['], desc: 'Reducir tamaño de letra', scope: 'editor' },
  { group: 'text', keys: ['Ctrl', 'Mayús', '>'], desc: 'Aumentar tamaño de letra', scope: 'editor' },
  { group: 'text', keys: ['Ctrl', 'Mayús', '<'], desc: 'Reducir tamaño de letra', scope: 'editor' },
  { group: 'text', keys: ['Ctrl', 'Espacio'], desc: 'Borrar formato del texto seleccionado', scope: 'both' },
  // Párrafo
  { group: 'paragraph', keys: ['Ctrl', 'L'], desc: 'Alinear a la izquierda', scope: 'both' },
  { group: 'paragraph', keys: ['Ctrl', 'E'], desc: 'Centrar', scope: 'both' },
  { group: 'paragraph', keys: ['Ctrl', 'R'], desc: 'Alinear a la derecha', scope: 'both' },
  { group: 'paragraph', keys: ['Ctrl', 'J'], desc: 'Justificar', scope: 'both' },
  // Estructura
  { group: 'structure', keys: ['Ctrl', 'Alt', '0'], desc: 'Estilo Normal', scope: 'editor' },
  { group: 'structure', keys: ['Ctrl', 'Alt', '1'], desc: 'Título 1', scope: 'editor' },
  { group: 'structure', keys: ['Ctrl', 'Alt', '2'], desc: 'Título 2', scope: 'editor' },
  { group: 'structure', keys: ['Ctrl', 'Alt', '3'], desc: 'Título 3', scope: 'editor' },
  { group: 'structure', keys: ['Ctrl', 'Mayús', 'L'], desc: 'Lista con viñetas', scope: 'editor' },
  { group: 'structure', keys: ['Ctrl', 'Mayús', 'U'], desc: 'Lista numerada', scope: 'editor' },
  // Revisión
  { group: 'review', keys: ['Ctrl', 'F'], desc: 'Buscar en el documento', scope: 'both' },
  { group: 'review', keys: ['Ctrl', 'H'], desc: 'Buscar y reemplazar', scope: 'both' },
  { group: 'review', keys: ['F7'], desc: 'Abrir el panel de ortografía', scope: 'both' },
  // Vista
  { group: 'view', keys: ['Ctrl', 'Rueda'], desc: 'Acercar o alejar el zoom', scope: 'both' },
  { group: 'view', keys: ['Ctrl', '0'], desc: 'Restablecer el zoom al 100 %', scope: 'both' },
  // IA
  { group: 'ai', keys: ['Ctrl', 'Mayús', 'I'], desc: 'Mostrar u ocultar el panel IA y MCP', scope: 'both' },
  { group: 'ai', keys: ['Alt', 'Espacio'], desc: 'Pedir ahora una sugerencia en gris', scope: 'editor' },
  { group: 'ai', keys: ['Tab'], desc: 'Aceptar la sugerencia en gris', scope: 'editor' },
  { group: 'ai', keys: ['Ctrl', '→'], desc: 'Aceptar solo la siguiente palabra sugerida', scope: 'editor' },
  { group: 'ai', keys: ['Esc'], desc: 'Descartar la sugerencia en gris', scope: 'editor' },
  // Ayuda
  { group: 'help', keys: ['F1'], desc: 'Abrir la ayuda', scope: 'both' },
];

type Cb = (command: Editor['command']) => void;
interface ShortcutReg {
  key: string;
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
  ctrl?: boolean;
  callback: Cb;
}

/**
 * Registra en el editor Canvas los atajos que faltan o que la biblioteca define distinto a Word.
 * Los registros nuevos tienen prioridad sobre los de fábrica (la biblioteca los antepone).
 */
export function registerEditorShortcuts(editor: Editor): void {
  const list: ShortcutReg[] = [
    // La biblioteca traía [ y ] invertidos respecto a Word
    { key: ']', mod: true, callback: (c) => c.executeSizeAdd() },
    { key: '[', mod: true, callback: (c) => c.executeSizeMinus() },
    { key: '>', mod: true, shift: true, callback: (c) => c.executeSizeAdd() },
    { key: '<', mod: true, shift: true, callback: (c) => c.executeSizeMinus() },
    // Super/subíndice como en Word
    { key: '=', mod: true, shift: true, callback: (c) => c.executeSuperscript() },
    { key: '+', mod: true, shift: true, callback: (c) => c.executeSuperscript() },
    { key: '=', mod: true, callback: (c) => c.executeSubscript() },
    { key: '+', mod: true, callback: (c) => c.executeSubscript() },
    // Ctrl+Shift+I abre el panel IA (en la biblioteca insertaba una lista): se anula aquí
    { key: 'i', mod: true, shift: true, callback: () => undefined },
    // Ctrl+Shift+J (distribuido) sin uso en Looma
    { key: 'j', mod: true, shift: true, callback: () => undefined },
    { key: 'z', mod: true, shift: true, callback: (c) => c.executeRedo() },
    // Listas y utilidades
    { key: 'l', mod: true, shift: true, callback: (c) => c.executeList(ListType.UL, ListStyle.DISC) },
    { key: ' ', mod: true, callback: (c) => c.executeFormat() },
    { key: 'Enter', mod: true, callback: (c) => c.executePageBreak() },
    { key: 'Home', mod: true, callback: (c) => c.executeFocus({ position: LocationPosition.BEFORE, isMoveCursorToVisible: true }) },
    { key: 'End', mod: true, callback: (c) => c.executeFocus({ position: LocationPosition.AFTER, isMoveCursorToVisible: true }) },
  ];
  editor.register.shortcutList(list as never);
}
