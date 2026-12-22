import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  HeightRule,
  ImageRun,
  Packer,
  PageBreak,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign as DocxVerticalAlign,
  WidthType,
} from 'docx';
import {
  ElementType,
  IElement,
  ListType,
  RowFlex,
  TableBorder,
  TdBorder,
  TitleLevel,
  VerticalAlign,
} from '@hufe921/canvas-editor';
import { getEditorInstance } from '@/modules/editor/core/editorRef';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';

function cleanHex(color?: string): string | undefined {
  if (!color || color === 'transparent') return undefined;
  const hex = color.replace('#', '').trim();
  if (/^[0-9A-Fa-f]{6}$/.test(hex)) return hex.toUpperCase();
  if (/^[0-9A-Fa-f]{3}$/.test(hex)) {
    return hex
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase();
  }
  return undefined;
}

function detectImageType(dataUrl: string): 'png' | 'jpg' | 'gif' | 'bmp' {
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return 'jpg';
  }
  if (dataUrl.startsWith('data:image/gif')) {
    return 'gif';
  }
  if (dataUrl.startsWith('data:image/bmp')) {
    return 'bmp';
  }
  return 'png';
}

function mapAlignment(rowFlex?: RowFlex) {
  switch (rowFlex) {
    case RowFlex.CENTER:
      return AlignmentType.CENTER;
    case RowFlex.RIGHT:
      return AlignmentType.RIGHT;
    case RowFlex.ALIGNMENT:
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

function mapHeading(level?: TitleLevel) {
  switch (level) {
    case TitleLevel.FIRST:
      return HeadingLevel.HEADING_1;
    case TitleLevel.SECOND:
      return HeadingLevel.HEADING_2;
    case TitleLevel.THIRD:
      return HeadingLevel.HEADING_3;
    case TitleLevel.FOURTH:
      return HeadingLevel.HEADING_4;
    case TitleLevel.FIFTH:
      return HeadingLevel.HEADING_5;
    case TitleLevel.SIXTH:
      return HeadingLevel.HEADING_6;
    default:
      return undefined;
  }
}

function base64DataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function createTextRunFromElement(el: IElement, textValue: string): TextRun {
  return new TextRun({
    text: textValue,
    font: el.font || 'Calibri',
    size: (el.size || 11) * 2, // OpenXML usa medios puntos (half-points)
    bold: Boolean(el.bold),
    italics: Boolean(el.italic),
    underline: el.underline ? { type: UnderlineType.SINGLE } : undefined,
    strike: Boolean(el.strikeout),
    superScript: el.type === ElementType.SUPERSCRIPT,
    subScript: el.type === ElementType.SUBSCRIPT,
    color: cleanHex(el.color),
    shading:
      el.highlight && el.highlight !== 'transparent'
        ? {
            type: ShadingType.CLEAR,
            fill: cleanHex(el.highlight) || 'FFFF00',
          }
        : undefined,
  });
}


const PX_TO_TWIPS = 15;

type DocxBorder = { style: (typeof BorderStyle)[keyof typeof BorderStyle]; size: number; color: string };

/** Bordes de una celda según el tipo de borde de la tabla y los bordes propios de la celda. */
function buildCellBorders(
  table: IElement,
  td: NonNullable<IElement['trList']>[number]['tdList'][number],
  row: number,
  rowCount: number,
  col: number,
  colEnd: number,
  colCount: number
) {
  const color = cleanHex(table.borderColor) || 'BFBFBF';
  // canvas-editor mide el grosor en px; Word en octavos de punto (1 px = 0.75 pt = 6/8 pt).
  const size = Math.max(2, Math.min(96, Math.round((table.borderWidth ?? 1) * 6)));
  const none: DocxBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const line: DocxBorder = {
    style: table.borderType === TableBorder.DASH ? BorderStyle.DASHED : BorderStyle.SINGLE,
    size,
    color,
  };
  const own = td.borderTypes;
  if (own && own.length > 0) {
    return {
      top: own.includes(TdBorder.TOP) ? line : none,
      bottom: own.includes(TdBorder.BOTTOM) ? line : none,
      left: own.includes(TdBorder.LEFT) ? line : none,
      right: own.includes(TdBorder.RIGHT) ? line : none,
    };
  }
  const isTop = row === 0;
  const isBottom = row === rowCount - 1;
  const isLeft = col === 0;
  const isRight = colEnd >= colCount;
  switch (table.borderType) {
    case TableBorder.EMPTY:
      return { top: none, bottom: none, left: none, right: none };
    case TableBorder.EXTERNAL:
      return {
        top: isTop ? line : none,
        bottom: isBottom ? line : none,
        left: isLeft ? line : none,
        right: isRight ? line : none,
      };
    case TableBorder.INTERNAL:
      return {
        top: isTop ? none : line,
        bottom: isBottom ? none : line,
        left: isLeft ? none : line,
        right: isRight ? none : line,
      };
    default:
      return { top: line, bottom: line, left: line, right: line };
  }
}

function mapVerticalAlign(v?: VerticalAlign) {
  if (v === VerticalAlign.MIDDLE) return DocxVerticalAlign.CENTER;
  if (v === VerticalAlign.BOTTOM) return DocxVerticalAlign.BOTTOM;
  return DocxVerticalAlign.TOP;
}

/** Convierte una tabla de canvas-editor conservando anchos, bordes, alturas y alineaciones. */
function buildDocxTable(
  el: IElement,
  convertChildren: (value: IElement[]) => (Paragraph | Table)[]
): Table {
  const trList = el.trList || [];
  const colgroup = el.colgroup || [];
  const colCount = Math.max(colgroup.length, ...trList.map((tr) => tr.tdList.reduce((n, td) => n + Math.max(1, td.colspan || 1), 0)), 1);
  const colWidthsTw = Array.from({ length: colCount }, (_, i) =>
    Math.max(300, Math.round((colgroup[i]?.width ?? 100) * PX_TO_TWIPS))
  );
  const totalTw = colWidthsTw.reduce((a, b) => a + b, 0);

  const rows = trList.map((tr, rIdx) => {
    let col = 0;
    const cells = tr.tdList.map((td) => {
      const span = Math.max(1, td.colspan || 1);
      const start = td.colIndex ?? col;
      col = start + span;
      const widthTw = colWidthsTw.slice(start, start + span).reduce((a, b) => a + b, 0) || 1500;
      const children = convertChildren(td.value || []);
      return new TableCell({
        children: children.length > 0 ? children : [new Paragraph({ children: [new TextRun('')] })],
        columnSpan: span > 1 ? span : undefined,
        rowSpan: (td.rowspan || 1) > 1 ? td.rowspan : undefined,
        width: { size: widthTw, type: WidthType.DXA },
        verticalAlign: mapVerticalAlign(td.verticalAlign),
        shading: td.backgroundColor
          ? { type: ShadingType.CLEAR, fill: cleanHex(td.backgroundColor) || 'FFFFFF', color: 'auto' }
          : undefined,
        borders: buildCellBorders(el, td, rIdx, trList.length, start, start + span, colCount),
      });
    });
    const heightPx = tr.minHeight ?? tr.height;
    return new TableRow({
      children: cells,
      tableHeader: Boolean(tr.pagingRepeat),
      cantSplit: true,
      height: heightPx
        ? { value: Math.round(heightPx * PX_TO_TWIPS), rule: HeightRule.ATLEAST }
        : undefined,
    });
  });

  // Alineación de la tabla a partir del desplazamiento horizontal que usa canvas-editor.
  let alignment: (typeof AlignmentType)[keyof typeof AlignmentType] | undefined;
  const tx = el.translateX ?? 0;
  if (tx > 0) {
    const { pageSetup } = useDocumentStore.getState();
    const inner =
      (pageSetup.width ?? 794) - (pageSetup.margins?.left ?? 96) - (pageSetup.margins?.right ?? 96);
    const free = Math.max(0, inner - totalTw / PX_TO_TWIPS);
    alignment = Math.abs(tx - free / 2) <= Math.abs(tx - free) ? AlignmentType.CENTER : AlignmentType.RIGHT;
  }

  return new Table({
    rows,
    columnWidths: colWidthsTw,
    width: { size: totalTw, type: WidthType.DXA },
    alignment,
  });
}

/**
 * Convierte una lista de IElement en nodos de párrafo y tabla de docx
 */
function convertElementsToDocxChildren(elements: IElement[]): (Paragraph | Table)[] {
  const result: (Paragraph | Table)[] = [];
  let currentRuns: (TextRun | ImageRun | PageBreak)[] = [];
  let currentRowFlex: RowFlex | undefined = undefined;
  let currentHeading: TitleLevel | undefined = undefined;
  let currentRowMargin: number | undefined = undefined;

  const flushParagraph = (bulletLevel?: number) => {
    result.push(
      new Paragraph({
        children: currentRuns.length > 0 ? currentRuns : [new TextRun({ text: '' })],
        alignment: mapAlignment(currentRowFlex),
        heading: mapHeading(currentHeading),
        bullet: bulletLevel !== undefined ? { level: bulletLevel } : undefined,
        spacing: {
          line: currentRowMargin ? Math.round(currentRowMargin * 240) : 276,
          after: 120,
        },
      })
    );
    currentRuns = [];
    currentRowFlex = undefined;
    currentHeading = undefined;
    currentRowMargin = undefined;
  };

  for (const el of elements) {
    if (el.rowFlex) currentRowFlex = el.rowFlex;
    if (el.rowMargin) currentRowMargin = el.rowMargin;

    // 1. Tablas
    if (el.type === ElementType.TABLE && el.trList) {
      if (currentRuns.length > 0) flushParagraph();

      result.push(buildDocxTable(el, convertElementsToDocxChildren));
      continue;
    }

    // 2. Títulos con jerarquía (ElementType.TITLE)
    if (el.type === ElementType.TITLE && el.valueList) {
      if (currentRuns.length > 0) flushParagraph();
      currentHeading = el.level;
      for (const child of el.valueList) {
        if (child.rowFlex) currentRowFlex = child.rowFlex;
        const parts = (child.value || '').split('\n');
        parts.forEach((part, idx) => {
          if (part.length > 0) {
            currentRuns.push(createTextRunFromElement(child, part));
          }
          if (idx < parts.length - 1) {
            flushParagraph();
          }
        });
      }
      if (currentRuns.length > 0) flushParagraph();
      continue;
    }

    // 3. Listas con viñetas o numeradas (ElementType.LIST)
    if (el.type === ElementType.LIST && el.valueList) {
      if (currentRuns.length > 0) flushParagraph();
      const isOrdered = el.listType === ListType.OL;
      let itemIndex = 1;
      for (const child of el.valueList) {
        const parts = (child.value || '').split('\n');
        parts.forEach((part, idx) => {
          if (part.length > 0) {
            const prefix = isOrdered && currentRuns.length === 0 ? `${itemIndex}. ` : '';
            currentRuns.push(createTextRunFromElement(child, prefix + part));
          }
          if (idx < parts.length - 1) {
            flushParagraph(isOrdered ? undefined : 0);
            itemIndex++;
          }
        });
      }
      if (currentRuns.length > 0) {
        flushParagraph(isOrdered ? undefined : 0);
      }
      continue;
    }

    // 4. Hipervínculos
    if (el.type === ElementType.HYPERLINK && el.valueList) {
      const linkText = el.valueList.map((v) => v.value).join('');
      currentRuns.push(
        new TextRun({
          text: linkText,
          color: '185ABD',
          underline: { type: UnderlineType.SINGLE },
        })
      );
      continue;
    }

    // 5. Imágenes
    if (el.type === ElementType.IMAGE && el.value) {
      const imgBytes = base64DataUrlToUint8Array(el.value);
      if (imgBytes) {
        currentRuns.push(
          new ImageRun({
            data: imgBytes,
            type: detectImageType(el.value),
            transformation: {
              width: el.width || 320,
              height: el.height || 220,
            },
          })
        );
      }
      continue;
    }

    // 6. Saltos de página
    if (el.type === ElementType.PAGE_BREAK) {
      currentRuns.push(new PageBreak());
      flushParagraph();
      continue;
    }

    // 7. Líneas divisorias horizontales
    if (el.type === ElementType.SEPARATOR) {
      if (currentRuns.length > 0) flushParagraph();
      result.push(
        new Paragraph({
          border: {
            bottom: {
              color: 'A6A6A6',
              space: 1,
              style: BorderStyle.SINGLE,
              size: 6,
            },
          },
          spacing: { after: 120 },
        })
      );
      continue;
    }

    // 8. Tabulaciones
    if (el.type === ElementType.TAB) {
      currentRuns.push(new TextRun({ text: '\t' }));
      continue;
    }

    // 9. Texto estándar, superíndice, subíndice y fecha
    if (el.level) currentHeading = el.level;
    const rawValue = el.value || '';
    const lines = rawValue.split('\n');
    lines.forEach((lineText, idx) => {
      if (lineText.length > 0) {
        currentRuns.push(createTextRunFromElement(el, lineText));
      }
      if (idx < lines.length - 1) {
        flushParagraph();
      }
    });
  }

  if (currentRuns.length > 0) {
    flushParagraph();
  }

  return result;
}

export const docxExporter = {
  /**
   * Genera un archivo binario .docx real compatible con Microsoft Word
   */
  async exportToDocx(): Promise<{ blob: Blob; base64: string }> {
    const editor = getEditorInstance();
    if (!editor) {
      throw new Error('El motor del editor no está inicializado.');
    }

    const editorVal = editor.command.getValue();
    const { pageSetup } = useDocumentStore.getState();

    const mainElements = editorVal.data.main || [];
    const children = convertElementsToDocxChildren(mainElements);

    // Encabezado y pie: solo se escriben si tienen texto real.
    const hasText = (els: IElement[] | undefined) =>
      (els || []).some((e) => (e.value || '').replace(/[\n\u200b\s]/g, '').length > 0);
    const toParas = (els: IElement[]) => {
      const kids = convertElementsToDocxChildren(els).filter((c) => c instanceof Paragraph) as Paragraph[];
      return kids.length > 0 ? kids : [new Paragraph({ children: [new TextRun('')] })];
    };
    const headerEls = editorVal.data.header as IElement[] | undefined;
    const footerEls = editorVal.data.footer as IElement[] | undefined;
    const headers = hasText(headerEls) ? { default: new Header({ children: toParas(headerEls!) }) } : undefined;
    const footers = hasText(footerEls) ? { default: new Footer({ children: toParas(footerEls!) }) } : undefined;

    // Conversión de márgenes (px a twips: 1 pulgada = 96px = 1440 twips -> 1px = 15 twips)
    const pxToTwips = (px: number) => Math.round(px * 15);

    const doc = new Document({
      creator: 'Looma Docs Desktop',
      title: useDocumentStore.getState().metadata.title,
      description: 'Documento generado con Looma Docs (100% Offline)',
      sections: [
        {
          properties: {
            page: {
              size: {
                orientation:
                  pageSetup.orientation === 'landscape'
                    ? PageOrientation.LANDSCAPE
                    : PageOrientation.PORTRAIT,
              },
              margin: {
                top: pxToTwips(pageSetup.margins.top),
                right: pxToTwips(pageSetup.margins.right),
                bottom: pxToTwips(pageSetup.margins.bottom),
                left: pxToTwips(pageSetup.margins.left),
              },
            },
          },
          ...(headers ? { headers } : {}),
          ...(footers ? { footers } : {}),
          children:
            children.length > 0
              ? children
              : [new Paragraph({ children: [new TextRun('')] })],
        },
      ],
    });

    const [blob, base64] = await Promise.all([
      Packer.toBlob(doc),
      Packer.toBase64String(doc),
    ]);

    return { blob, base64 };
  },

  /**
   * Exporta el documento en formato nativo .looma (JSON con fidelidad 100% exacta del lienzo)
   */
  exportToLoomaJson(): { jsonString: string; base64: string } {
    const editor = getEditorInstance();
    if (!editor) {
      throw new Error('El motor del editor no está inicializado.');
    }
    const editorVal = editor.command.getValue();
    const { pageSetup, metadata } = useDocumentStore.getState();
    const payload = {
      format: 'looma-docs-v1',
      exportedAt: new Date().toISOString(),
      metadata,
      pageSetup,
      editorData: editorVal.data,
    };
    const jsonString = JSON.stringify(payload, null, 2);
    const base64 = btoa(unescape(encodeURIComponent(jsonString)));
    return { jsonString, base64 };
  },
};
