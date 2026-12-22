import { ElementType, TableBorder, TdBorder } from '@hufe921/canvas-editor';
import type { IElement } from '@hufe921/canvas-editor';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { getEditorInstance } from '../core/editorRef';

/**
 * Operaciones de tabla para el motor Canvas.
 *
 * `@hufe921/canvas-editor` solo expone un subconjunto de acciones de tabla. El resto
 * (alto/ancho, bandas, estilos, márgenes, orden, encabezado repetido, convertir a texto...)
 * se implementa aquí leyendo la tabla activa, modificándola y reescribiéndola por id.
 * Todo corre dentro de `safe()` para que un fallo nunca rompa el editor (patrón de
 * "comando seguro" de Wordcraft: un comando que falla no deja el documento a medias).
 */

type TableLook = {
  headerRow: boolean;
  totalRow: boolean;
  firstColumn: boolean;
  lastColumn: boolean;
  bandedRows: boolean;
  bandedColumns: boolean;
};

export type TableStyleId = 'grid' | 'looma' | 'dark' | 'minimal' | 'striped' | 'borderless';

const STYLE_PALETTE: Record<
  TableStyleId,
  { hdr: string; band: string; border: string; hdrText?: string; noBorder?: boolean }
> = {
  grid: { hdr: '#ffffff', band: '#f8fafc', border: '#94a3b8' },
  looma: { hdr: '#1e3a5f', band: '#f1f5f9', border: '#cbd5e1', hdrText: '#ffffff' },
  dark: { hdr: '#111318', band: '#f8fafc', border: '#334155', hdrText: '#ffffff' },
  striped: { hdr: '#e2e8f0', band: '#f1f5f9', border: '#cbd5e1' },
  minimal: { hdr: '#ffffff', band: '#ffffff', border: '#cbd5e1' },
  borderless: { hdr: '#f8fafc', band: '#f8fafc', border: '#cbd5e1', noBorder: true },
};

let currentLook: TableLook = {
  headerRow: true,
  totalRow: false,
  firstColumn: false,
  lastColumn: false,
  bandedRows: true,
  bandedColumns: false,
};
let currentStyle: TableStyleId = 'grid';

const toast = (title: string, description?: string, type: 'info' | 'warning' | 'error' = 'info') =>
  useToastStore.getState().showToast({ type, title, description });

const t = (es: string, en: string) => (useDocumentStore.getState().uiLanguage === 'en' ? en : es);

/** Ejecuta una operación capturando cualquier excepción. */
function safe(label: string, fn: () => void): boolean {
  try {
    fn();
    return true;
  } catch (err) {
    console.error(`[Looma] Falló la operación de tabla "${label}":`, err);
    toast(
      t('No se pudo completar la acción de tabla', 'Table action failed'),
      t('Intenta de nuevo con el cursor dentro de la tabla.', 'Try again with the cursor inside the table.'),
      'warning'
    );
    return false;
  }
}

interface ActiveTable {
  table: IElement;
  trIndex: number;
  tdIndex: number;
  trFrom: number;
  trTo: number;
  tdFrom: number;
  tdTo: number;
}

function cloneElement<T>(value: T): T {
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value)) as T;
  }
}

/** Localiza el id de la tabla donde está el cursor, probando varias fuentes del editor. */
function resolveTableId(editor: NonNullable<ReturnType<typeof getEditorInstance>>): string | null {
  const ctx = editor.command.getRangeContext();
  const range = editor.command.getRange();
  const direct =
    ctx?.tableElement?.id ||
    (ctx?.startElement as { tableId?: string } | undefined)?.tableId ||
    range?.tableId;
  if (direct) return direct;
  // Último recurso: si el documento tiene una sola tabla, es esa.
  const main = editor.command.getValue()?.data?.main || [];
  const tables = main.filter((el) => el.type === ElementType.TABLE && el.id);
  return tables.length === 1 ? (tables[0].id as string) : null;
}

function getActiveTable(): ActiveTable | null {
  const editor = getEditorInstance();
  if (!editor) return null;
  const ctx = editor.command.getRangeContext();
  if (!ctx?.isTable || ctx.trIndex == null || ctx.tdIndex == null) {
    toast(
      t('Coloca el cursor dentro de una tabla', 'Place the cursor inside a table'),
      undefined,
      'info'
    );
    return null;
  }
  const id = resolveTableId(editor);
  const live = id ? editor.command.getElementById({ id })[0] : null;
  const source = live || ctx.tableElement;
  if (!source) return null;
  const table = cloneElement(source);
  if (id) table.id = id;
  const range = editor.command.getRange();
  const cross = Boolean(range?.isCrossRowCol);
  const trA = cross ? (range.startTrIndex ?? ctx.trIndex) : ctx.trIndex;
  const trB = cross ? (range.endTrIndex ?? ctx.trIndex) : ctx.trIndex;
  const tdA = cross ? (range.startTdIndex ?? ctx.tdIndex) : ctx.tdIndex;
  const tdB = cross ? (range.endTdIndex ?? ctx.tdIndex) : ctx.tdIndex;
  return {
    table,
    trIndex: ctx.trIndex,
    tdIndex: ctx.tdIndex,
    trFrom: Math.min(trA, trB),
    trTo: Math.max(trA, trB),
    tdFrom: Math.min(tdA, tdB),
    tdTo: Math.max(tdA, tdB),
  };
}

/** Reescribe la tabla activa. `mutate` recibe una copia editable. */
function mutateTable(label: string, mutate: (a: ActiveTable) => Partial<IElement> | void): boolean {
  return safe(label, () => {
    const editor = getEditorInstance();
    const active = getActiveTable();
    if (!editor || !active) return;
    const id = active.table.id;
    if (!id) {
      toast(
        t('No se pudo identificar la tabla', 'Could not identify the table'),
        t('Inserta la tabla de nuevo e inténtalo otra vez.', 'Insert the table again and retry.'),
        'warning'
      );
      return;
    }
    const extra = mutate(active) || {};
    editor.command.executeUpdateElementById({
      id,
      properties: {
        trList: active.table.trList,
        colgroup: active.table.colgroup,
        ...extra,
      },
    });
  });
}

const cellText = (value: IElement[] | undefined): string =>
  (value || [])
    .map((e) => (typeof e.value === 'string' ? e.value : ''))
    .join('')
    .replace(/​/g, '')
    .trim();

function paintLook(table: IElement, look: TableLook, style: TableStyleId) {
  const pal = STYLE_PALETTE[style];
  const trs = table.trList || [];
  trs.forEach((tr, r) => {
    const isHeader = look.headerRow && r === 0;
    const isTotal = look.totalRow && r === trs.length - 1 && trs.length > 1;
    tr.tdList.forEach((td, c) => {
      const isFirst = look.firstColumn && c === 0;
      const isLast = look.lastColumn && c === tr.tdList.length - 1;
      let bg = '';
      if (isHeader || isTotal) bg = pal.hdr;
      else if (look.bandedRows && (r - (look.headerRow ? 1 : 0)) % 2 === 1) bg = pal.band;
      else if (look.bandedColumns && c % 2 === 1) bg = pal.band;
      if (bg && bg.toLowerCase() === '#ffffff') bg = '';
      if (bg) td.backgroundColor = bg;
      else delete td.backgroundColor;

      const bold = isHeader || isTotal || isFirst || isLast;
      const darkHeader = (isHeader || isTotal) && Boolean(pal.hdrText) && Boolean(bg);
      for (const el of td.value || []) {
        if (el.type && el.type !== ElementType.TEXT) continue;
        if (bold) el.bold = true;
        if (darkHeader) el.color = pal.hdrText;
        else if (el.color === '#ffffff') delete el.color;
      }
    });
  });
}

export const canvasTableOps = {
  /** Opciones de estilo (fila de encabezado, bandas, primera columna...). */
  look(look: TableLook): boolean {
    currentLook = { ...look };
    return mutateTable('look', ({ table }) => {
      paintLook(table, currentLook, currentStyle);
    });
  },

  /** Estilo predefinido completo. */
  style(style: TableStyleId): boolean {
    currentStyle = style;
    const pal = STYLE_PALETTE[style];
    return mutateTable('style', ({ table }) => {
      paintLook(table, currentLook, style);
      return {
        borderType: pal.noBorder ? TableBorder.EMPTY : TableBorder.ALL,
        borderColor: pal.border,
      };
    });
  },

  /** Bordes con color y grosor; soporta superior/inferior además de los presets nativos. */
  borders(
    type: 'all' | 'empty' | 'external' | 'internal' | 'dash' | 'top' | 'bottom',
    color: string,
    width: number
  ): boolean {
    return mutateTable('borders', ({ table }) => {
      const trs = table.trList || [];
      // Limpia bordes por celda previos (de top/bottom) cuando se vuelve a un preset global.
      trs.forEach((tr) => tr.tdList.forEach((td) => delete td.borderTypes));
      const px = Math.max(0.5, Math.round(width * 1.333 * 100) / 100);
      if (type === 'top' || type === 'bottom') {
        trs.forEach((tr, r) => {
          const edge = type === 'top' ? r === 0 : r === trs.length - 1;
          if (!edge) return;
          tr.tdList.forEach((td) => {
            td.borderTypes = [type === 'top' ? TdBorder.TOP : TdBorder.BOTTOM];
          });
        });
        return { borderType: TableBorder.EMPTY, borderColor: color, borderWidth: px };
      }
      const map: Record<string, TableBorder> = {
        all: TableBorder.ALL,
        empty: TableBorder.EMPTY,
        external: TableBorder.EXTERNAL,
        internal: TableBorder.INTERNAL,
        dash: TableBorder.DASH,
      };
      return {
        borderType: map[type] ?? TableBorder.ALL,
        borderColor: color,
        borderWidth: px,
      };
    });
  },

  rowHeight(px: number): boolean {
    return mutateTable('rowHeight', ({ table, trFrom, trTo }) => {
      const h = Math.max(16, Math.round(px));
      (table.trList || []).forEach((tr, r) => {
        if (r < trFrom || r > trTo) return;
        tr.height = h;
        tr.minHeight = h;
      });
    });
  },

  colWidth(px: number): boolean {
    return mutateTable('colWidth', ({ table, tdIndex, tdFrom, tdTo }) => {
      const cols = table.colgroup || [];
      if (!cols.length) return;
      const w = Math.max(30, Math.round(px));
      const trs = table.trList || [];
      const colOf = (idx: number): number => {
        const td = trs[0]?.tdList?.[idx];
        const ci = trs.find((r) => r.tdList[idx])?.tdList[idx]?.colIndex;
        return Math.min(cols.length - 1, ci ?? td?.colIndex ?? idx);
      };
      const from = colOf(Math.min(tdFrom, tdIndex));
      const to = colOf(Math.max(tdTo, tdIndex));
      for (let c = from; c <= to; c++) cols[c].width = w;
    });
  },

  distributeRows(): boolean {
    return mutateTable('distributeRows', ({ table }) => {
      const trs = table.trList || [];
      if (!trs.length) return;
      const avg = Math.round(trs.reduce((s, tr) => s + (tr.height || 0), 0) / trs.length);
      trs.forEach((tr) => {
        tr.height = avg;
        tr.minHeight = avg;
      });
    });
  },

  /** Los márgenes internos de celda son globales del documento en este motor. */
  cellMargins(top: number, right: number, bottom: number, left: number): boolean {
    return safe('cellMargins', () => {
      const editor = getEditorInstance();
      if (!editor) return;
      editor.command.executeUpdateOptions({
        table: { tdPadding: [top, right, bottom, left] },
      });
    });
  },

  sortByColumn(ascending: boolean): boolean {
    return mutateTable('sort', ({ table, tdIndex }) => {
      const trs = table.trList || [];
      const hasSpans = trs.some((tr) => tr.tdList.some((td) => td.rowspan > 1 || td.colspan > 1));
      if (hasSpans) {
        toast(
          t('No se puede ordenar', 'Cannot sort'),
          t('La tabla tiene celdas combinadas.', 'The table has merged cells.'),
          'warning'
        );
        return;
      }
      const start = currentLook.headerRow ? 1 : 0;
      const body = trs.slice(start);
      const key = (tr: (typeof trs)[number]) => cellText(tr.tdList[tdIndex]?.value);
      const num = (s: string) => Number(s.replace(/[^\d.,-]/g, '').replace(',', '.'));
      body.sort((a, b) => {
        const ka = key(a);
        const kb = key(b);
        const na = num(ka);
        const nb = num(kb);
        const bothNum = ka !== '' && kb !== '' && !Number.isNaN(na) && !Number.isNaN(nb);
        const cmp = bothNum ? na - nb : ka.localeCompare(kb, undefined, { sensitivity: 'base', numeric: true });
        return ascending ? cmp : -cmp;
      });
      table.trList = [...trs.slice(0, start), ...body];
    });
  },

  toggleRepeatHeader(): boolean {
    return mutateTable('repeatHeader', ({ table }) => {
      const first = table.trList?.[0];
      if (!first) return;
      first.pagingRepeat = !first.pagingRepeat;
      toast(
        first.pagingRepeat
          ? t('Encabezado repetido en cada página', 'Header repeats on each page')
          : t('Encabezado ya no se repite', 'Header no longer repeats'),
        undefined,
        'info'
      );
    });
  },

  align(align: 'left' | 'center' | 'right'): boolean {
    return mutateTable('tableAlign', ({ table }) => {
      const editor = getEditorInstance();
      if (!editor) return;
      const opt = editor.command.getOptions();
      const margins = opt.margins ?? [96, 96, 96, 96];
      const inner = (opt.width ?? 794) - (margins[1] ?? 96) - (margins[3] ?? 96);
      const tableW = (table.colgroup || []).reduce((s, c) => s + c.width, 0);
      const free = Math.max(0, inner - tableW);
      const tx = align === 'left' ? 0 : align === 'center' ? free / 2 : free;
      return { translateX: Math.round(tx) };
    });
  },

  convertToText(): boolean {
    return safe('convertToText', () => {
      const editor = getEditorInstance();
      const active = getActiveTable();
      if (!editor || !active) return;
      const lines = (active.table.trList || []).map((tr) =>
        tr.tdList.map((td) => cellText(td.value)).join('\t')
      );
      editor.command.executeDeleteTable();
      editor.command.executeInsertElementList([
        { type: ElementType.TEXT, value: lines.join('\n') + '\n' },
      ]);
      useDocumentStore.getState().setIsTableActive(false);
      useDocumentStore.getState().setActiveTab('inicio');
    });
  },

  /** El motor Canvas no puede dividir una tabla en dos sin mover el contenido siguiente. */
  splitTable(): boolean {
    toast(
      t('Dividir tabla no está disponible en este modo', 'Split table is not available in this mode'),
      t(
        'Usa «Dividir celdas» o inserta un párrafo entre dos tablas.',
        'Use "Split cells" or insert a paragraph between two tables.'
      ),
      'info'
    );
    return false;
  },
};
