import { ElementType, IElement, LocationPosition, TitleLevel } from '@hufe921/canvas-editor';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { extractActiveDocumentText, getEditorInstance } from '@/modules/editor/core/editorRef';
import { dispatchToRustSession } from '@/modules/editor/core/rustSessionBridge';
import type { ToolDef } from './aiMcpService';

/**
 * Herramientas propias de Looma que la IA puede usar para LEER y EDITAR el documento activo.
 * Funcionan en el editor Canvas y (las de texto) también en la vista nativa de fidelidad DOCX.
 */

export const DOC_TOOL_PREFIX = 'looma_';

export const DOCUMENT_TOOLS: ToolDef[] = [
  {
    name: 'looma_read_document',
    description:
      'Lee el texto completo del documento activo de Looma Docs. Úsala antes de resumir, revisar o editar para conocer el contenido real.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'looma_get_selection',
    description: 'Devuelve el texto que el usuario tiene seleccionado en el documento (vacío si no hay selección).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'looma_document_stats',
    description: 'Devuelve palabras, caracteres, párrafos y el índice de títulos del documento.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'looma_insert_text',
    description:
      'Inserta texto en el documento. where="cursor" (por defecto) lo escribe donde está el cursor y reemplaza la selección si existe; where="end" lo añade al final del documento. Usa saltos de línea \\n para separar párrafos.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Texto a insertar.' },
        where: { type: 'string', enum: ['cursor', 'end'], description: 'Posición de inserción.' },
      },
      required: ['text'],
    },
  },
  {
    name: 'looma_replace_selection',
    description: 'Reemplaza el texto actualmente seleccionado por el texto indicado. Falla si no hay selección.',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', description: 'Texto nuevo.' } },
      required: ['text'],
    },
  },
  {
    name: 'looma_find_replace',
    description: 'Busca un texto en todo el documento y lo reemplaza por otro (todas las coincidencias).',
    inputSchema: {
      type: 'object',
      properties: {
        find: { type: 'string', description: 'Texto a buscar.' },
        replace: { type: 'string', description: 'Texto de reemplazo.' },
      },
      required: ['find', 'replace'],
    },
  },
  {
    name: 'looma_insert_heading',
    description: 'Inserta un título (nivel 1 a 3) real que aparece en el panel de navegación, en la posición del cursor.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Texto del título.' },
        level: { type: 'integer', enum: [1, 2, 3], description: 'Nivel del título (1 = principal).' },
      },
      required: ['text'],
    },
  },
  {
    name: 'looma_insert_table',
    description:
      'Inserta una tabla con encabezado. rows es una matriz de filas; la primera fila es el encabezado. Solo disponible en el editor normal.',
    inputSchema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          description: 'Filas de la tabla; cada fila es un arreglo de textos de celda.',
          items: { type: 'array', items: { type: 'string' } },
        },
      },
      required: ['rows'],
    },
  },
  {
    name: 'looma_format_selection',
    description:
      'Aplica formato al texto seleccionado: negrita, cursiva, subrayado, tachado, tamaño, color (#RRGGBB) y fuente. Solo disponible en el editor normal.',
    inputSchema: {
      type: 'object',
      properties: {
        bold: { type: 'boolean' },
        italic: { type: 'boolean' },
        underline: { type: 'boolean' },
        strikeout: { type: 'boolean' },
        size: { type: 'number', description: 'Tamaño en puntos.' },
        color: { type: 'string', description: 'Color hexadecimal, p. ej. #2F6BFF.' },
        font: { type: 'string', description: 'Nombre de la fuente.' },
      },
    },
  },
];

const MAX_READ_CHARS = 30000;

function toElements(text: string): IElement[] {
  const out: IElement[] = [];
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  lines.forEach((line, i) => {
    if (line) out.push({ value: line });
    if (i < lines.length - 1) out.push({ value: '\n' });
  });
  return out;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : v == null ? '' : String(v);
}

function notInThisView(): string {
  return 'Esta acción solo está disponible en el editor normal. Pide al usuario pulsar «Editar contenido» en la barra superior del documento.';
}

export function isDocumentTool(name: string): boolean {
  return DOCUMENT_TOOLS.some((t) => t.name === name);
}

/** Texto de la selección actual (editor Canvas). */
export function getSelectedText(): string {
  const ed = getEditorInstance();
  if (!ed) return '';
  try {
    return (ed.command.getRangeText() || '').trim();
  } catch {
    return '';
  }
}

/** Inserta texto en el documento activo (cursor o final). Devuelve false si no hay dónde insertar. */
export function insertTextIntoDocument(text: string, where: 'cursor' | 'end' = 'cursor'): boolean {
  const clean = text.replace(/^\n+|\n+$/g, '');
  if (!clean) return false;
  const ed = getEditorInstance();
  if (ed) {
    if (where === 'end') ed.command.executeFocus({ position: LocationPosition.AFTER, isMoveCursorToVisible: true });
    else {
      const r = ed.command.getRange();
      if (!r || r.startIndex === -1) ed.command.executeFocus({ position: LocationPosition.AFTER, isMoveCursorToVisible: true });
    }
    ed.command.executeInsertElementList(toElements(clean));
    return true;
  }
  if (dispatchToRustSession({ op: 'insertText', text: clean })) return true;
  return false;
}

export interface ToolRunResult {
  ok: boolean;
  text: string;
  /** El documento cambió (para refrescar memoria/estado). */
  mutated?: boolean;
}

export async function runDocumentTool(name: string, args: Record<string, unknown>): Promise<ToolRunResult> {
  const ed = getEditorInstance();
  const mode = useDocumentStore.getState().editorViewMode;
  const fidelity = mode === 'docx-fidelity';

  switch (name) {
    case 'looma_read_document': {
      const text = extractActiveDocumentText();
      if (!text) return { ok: true, text: '(El documento está vacío.)' };
      const cut = text.length > MAX_READ_CHARS;
      return { ok: true, text: cut ? `${text.slice(0, MAX_READ_CHARS)}\n…[documento recortado a ${MAX_READ_CHARS} caracteres de ${text.length}]` : text };
    }
    case 'looma_get_selection': {
      if (!ed) return { ok: true, text: '(Sin selección disponible en esta vista.)' };
      const sel = getSelectedText();
      return { ok: true, text: sel || '(No hay texto seleccionado.)' };
    }
    case 'looma_document_stats': {
      const text = extractActiveDocumentText();
      const words = (text.match(/\S+/g) || []).length;
      const paragraphs = text.split(/\n+/).filter((p) => p.trim()).length;
      let headings = '';
      if (ed) {
        try {
          const cat = (await ed.command.getCatalog()) as Array<{ name: string; level: string; subCatalog?: unknown[] }> | null;
          const flat: string[] = [];
          const walk = (items: typeof cat, depth: number) =>
            (items || []).forEach((it) => {
              flat.push(`${'  '.repeat(depth)}- ${it.name}`);
              walk(it.subCatalog as typeof cat, depth + 1);
            });
          walk(cat, 0);
          headings = flat.length ? `\nTítulos:\n${flat.join('\n')}` : '\nTítulos: (ninguno)';
        } catch {
          /* sin índice */
        }
      }
      return { ok: true, text: `Palabras: ${words}\nCaracteres: ${text.length}\nPárrafos: ${paragraphs}${headings}` };
    }
    case 'looma_insert_text': {
      const text = str(args.text);
      if (!text.trim()) return { ok: false, text: 'El parámetro «text» está vacío.' };
      const where = args.where === 'end' ? 'end' : 'cursor';
      if (!insertTextIntoDocument(text, where)) return { ok: false, text: 'No hay un documento editable activo.' };
      return { ok: true, mutated: true, text: `Texto insertado (${text.length} caracteres) ${where === 'end' ? 'al final' : 'en el cursor'}.` };
    }
    case 'looma_replace_selection': {
      const text = str(args.text);
      if (!ed) return { ok: false, text: notInThisView() };
      if (!getSelectedText()) return { ok: false, text: 'No hay texto seleccionado. Usa looma_insert_text o looma_find_replace.' };
      ed.command.executeInsertElementList(toElements(text));
      return { ok: true, mutated: true, text: 'Selección reemplazada.' };
    }
    case 'looma_find_replace': {
      const find = str(args.find);
      const replace = str(args.replace);
      if (!find) return { ok: false, text: 'El parámetro «find» está vacío.' };
      if (ed) {
        const hits = ed.command.getKeywordRangeList(find)?.length ?? 0;
        if (hits === 0) return { ok: true, text: `No se encontró «${find}».` };
        ed.command.executeSearch(find);
        ed.command.executeReplace(replace);
        ed.command.executeSearch(null);
        return { ok: true, mutated: true, text: `Reemplazadas ${hits} coincidencia(s) de «${find}».` };
      }
      if (fidelity) {
        const ok = dispatchToRustSession({ op: 'replaceAllWords', word: find, replacement: replace });
        return ok
          ? { ok: true, mutated: true, text: `Reemplazo solicitado de la palabra «${find}» (en esta vista solo coincide palabra completa).` }
          : { ok: false, text: 'No hay un documento editable activo.' };
      }
      return { ok: false, text: 'No hay un documento activo.' };
    }
    case 'looma_insert_heading': {
      if (!ed) return { ok: false, text: notInThisView() };
      const text = str(args.text).trim();
      if (!text) return { ok: false, text: 'El parámetro «text» está vacío.' };
      const lv = Number(args.level) === 2 ? TitleLevel.SECOND : Number(args.level) === 3 ? TitleLevel.THIRD : TitleLevel.FIRST;
      const size = lv === TitleLevel.FIRST ? 20 : lv === TitleLevel.SECOND ? 16 : 13;
      ed.command.executeInsertElementList([
        {
          type: ElementType.TITLE,
          level: lv,
          value: '',
          valueList: [{ value: `${text}\n`, bold: true, size }],
        } as IElement,
      ]);
      return { ok: true, mutated: true, text: `Título «${text}» insertado.` };
    }
    case 'looma_insert_table': {
      if (!ed) return { ok: false, text: notInThisView() };
      const rowsIn = Array.isArray(args.rows) ? (args.rows as unknown[]) : [];
      const rows = rowsIn.map((r) => (Array.isArray(r) ? r.map(str) : [str(r)])).filter((r) => r.length > 0);
      if (rows.length === 0) return { ok: false, text: 'La tabla necesita al menos una fila.' };
      const cols = Math.min(8, Math.max(...rows.map((r) => r.length)));
      const total = 624;
      const colW = Math.floor(total / cols);
      const trList = rows.map((r, ri) => ({
        height: 28,
        tdList: Array.from({ length: cols }, (_, ci) => ({
          colspan: 1,
          rowspan: 1,
          backgroundColor: ri === 0 ? '#1F2A44' : undefined,
          value: [{ value: r[ci] ?? '', bold: ri === 0, color: ri === 0 ? '#FFFFFF' : undefined, size: 12 }],
        })),
      }));
      ed.command.executeInsertElementList([
        {
          type: ElementType.TABLE,
          value: '',
          colgroup: Array.from({ length: cols }, () => ({ width: colW })),
          trList,
        } as unknown as IElement,
      ]);
      return { ok: true, mutated: true, text: `Tabla de ${rows.length}×${cols} insertada.` };
    }
    case 'looma_format_selection': {
      if (!ed) return { ok: false, text: notInThisView() };
      if (!getSelectedText()) return { ok: false, text: 'No hay texto seleccionado para dar formato.' };
      const flags: Array<['bold' | 'italic' | 'underline' | 'strikeout', unknown]> = [
        ['bold', args.bold],
        ['italic', args.italic],
        ['underline', args.underline],
        ['strikeout', args.strikeout],
      ];
      for (const [flag, want] of flags) {
        if (typeof want !== 'boolean') continue;
        const cur = Boolean(ed.command.getRangeContext()?.startElement?.[flag]);
        if (cur === want) continue;
        if (flag === 'bold') ed.command.executeBold();
        else if (flag === 'italic') ed.command.executeItalic();
        else if (flag === 'underline') ed.command.executeUnderline();
        else ed.command.executeStrikeout();
      }
      if (typeof args.size === 'number') ed.command.executeSize(Math.max(6, Math.min(96, args.size)));
      if (typeof args.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(args.color)) ed.command.executeColor(args.color);
      if (typeof args.font === 'string' && args.font.trim()) ed.command.executeFont(args.font.trim());
      return { ok: true, mutated: true, text: 'Formato aplicado a la selección.' };
    }
    default:
      return { ok: false, text: `Herramienta desconocida: ${name}` };
  }
}
