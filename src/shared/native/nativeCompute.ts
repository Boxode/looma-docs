import { invoke } from '@tauri-apps/api/core';

export interface NativeDocumentStats {
  wordCount: number;
  charCount: number;
  charCountNoSpaces: number;
  paragraphCount: number;
  lineCount: number;
  readingMinutes: number;
}

export interface NativeSpellcheckWord {
  word: string;
  startIndex: number;
  endIndex: number;
  tableId?: string;
  tableIndex?: number;
  trIndex?: number;
  tdIndex?: number;
}

export interface NativeSpellcheckIssue {
  id: string;
  word: string;
  suggestion: string;
  reason: string;
  startIndex: number;
  endIndex: number;
  tableId?: string;
  tableIndex?: number;
  trIndex?: number;
  tdIndex?: number;
}

export type NativePaintFill =
  | { kind: 'solid'; color: string; opacity: number }
  | {
      kind: 'linearGradient';
      angle_deg: number;
      stops: Array<{ offset: number; color: string; opacity: number }>;
    };

export interface NativePaintStroke {
  color: string;
  width: number;
  opacity: number;
}

export type NativeDisplayItem =
  | {
      type: 'rect';
      x: number;
      y: number;
      w: number;
      h: number;
      rx: number;
      fill?: NativePaintFill | null;
      stroke?: NativePaintStroke | null;
      transform?: string | null;
    }
  | {
      type: 'ellipse';
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      fill?: NativePaintFill | null;
      stroke?: NativePaintStroke | null;
      transform?: string | null;
    }
  | {
      type: 'path';
      d: string;
      fill?: NativePaintFill | null;
      stroke?: NativePaintStroke | null;
      transform?: string | null;
    }
  | {
      type: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      width: number;
      dash?: string | null;
    }
  | {
      type: 'image';
      x: number;
      y: number;
      w: number;
      h: number;
      data_url: string;
      transform?: string | null;
    }
  | {
      type: 'text';
      x: number;
      y: number;
      text: string;
      font: string;
      size: number;
      bold: boolean;
      italic: boolean;
      underline: boolean;
      strikeout?: boolean;
      color: string;
      highlight?: string | null;
      max_w?: number | null;
    };

export type NativeRegionKind = 'paragraph' | 'tableCell' | 'textBox' | 'header' | 'footer';

export interface NativeEditableRegion {
  id: string;
  kind: NativeRegionKind;
  x: number;
  y: number;
  w: number;
  h: number;
  padTop: number;
  padRight: number;
  padBottom: number;
  padLeft: number;
  vAlign: 'top' | 'center' | 'bottom';
  align: 'left' | 'center' | 'right' | 'justify';
  font: string;
  size: number;
  bold: boolean;
  italic: boolean;
  color: string;
  lineHeight: number;
  text: string;
  tableId?: number;
  rowIdx?: number;
  colIdx?: number;
}

export interface NativeProofMark {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'spelling' | 'grammar';
  word: string;
  suggestion: string;
  reason: string;
}

export interface NativeDisplayPage {
  pageIndex: number;
  width: number;
  height: number;
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
  headerZoneY: number;
  footerZoneY: number;
  behind: NativeDisplayItem[];
  content: NativeDisplayItem[];
  front: NativeDisplayItem[];
  regions: NativeEditableRegion[];
  proofMarks?: NativeProofMark[];
}

export interface NativeLayoutResult {
  pages: NativeDisplayPage[];
  usedFonts: string[];
  wordCount: number;
  charCount: number;
  paperSize: string;
}

export interface SystemPrinterInfo {
  id: string;
  name: string;
  driver: string;
  port: string;
  isDefault: boolean;
  isOnline: boolean;
  isVirtual: boolean;
  status: string;
}

export type NativeEditZone = 'body' | 'header' | 'footer';

export interface NativeCaretFormatting {
  font: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  color: string;
  align: 'left' | 'center' | 'right' | 'justify';
  inTable: boolean;
}

export interface NativeCaretVisual {
  pageIndex: number;
  x: number;
  y: number;
  height: number;
  zone: NativeEditZone;
  activeCellRect?: { x: number; y: number; w: number; h: number } | null;
  canUndo: boolean;
  canRedo: boolean;
  formatting?: NativeCaretFormatting;
}

export interface NativeSessionSnapshot {
  layout: NativeLayoutResult;
  caret: NativeCaretVisual;
}

export type NativeEditOp =
  | { op: 'insertText'; text: string }
  | { op: 'backspace' }
  | { op: 'delete' }
  | { op: 'enter' }
  | { op: 'tab' }
  | { op: 'shiftTab' }
  | { op: 'moveLeft' }
  | { op: 'moveRight' }
  | { op: 'home' }
  | { op: 'end' }
  | { op: 'exitHeaderFooter' }
  | { op: 'undo' }
  | { op: 'redo' }
  | { op: 'refreshLayout' }
  | { op: 'replaceAllWords'; word: string; replacement: string }
  | { op: 'replaceWord'; word: string; replacement: string }
  | { op: 'replaceFonts'; fonts: string[]; fallback: string }
  | { op: 'toggleBold' }
  | { op: 'toggleItalic' }
  | { op: 'toggleUnderline' }
  | { op: 'toggleStrike' }
  | { op: 'setFont'; font: string }
  | { op: 'setSize'; size: number }
  | { op: 'setColor'; color: string }
  | { op: 'setAlign'; align: string }
  | { op: 'setLineSpacing'; multiple: number }
  | { op: 'clearFormat' }
  | { op: 'setSpacing'; before?: number; after?: number }
  | { op: 'changeIndent'; delta: number }
  | { op: 'setHighlight'; color: string | null }
  | { op: 'toggleVertAlign'; sup: boolean }
  | { op: 'insertTable'; rows: number; cols: number }
  | { op: 'insertTableRow'; below: boolean }
  | { op: 'insertTableCol'; right: boolean }
  | { op: 'deleteTableRow' }
  | { op: 'deleteTableCol' }
  | { op: 'deleteTable' }
  | { op: 'mergeTableCell' }
  | { op: 'splitTableCell' }
  | { op: 'setCellShading'; color: string }
  | { op: 'setCellVAlign'; v_align: 'top' | 'center' | 'bottom' }
  | { op: 'setTableBorders'; preset: string; color: string; width: number; dashed: boolean }
  | { op: 'applyTableStyle'; style: string }
  | {
      op: 'setTableLook';
      header_row: boolean;
      total_row: boolean;
      first_column: boolean;
      last_column: boolean;
      banded_rows: boolean;
      banded_columns: boolean;
    }
  | { op: 'setTableRowHeight'; height_px: number }
  | { op: 'setTableColWidth'; width_px: number }
  | { op: 'distributeTableRows' }
  | { op: 'distributeTableCols' }
  | { op: 'splitTable' }
  | { op: 'setCellMargins'; top: number; right: number; bottom: number; left: number }
  | { op: 'sortTableByCol'; ascending: boolean }
  | { op: 'toggleRepeatHeaderRow' }
  | { op: 'convertTableToText' }
  | { op: 'setTableAlign'; align: 'left' | 'center' | 'right' }
  | { op: 'setPageSize'; width: number; height: number }
  | { op: 'setMargins'; top: number; right: number; bottom: number; left: number }
  | { op: 'setColumns'; count: number };

export const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && Boolean((window as any).__TAURI_INTERNALS__);

function analyzeDocumentFallback(text: string): NativeDocumentStats {
  let wordCount = 0;
  let charCount = text.length;
  let charCountNoSpaces = 0;
  let paragraphCount = 0;
  let lineCount = 0;
  let inWord = false;
  let lineHasContent = false;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 10) {
      lineCount += 1;
      if (lineHasContent) {
        paragraphCount += 1;
        lineHasContent = false;
      }
      inWord = false;
    } else if (code === 32 || code === 9 || code === 13 || code === 160) {
      inWord = false;
    } else {
      charCountNoSpaces += 1;
      lineHasContent = true;
      if (!inWord) {
        wordCount += 1;
        inWord = true;
      }
    }
  }

  if (lineHasContent) {
    paragraphCount += 1;
    lineCount += 1;
  } else if (lineCount === 0 && charCount > 0) {
    lineCount = 1;
  }

  return {
    wordCount,
    charCount,
    charCountNoSpaces,
    paragraphCount: Math.max(wordCount > 0 ? 1 : 0, paragraphCount),
    lineCount: Math.max(wordCount > 0 ? 1 : 0, lineCount),
    readingMinutes: wordCount === 0 ? 0 : Math.ceil(wordCount / 220),
    };
}

/**
 * Puente de cómputo nativo en Rust (Tauri v2) con fallback transparente en navegador.
 */
export const nativeCompute = {
  async analyzeDocument(text: string): Promise<NativeDocumentStats> {
    if (isTauriRuntime()) {
      try {
        return await invoke<NativeDocumentStats>('count_words_rust', { text });
      } catch {
        // Fallback silencioso a JS si IPC no responde
      }
    }
    return analyzeDocumentFallback(text);
  },

  /** Sugerencia de diccionario bajo demanda (puede tardar cientos de ms; se cachea en Rust). */
  async suggestWord(word: string): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<string>('spellcheck_suggest', { word });
    } catch {
      return null;
    }
  },

  /** Varias sugerencias ordenadas (motor propio en Rust). */
  async suggestWords(word: string, prev?: string): Promise<string[] | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<string[]>('spellcheck_suggest_many', { word, prev: prev ?? null });
    } catch {
      return null;
    }
  },

  async spellcheckWords(
    words: NativeSpellcheckWord[],
    ignored: string[]
  ): Promise<NativeSpellcheckIssue[] | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<NativeSpellcheckIssue[]>('spellcheck_words_rust', {
        words,
        ignored,
      });
    } catch {
      return null;
    }
  },

  /**
   * Motor nativo Rust de Looma Docs (arquitectura de 5 capas inspirada en WordCraft):
   * Parsea y maqueta cualquier .docx en una Display List 2D exacta por página.
   */
  async renderDocxNative(base64Content: string): Promise<NativeLayoutResult | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<NativeLayoutResult>('render_docx_native_rust', {
        base64Content,
      });
    } catch {
      return null;
    }
  },

  /**
   * Obtiene todas las fuentes tipográficas instaladas en la computadora del usuario.
   * En escritorio usa Rust nativo; en navegador intenta la API Local Font Access si existe.
   */
  async listSystemFonts(): Promise<string[]> {
    if (isTauriRuntime()) {
      try {
        return await invoke<string[]>('list_system_fonts_rust');
      } catch {
        return [];
      }
    }
    try {
      const w = window as unknown as {
        queryLocalFonts?: () => Promise<Array<{ family: string }>>;
      };
      if (typeof w.queryLocalFonts === 'function') {
        const fonts = await w.queryLocalFonts();
        return Array.from(new Set(fonts.map((f) => f.family).filter(Boolean))).sort((a, b) =>
          a.localeCompare(b)
        );
      }
    } catch {
      // Permiso denegado o API no disponible en navegador
    }
    return [];
  },

  async listSystemPrinters(): Promise<SystemPrinterInfo[]> {
    if (!isTauriRuntime()) return [];
    try {
      return await invoke<SystemPrinterInfo[]>('list_system_printers');
    } catch {
      return [];
    }
  },

  async openPrinterProperties(printerName: string): Promise<boolean> {
    if (!isTauriRuntime()) return false;
    try {
      await invoke('open_printer_properties', { printerName });
      return true;
    } catch {
      return false;
    }
  },

  async sessionOpenDocx(base64Content: string): Promise<NativeSessionSnapshot | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<NativeSessionSnapshot>('session_open_docx', { base64Content });
    } catch {
      return null;
    }
  },

  /**
   * Revisión ortográfica incremental: Rust revisa solo `pages` (las que se ven) y mantiene `window`
   * revisado en las siguientes ediciones. Devuelve las marcas página por página.
   */
  async sessionProofPages(
    window: number[],
    pages: number[]
  ): Promise<{ pageIndex: number; marks: NativeProofMark[] }[] | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<{ pageIndex: number; marks: NativeProofMark[] }[]>('session_proof_pages', {
        window,
        pages,
      });
    } catch {
      return null;
    }
  },

  /** Escaneo de páginas para la lista del panel de ortografía (no cambia el estado de la sesión). */
  async sessionProofScan(
    pages: number[]
  ): Promise<{ pageIndex: number; marks: NativeProofMark[] }[] | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<{ pageIndex: number; marks: NativeProofMark[] }[]>('session_proof_scan', { pages });
    } catch {
      return null;
    }
  },

  async sessionClick(
    pageIndex: number,
    x: number,
    y: number,
    doubleClick = false
  ): Promise<NativeSessionSnapshot | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<NativeSessionSnapshot>('session_click', {
        pageIndex,
        x,
        y,
        doubleClick,
      });
    } catch {
      return null;
    }
  },

  async sessionEdit(op: NativeEditOp): Promise<NativeSessionSnapshot | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<NativeSessionSnapshot>('session_edit', { op });
    } catch {
      return null;
    }
  },

  async sessionSaveDocx(): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    try {
      return await invoke<string>('session_save_docx');
    } catch {
      return null;
    }
  },

  async addToDictionary(word: string): Promise<string[]> {
    if (!isTauriRuntime()) return [];
    try {
      return await invoke<string[]>('spellcheck_add_to_dictionary', { word });
    } catch {
      return [];
    }
  },

  async ignoreSpellWord(word: string): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      await invoke('spellcheck_ignore_word', { word });
    } catch {
      // ignore
    }
  },
};
