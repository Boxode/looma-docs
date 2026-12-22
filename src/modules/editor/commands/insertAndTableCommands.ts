import { ElementType, TableBorder, VerticalAlign } from '@hufe921/canvas-editor';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { ensureEditorRange, getEditorInstance, markTableInserted } from '../core/editorRef';
import { dispatchToRustSession } from '../core/rustSessionBridge';
import { canvasTableOps } from './canvasTableOps';
import {
  renderWordArtToSvgDataUrl,
  WordArtStyleId,
  WordArtWarpId,
} from '@/modules/drawing/services/wordArtRenderer';

export const insertAndTableCommands = {
  insertTable: (rows: number, cols: number) => {
    const safeRows = Math.max(1, Math.min(30, Math.round(rows)));
    const safeCols = Math.max(1, Math.min(12, Math.round(cols)));
    if (dispatchToRustSession({ op: 'insertTable', rows: safeRows, cols: safeCols })) {
      useDocumentStore.getState().setIsTableActive(true);
      useDocumentStore.getState().setActiveTab('tabla-diseno');
      return;
    }
    const editor = ensureEditorRange();
    if (!editor) return;

    // Si el cursor ya está dentro de una tabla, salir al final del documento e insertar un salto de párrafo
    // para que agregar múltiples tablas seguidas nunca quede bloqueado ni fusionado.
    const rangeCtx = editor.command.getRangeContext();
    if (rangeCtx?.isTable) {
      editor.command.executeFocus({ position: 'end' as never });
      editor.command.executeInsertElementList([{ type: ElementType.TEXT, value: '\n' }]);
    }

    editor.command.executeInsertTable(safeRows, safeCols);
    markTableInserted();
    useDocumentStore.getState().setIsTableActive(true);
    useDocumentStore.getState().setActiveTab('tabla-diseno');
  },
  insertTableTopRow: () => {
    if (dispatchToRustSession({ op: 'insertTableRow', below: false })) return;
    getEditorInstance()?.command.executeInsertTableTopRow();
  },
  insertTableBottomRow: () => {
    if (dispatchToRustSession({ op: 'insertTableRow', below: true })) return;
    getEditorInstance()?.command.executeInsertTableBottomRow();
  },
  insertTableLeftCol: () => {
    if (dispatchToRustSession({ op: 'insertTableCol', right: false })) return;
    getEditorInstance()?.command.executeInsertTableLeftCol();
  },
  insertTableRightCol: () => {
    if (dispatchToRustSession({ op: 'insertTableCol', right: true })) return;
    getEditorInstance()?.command.executeInsertTableRightCol();
  },
  deleteTableRow: () => {
    if (dispatchToRustSession({ op: 'deleteTableRow' })) return;
    getEditorInstance()?.command.executeDeleteTableRow();
  },
  deleteTableCol: () => {
    if (dispatchToRustSession({ op: 'deleteTableCol' })) return;
    getEditorInstance()?.command.executeDeleteTableCol();
  },
  deleteTable: () => {
    if (dispatchToRustSession({ op: 'deleteTable' })) {
      useDocumentStore.getState().setIsTableActive(false);
      useDocumentStore.getState().setActiveTab('inicio');
      return;
    }
    getEditorInstance()?.command.executeDeleteTable();
    useDocumentStore.getState().setIsTableActive(false);
    useDocumentStore.getState().setActiveTab('inicio');
  },
  mergeTableCell: () => {
    if (dispatchToRustSession({ op: 'mergeTableCell' })) return;
    ensureEditorRange()?.command.executeMergeTableCell();
  },
  unmergeTableCell: () => {
    if (dispatchToRustSession({ op: 'splitTableCell' })) return;
    ensureEditorRange()?.command.executeCancelMergeTableCell();
  },
  tableTdBgColor: (color: string) => {
    if (dispatchToRustSession({ op: 'setCellShading', color })) return;
    ensureEditorRange()?.command.executeTableTdBackgroundColor(color);
  },
  tableBorderType: (
    type: 'all' | 'empty' | 'external' | 'internal' | 'dash' | 'top' | 'bottom',
    color = '#94a3b8',
    width = 0.75
  ) => {
    const presetMap: Record<string, string> = {
      all: 'all',
      empty: 'none',
      external: 'outer',
      internal: 'inner',
      dash: 'dashed',
      top: 'top',
      bottom: 'bottom',
    };
    if (
      dispatchToRustSession({
        op: 'setTableBorders',
        preset: presetMap[type] || 'all',
        color,
        width,
        dashed: type === 'dash',
      })
    ) {
      return;
    }
    canvasTableOps.borders(type, color, width);
  },
  tableBorderColor: (color: string) => {
    if (
      dispatchToRustSession({
        op: 'setTableBorders',
        preset: 'all',
        color,
        width: 0.75,
        dashed: false,
      })
    ) {
      return;
    }
    getEditorInstance()?.command.executeTableBorderColor(color);
  },
  tableStylePreset: (style: 'grid' | 'looma' | 'dark' | 'minimal' | 'striped' | 'borderless') => {
    if (dispatchToRustSession({ op: 'applyTableStyle', style })) return;
    canvasTableOps.style(style);
  },
  tableLook: (look: {
    headerRow: boolean;
    totalRow: boolean;
    firstColumn: boolean;
    lastColumn: boolean;
    bandedRows: boolean;
    bandedColumns: boolean;
  }) => {
    if (
      dispatchToRustSession({
        op: 'setTableLook',
        header_row: look.headerRow,
        total_row: look.totalRow,
        first_column: look.firstColumn,
        last_column: look.lastColumn,
        banded_rows: look.bandedRows,
        banded_columns: look.bandedColumns,
      })
    )
      return;
    canvasTableOps.look(look);
  },
  tableRowHeightCm: (cm: number) => {
    if (dispatchToRustSession({ op: 'setTableRowHeight', height_px: Math.round(cm * 37.795) })) return;
    canvasTableOps.rowHeight(cm * 37.795);
  },
  tableColWidthCm: (cm: number) => {
    if (dispatchToRustSession({ op: 'setTableColWidth', width_px: Math.round(cm * 37.795) })) return;
    canvasTableOps.colWidth(cm * 37.795);
  },
  tableDistributeRows: () => {
    if (dispatchToRustSession({ op: 'distributeTableRows' })) return;
    canvasTableOps.distributeRows();
  },
  tableSplitTable: () => {
    if (dispatchToRustSession({ op: 'splitTable' })) return;
    canvasTableOps.splitTable();
  },
  tableCellMargins: (top: number, right: number, bottom: number, left: number) => {
    if (dispatchToRustSession({ op: 'setCellMargins', top, right, bottom, left })) return;
    canvasTableOps.cellMargins(top, right, bottom, left);
  },
  tableSortByCol: (ascending: boolean) => {
    if (dispatchToRustSession({ op: 'sortTableByCol', ascending })) return;
    canvasTableOps.sortByColumn(ascending);
  },
  tableToggleRepeatHeader: () => {
    if (dispatchToRustSession({ op: 'toggleRepeatHeaderRow' })) return;
    canvasTableOps.toggleRepeatHeader();
  },
  tableConvertToText: () => {
    if (dispatchToRustSession({ op: 'convertTableToText' })) {
      useDocumentStore.getState().setIsTableActive(false);
      useDocumentStore.getState().setActiveTab('inicio');
      return;
    }
    canvasTableOps.convertToText();
  },
  tableAlign: (align: 'left' | 'center' | 'right') => {
    if (dispatchToRustSession({ op: 'setTableAlign', align })) return;
    canvasTableOps.align(align);
  },
  tableVerticalAlign: (align: 'top' | 'middle' | 'bottom') => {
    const vAlign = align === 'middle' ? 'center' : align;
    if (dispatchToRustSession({ op: 'setCellVAlign', v_align: vAlign })) return;
    const editor = getEditorInstance();
    if (!editor) return;
    const map: Record<string, VerticalAlign> = {
      top: VerticalAlign.TOP,
      middle: VerticalAlign.MIDDLE,
      bottom: VerticalAlign.BOTTOM,
    };
    editor.command.executeTableTdVerticalAlign(map[align] || VerticalAlign.TOP);
  },
  tableCellAlignment: (
    vAlign: 'top' | 'middle' | 'bottom',
    hAlign: 'left' | 'center' | 'right'
  ) => {
    const rustV = vAlign === 'middle' ? 'center' : vAlign;
    const dispatchedV = dispatchToRustSession({ op: 'setCellVAlign', v_align: rustV });
    const dispatchedH = dispatchToRustSession({ op: 'setAlign', align: hAlign });
    if (dispatchedV || dispatchedH) return;
    insertAndTableCommands.tableVerticalAlign(vAlign);
    const editor = getEditorInstance();
    if (editor) {
      const flexMap = { left: 'left', center: 'center', right: 'right' } as const;
      editor.command.executeRowFlex(flexMap[hAlign] as never);
    }
  },
  tableDistributeCols: () => {
    if (dispatchToRustSession({ op: 'distributeTableCols' })) return;
    getEditorInstance()?.command.executeTableAutoFitToPage();
  },
  tableAutoFitContent: () => ensureEditorRange()?.command.executeTableAutoFitToContent(),
  tableAutoFitPage: () => {
    if (dispatchToRustSession({ op: 'distributeTableCols' })) return;
    getEditorInstance()?.command.executeTableAutoFitToPage();
  },

  insertImage: (base64: string, width?: number, height?: number) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    if (width && height) {
      editor.command.executeImage({ value: base64, width, height });
      return;
    }
    const img = new Image();
    img.onload = () => {
      const maxWidth = 520;
      let w = img.naturalWidth || 320;
      let h = img.naturalHeight || 220;
      if (w > maxWidth) {
        const ratio = maxWidth / w;
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      const active = ensureEditorRange();
      active?.command.executeImage({ value: base64, width: w, height: h });
    };
    img.src = base64;
  },
  insertSeparator: (dashed = false) => {
    const editor = ensureEditorRange();
    editor?.command.executeSeparator(dashed ? [6, 4] : []);
  },
  insertDateTime: (format: 'full' | 'short' | 'time' | 'iso' = 'full') => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const locale = useDocumentStore.getState().uiLanguage === 'en' ? 'en-US' : 'es-MX';
    const now = new Date();
    let formatted = '';
    if (format === 'short') {
      formatted = now.toLocaleDateString(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } else if (format === 'time') {
      formatted = now.toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
      });
    } else if (format === 'iso') {
      formatted = now.toISOString().slice(0, 10);
    } else {
      formatted = now.toLocaleDateString(locale, {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
    }
    editor.command.executeInsertElementList([{ type: ElementType.TEXT, value: formatted }]);
  },
  insertBlankPage: () => {
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeInsertElementList([
      { type: ElementType.PAGE_BREAK, value: '' },
      { type: ElementType.TEXT, value: '\n' },
    ]);
  },
  insertBookmark: (name: string) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeInsertElementList([
      {
        type: ElementType.TEXT,
        value: ` 🔖 [${name}] `,
        color: '#2F6BFF',
        bold: true,
        size: 10,
      },
    ]);
  },
  insertCrossReference: (refType: string, target: string) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeInsertElementList([
      {
        type: ElementType.TEXT,
        value: ` (véase ${refType}: «${target}») `,
        color: '#2F6BFF',
        italic: true,
      },
    ]);
  },
  insertWordArt: (
    text: string,
    styleId: WordArtStyleId = 'gradient',
    warp: WordArtWarpId = 'plain'
  ) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const { dataUrl, width, height } = renderWordArtToSvgDataUrl(text, styleId, warp);
    editor.command.executeImage({ value: dataUrl, width, height });
  },
  insertDropCap: (letter: string, inMargin = false) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const char = (letter.trim()[0] || 'L').toUpperCase();
    editor.command.executeInsertElementList([
      {
        type: ElementType.TEXT,
        value: inMargin ? `${char}  ` : `${char} `,
        size: 36,
        bold: true,
        color: '#2F6BFF',
      },
    ]);
  },
  insertSignatureLine: (name: string, role: string) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeInsertElementList([
      { type: ElementType.TEXT, value: '\n\n________________________________________\n', color: '#334155' },
      { type: ElementType.TEXT, value: `${name}\n`, bold: true, size: 11, color: '#0F172A' },
      { type: ElementType.TEXT, value: `${role}\n\n`, italic: true, size: 10, color: '#64748B' },
    ]);
  },
  insertEquation: (expression: string) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeInsertElementList([
      {
        type: ElementType.TEXT,
        value: `  ${expression}  `,
        font: 'Cambria Math',
        italic: true,
        size: 14,
        color: '#1E293B',
      },
    ]);
  },
  insertQuickPart: (label: string, content: string) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeInsertElementList([
      { type: ElementType.TEXT, value: `${label}: `, bold: true, color: '#2F6BFF' },
      { type: ElementType.TEXT, value: `${content}\n`, color: '#1E293B' },
    ]);
  },
  insertSymbol: (symbol: string) => {
    const editor = ensureEditorRange();
    editor?.command.executeInsertElementList([{ type: ElementType.TEXT, value: symbol }]);
  },
  insertHyperlink: (text: string, url: string) => {
    const editor = ensureEditorRange();
    editor?.command.executeHyperlink({
      url,
      valueList: text.split('').map((char) => ({ value: char, size: 11 })),
    });
  },
  insertFootnote: (noteText: string, kind: 'foot' | 'end' = 'foot') => {
    const editor = ensureEditorRange();
    if (!editor) return;
    // Numeración continua según los marcadores [n] que ya existen en el documento.
    const main = editor.command.getValue()?.data?.main ?? [];
    let last = 0;
    for (const el of main) {
      // getValue() fusiona superíndices contiguos ("[1][2]"), por eso se buscan todos los marcadores.
      if (el.type !== ElementType.SUPERSCRIPT) continue;
      for (const m of (el.value ?? '').matchAll(/\[(\d+)\]/g)) last = Math.max(last, Number(m[1]));
    }
    const num = last + 1;
    const marker = { type: ElementType.SUPERSCRIPT, value: `[${num}]`, color: '#2F6BFF', bold: true };

    if (kind === 'foot') {
      editor.command.executeInsertElementList([
        marker,
        {
          type: ElementType.TEXT,
          value: ` (Nota ${num}: ${noteText}) `,
          size: 9,
          italic: true,
          color: '#595959',
        },
      ]);
      return;
    }

    // Nota al final: marcador en el cursor y la nota se agrega al cierre del documento.
    editor.command.executeInsertElementList([marker]);
    const after = editor.command.getRange();
    const resume = after ? after.endIndex : -1;
    const hasHeading = main.some((el) => (el.value ?? '').includes('Notas al final'));
    editor.command.executeFocus({ position: 'end' as never });
    const block: Array<Record<string, unknown>> = [];
    if (!hasHeading) {
      block.push({ type: ElementType.TEXT, value: '\n\nNotas al final\n', bold: true, size: 12, color: '#2F6BFF' });
    } else {
      block.push({ type: ElementType.TEXT, value: '\n' });
    }
    block.push({ type: ElementType.TEXT, value: `[${num}] ${noteText}`, size: 10, color: '#334155' });
    editor.command.executeInsertElementList(block as never);
    if (resume >= 0) editor.command.executeSetRange(resume, resume);
  },
  insertCoverPage: (
    title = 'TÍTULO DEL DOCUMENTO',
    subtitle = 'Subtítulo del informe o proyecto',
    author = 'Autor'
  ) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const formattedDate = new Date().toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    editor.command.executeInsertElementList([
      { type: ElementType.TEXT, value: '\n\n\n\n\n' },
      { type: ElementType.TEXT, value: `${title.toUpperCase()}\n`, size: 32, bold: true, color: '#2F6BFF' },
      { type: ElementType.TEXT, value: `${subtitle}\n\n\n\n\n\n\n\n\n\n`, size: 16, italic: true, color: '#595959' },
      { type: ElementType.TEXT, value: `Preparado por: ${author}\n`, size: 12, bold: true },
      { type: ElementType.TEXT, value: `Fecha: ${formattedDate}\n\n`, size: 11, color: '#7f7f7f' },
      { type: ElementType.PAGE_BREAK, value: '' },
    ]);
  },
  insertTextBox: (content = 'Escribe aquí el texto destacado o cita enmarcada...') => {
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeInsertTable(1, 1);
    editor.command.executeTableTdBackgroundColor('#f3f6fa');
    editor.command.executeTableBorderColor('#2F6BFF');
    editor.command.executeInsertElementList([
      { type: ElementType.TEXT, value: content, italic: true, color: '#1f2937' },
    ]);
  },
  insertCitation: (author = 'Autor', year = '2025', page = '') => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const citationText = page ? `(${author}, ${year}, p. ${page})` : `(${author}, ${year})`;
    editor.command.executeInsertElementList([
      { type: ElementType.TEXT, value: citationText, italic: false, bold: false, color: '#2f5496' },
    ]);
  },
};
