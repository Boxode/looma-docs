import {
  ElementType,
  EditorZone,
  ListStyle,
  ListType,
  RowFlex,
  TableBorder,
  TitleLevel,
} from '@hufe921/canvas-editor';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { TextAlignment } from '@/modules/document/types';
import { ensureEditorRange, refreshCatalog, requireEditor, setTextFlag } from '../core/editorRef';
import { dispatchToRustSession } from '../core/rustSessionBridge';

export const paragraphAndStyleCommands = {
  alignment: (alignment: TextAlignment) => {
    if (dispatchToRustSession({ op: 'setAlign', align: alignment })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    let rowFlex = RowFlex.LEFT;
    if (alignment === 'center') rowFlex = RowFlex.CENTER;
    else if (alignment === 'right') rowFlex = RowFlex.RIGHT;
    else if (alignment === 'justify') rowFlex = RowFlex.ALIGNMENT;
    editor.command.executeRowFlex(rowFlex);
    useDocumentStore.getState().setFormatting({ alignment });
  },
  lineSpacing: (spacing: number) => {
    if (dispatchToRustSession({ op: 'setLineSpacing', multiple: spacing })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeRowMargin(spacing);
    useDocumentStore.getState().setFormatting({ lineSpacing: spacing });
  },
  spacingBefore: (pts: number) => {
    if (dispatchToRustSession({ op: 'setSpacing', before: pts })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeSpacingBefore(pts);
    useDocumentStore.getState().setFormatting({ spacingBefore: pts });
  },
  spacingAfter: (pts: number) => {
    if (dispatchToRustSession({ op: 'setSpacing', after: pts })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeSpacingAfter(pts);
    useDocumentStore.getState().setFormatting({ spacingAfter: pts });
  },
  list: (
    type: 'bullet' | 'ordered' | 'none',
    style?: 'disc' | 'circle' | 'square' | 'checkbox' | 'decimal'
  ) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const styleMap: Record<string, ListStyle> = {
      disc: ListStyle.DISC,
      circle: ListStyle.CIRCLE,
      square: ListStyle.SQUARE,
      checkbox: ListStyle.CHECKBOX,
      decimal: ListStyle.DECIMAL,
    };
    if (type === 'bullet') {
      const chosen = style ? styleMap[style] || ListStyle.DISC : ListStyle.DISC;
      editor.command.executeList(ListType.UL, chosen);
      useDocumentStore.getState().setFormatting({ listType: 'bullet', listStyle: style || 'disc' });
    } else if (type === 'ordered') {
      editor.command.executeList(ListType.OL, ListStyle.DECIMAL);
      useDocumentStore.getState().setFormatting({ listType: 'ordered', listStyle: 'decimal' });
    } else {
      editor.command.executeList(null);
      useDocumentStore.getState().setFormatting({ listType: 'none', listStyle: 'none' });
    }
  },
  indent: () => {
    if (dispatchToRustSession({ op: 'changeIndent', delta: 36 })) return;
    const editor = ensureEditorRange();
    editor?.command.executeInsertElementList([{ type: ElementType.TAB, value: '' }]);
  },
  outdent: () => {
    if (dispatchToRustSession({ op: 'changeIndent', delta: -36 })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    const surround = editor.command.getSurroundElementList({ length: 1 });
    if (surround && surround.length > 0 && surround[0].type === ElementType.TAB) {
      editor.command.executeBackspace();
    } else {
      editor.command.executeRowFlex(RowFlex.LEFT);
      useDocumentStore.getState().setFormatting({ alignment: 'left' });
    }
  },
  sortParagraphs: (direction: 'asc' | 'desc' = 'asc') => {
    const editor = requireEditor();
    if (!editor) return;
    const val = editor.command.getValue();
    const main = val?.data?.main || [];
    if (main.length === 0) return;

    const paragraphs: (typeof main)[] = [];
    let currentPara: typeof main = [];
    for (const el of main) {
      if (el.value === '\n') {
        paragraphs.push(currentPara);
        currentPara = [];
      } else {
        currentPara.push(el);
      }
    }
    if (currentPara.length > 0) {
      paragraphs.push(currentPara);
    }

    const nonEmpty = paragraphs.filter((p) =>
      p.some((el) => (el.value || '').replace(/\u200b/g, '').trim().length > 0)
    );
    if (nonEmpty.length <= 1) return;

    nonEmpty.sort((a, b) => {
      const textA = a.map((e) => e.value || '').join('').replace(/\u200b/g, '').trim();
      const textB = b.map((e) => e.value || '').join('').replace(/\u200b/g, '').trim();
      return direction === 'asc'
        ? textA.localeCompare(textB, 'es', { sensitivity: 'base' })
        : textB.localeCompare(textA, 'es', { sensitivity: 'base' });
    });

    const newMain: typeof main = [];
    nonEmpty.forEach((p, idx) => {
      newMain.push(...p);
      if (idx < nonEmpty.length - 1) {
        newMain.push({ value: '\n' });
      }
    });

    editor.command.executeSetValue({ main: newMain });
  },
  toggleFormattingMarks: () => {
    const editor = requireEditor();
    if (!editor) return;
    const current = Boolean(useDocumentStore.getState().formatting.showFormattingMarks);
    const next = !current;
    useDocumentStore.getState().setFormatting({ showFormattingMarks: next });
    editor.command.executeUpdateOptions({
      lineBreak: { disabled: !next, color: '#2F6BFF', lineWidth: 1.2 },
      whiteSpace: { disabled: !next, color: '#8a8886', radius: 1.2 },
    });
  },
  applyParagraphShading: (color: string) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const ctx = editor.command.getRangeContext();
    if (ctx?.isTable) {
      editor.command.executeTableTdBackgroundColor(color === 'transparent' ? '' : color);
    } else {
      editor.command.executeHighlight(color === 'transparent' ? null : color);
      useDocumentStore.getState().setFormatting({ highlight: color });
    }
  },
  applyParagraphBorder: (
    borderType: 'bottom' | 'top' | 'all' | 'external' | 'internal' | 'dash' | 'none'
  ) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const ctx = editor.command.getRangeContext();
    if (ctx?.isTable) {
      const map: Record<string, TableBorder> = {
        all: TableBorder.ALL,
        none: TableBorder.EMPTY,
        external: TableBorder.EXTERNAL,
        internal: TableBorder.INTERNAL,
        dash: TableBorder.DASH,
        bottom: TableBorder.EXTERNAL,
        top: TableBorder.EXTERNAL,
      };
      editor.command.executeTableBorderType(map[borderType] || TableBorder.ALL);
      return;
    }

    if (borderType === 'bottom' || borderType === 'top') {
      editor.command.executeSeparator([]);
    } else if (borderType === 'dash') {
      editor.command.executeSeparator([6, 4]);
    } else if (borderType === 'all' || borderType === 'external') {
      const selectedText = editor.command.getRangeText()?.trim() || 'Párrafo con borde';
      editor.command.executeInsertTable(1, 1);
      editor.command.executeTableBorderType(TableBorder.ALL);
      editor.command.executeInsertElementList([{ type: ElementType.TEXT, value: selectedText }]);
    }
  },
  setZone: (zone: 'header' | 'main' | 'footer') => {
    const editor = requireEditor();
    if (!editor) return;
    if (zone === 'header') {
      editor.command.executeUpdateOptions({ header: { disabled: false, top: 20 } });
    } else if (zone === 'footer') {
      editor.command.executeUpdateOptions({ footer: { disabled: false, bottom: 20 } });
    }
    const zoneMap: Record<string, EditorZone> = {
      header: EditorZone.HEADER,
      main: EditorZone.MAIN,
      footer: EditorZone.FOOTER,
    };
    editor.command.executeSetZone(zoneMap[zone] || EditorZone.MAIN);
  },
  setPageNumberFormat: (format: string | null, align: 'left' | 'center' | 'right' = 'right') => {
    const editor = requireEditor();
    if (!editor) return;
    if (!format) {
      editor.command.executeUpdateOptions({ pageNumber: { disabled: true } });
      return;
    }
    const flexMap = { left: RowFlex.LEFT, center: RowFlex.CENTER, right: RowFlex.RIGHT };
    editor.command.executeUpdateOptions({
      pageNumber: { disabled: false, format, rowFlex: flexMap[align] },
    });
  },
  applyQuickStyle: (styleId: string) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const cmd = editor.command;
    const store = useDocumentStore.getState();
    // Parte de un estado limpio para que aplicar un estilo nunca alterne formatos previos.
    setTextFlag(editor, 'bold', false);
    setTextFlag(editor, 'italic', false);
    setTextFlag(editor, 'strikeout', false);
    setTextFlag(editor, 'underline', false);

    switch (styleId) {
      case 'normal':
        cmd.executeTitle(null);
        cmd.executeFont('Arial');
        cmd.executeSize(12);
        cmd.executeColor('#000000');
        cmd.executeRowMargin(1.15);
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 12,
          bold: false,
          italic: false,
          color: '#000000',
          titleLevel: null,
        });
        break;
      case 'sin-espaciado':
        cmd.executeTitle(null);
        cmd.executeFont('Arial');
        cmd.executeSize(12);
        cmd.executeColor('#000000');
        cmd.executeRowMargin(1.0);
        cmd.executeSpacingBefore(0);
        cmd.executeSpacingAfter(0);
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 12,
          bold: false,
          italic: false,
          color: '#000000',
          lineSpacing: 1.0,
          spacingBefore: 0,
          spacingAfter: 0,
          titleLevel: 'no-space',
        });
        break;
      case 'titulo-1':
        cmd.executeTitle(TitleLevel.FIRST);
        cmd.executeFont('Arial');
        cmd.executeSize(20);
        cmd.executeColor('#2F6BFF');
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 20,
          bold: true,
          color: '#2F6BFF',
          titleLevel: 'first',
        });
        break;
      case 'titulo-2':
        cmd.executeTitle(TitleLevel.SECOND);
        cmd.executeFont('Arial');
        cmd.executeSize(16);
        cmd.executeColor('#2f5496');
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 16,
          bold: true,
          color: '#2f5496',
          titleLevel: 'second',
        });
        break;
      case 'titulo-3':
        cmd.executeTitle(TitleLevel.THIRD);
        cmd.executeFont('Arial');
        cmd.executeSize(14);
        cmd.executeColor('#1f3763');
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 14,
          bold: true,
          color: '#1f3763',
          titleLevel: 'third',
        });
        break;
      case 'titulo-4':
        cmd.executeTitle(TitleLevel.FOURTH);
        cmd.executeFont('Arial');
        cmd.executeSize(12);
        setTextFlag(editor, 'italic', true);
        cmd.executeColor('#2f5496');
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 12,
          bold: true,
          italic: true,
          color: '#2f5496',
          titleLevel: 'fourth',
        });
        break;
      case 'titulo-5':
        cmd.executeTitle(TitleLevel.FIFTH);
        cmd.executeFont('Arial');
        cmd.executeSize(11);
        cmd.executeColor('#1f3763');
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 11,
          bold: true,
          italic: false,
          color: '#1f3763',
          titleLevel: 'fifth',
        });
        break;
      case 'titulo-6':
        cmd.executeTitle(TitleLevel.SIXTH);
        cmd.executeFont('Arial');
        cmd.executeSize(11);
        setTextFlag(editor, 'italic', true);
        cmd.executeColor('#595959');
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 11,
          bold: false,
          italic: true,
          color: '#595959',
          titleLevel: 'sixth',
        });
        break;
      case 'enfasis-intenso':
        cmd.executeTitle(null);
        setTextFlag(editor, 'bold', true);
        setTextFlag(editor, 'italic', true);
        cmd.executeColor('#1d4ed8');
        store.setFormatting({ bold: true, italic: true, color: '#1d4ed8', titleLevel: 'intense-emphasis' });
        break;
      case 'fuerte':
        cmd.executeTitle(null);
        setTextFlag(editor, 'bold', true);
        cmd.executeColor('#0f172a');
        store.setFormatting({ bold: true, color: '#0f172a', titleLevel: 'strong' });
        break;
      case 'ref-sutil':
        cmd.executeTitle(null);
        cmd.executeSize(10);
        cmd.executeColor('#595959');
        store.setFormatting({ fontSize: 10, color: '#595959', titleLevel: 'subtle-ref' });
        break;
      case 'ref-intensa':
        cmd.executeTitle(null);
        cmd.executeSize(10);
        setTextFlag(editor, 'bold', true);
        cmd.executeColor('#2F6BFF');
        store.setFormatting({ fontSize: 10, bold: true, color: '#2F6BFF', titleLevel: 'intense-ref' });
        break;
      case 'titulo-libro':
        cmd.executeTitle(null);
        cmd.executeSize(12);
        setTextFlag(editor, 'bold', true);
        setTextFlag(editor, 'italic', true);
        cmd.executeColor('#0f172a');
        store.setFormatting({ fontSize: 12, bold: true, italic: true, color: '#0f172a', titleLevel: 'book-title' });
        break;
      case 'parrafo-lista':
        cmd.executeTitle(null);
        cmd.executeList(ListType.UL, ListStyle.DISC);
        store.setFormatting({ listType: 'bullet', listStyle: 'disc', titleLevel: 'list-para' });
        break;
      case 'titulo':
        cmd.executeTitle(TitleLevel.FIRST);
        cmd.executeFont('Arial');
        cmd.executeSize(28);
        cmd.executeColor('#000000');
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 28,
          bold: true,
          color: '#000000',
          titleLevel: 'title',
        });
        break;
      case 'subtitulo':
        cmd.executeTitle(TitleLevel.SECOND);
        cmd.executeFont('Arial');
        cmd.executeSize(14);
        cmd.executeColor('#595959');
        store.setFormatting({
          fontFamily: 'Arial',
          fontSize: 14,
          bold: false,
          italic: true,
          color: '#595959',
          titleLevel: 'subtitle',
        });
        break;
      case 'enfasis-sutil':
        cmd.executeTitle(null);
        setTextFlag(editor, 'italic', true);
        cmd.executeColor('#595959');
        store.setFormatting({ italic: true, color: '#595959', titleLevel: 'subtle' });
        break;
      case 'enfasis':
        cmd.executeTitle(null);
        setTextFlag(editor, 'italic', true);
        setTextFlag(editor, 'bold', true);
        cmd.executeColor('#2F6BFF');
        store.setFormatting({ italic: true, bold: true, color: '#2F6BFF', titleLevel: 'emphasis' });
        break;
      case 'cita':
        cmd.executeTitle(null);
        setTextFlag(editor, 'italic', true);
        cmd.executeColor('#404040');
        cmd.executeRowFlex(RowFlex.CENTER);
        store.setFormatting({ italic: true, color: '#404040', alignment: 'center', titleLevel: 'quote' });
        break;
      case 'cita-destacada':
        cmd.executeTitle(null);
        cmd.executeSize(14);
        setTextFlag(editor, 'italic', true);
        cmd.executeColor('#2F6BFF');
        cmd.executeRowFlex(RowFlex.CENTER);
        store.setFormatting({
          fontSize: 14,
          italic: true,
          color: '#2F6BFF',
          alignment: 'center',
          titleLevel: 'intense-quote',
        });
        break;
      default:
        break;
    }

    setTimeout(refreshCatalog, 100);
  },
};
