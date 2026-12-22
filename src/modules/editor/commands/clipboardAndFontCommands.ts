import { ElementType, TextDecorationStyle } from '@hufe921/canvas-editor';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { ensureEditorRange, extractActiveDocumentText, setTextFlag } from '../core/editorRef';
import { dispatchToRustSession } from '../core/rustSessionBridge';

type CaseMode = 'sentence' | 'lower' | 'upper' | 'capitalize' | 'toggle';

const transformCaseString = (text: string, mode: CaseMode): string => {
  if (mode === 'lower') return text.toLowerCase();
  if (mode === 'upper') return text.toUpperCase();
  if (mode === 'capitalize') {
    return text.toLowerCase().replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
  }
  if (mode === 'sentence') {
    return text.toLowerCase().replace(/(^\s*\S|[.!?]\s+\S)/g, (letter) => letter.toUpperCase());
  }
  return text
    .split('')
    .map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()))
    .join('');
};

export const clipboardAndFontCommands = {
  cut: () => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const selected = editor.command.getRangeText() || '';
    editor.command.executeCut();
    if (selected && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(selected).catch(() => {});
    }
  },
  copy: () => {
    const editor = ensureEditorRange();
    if (!editor) {
      const text = window.getSelection()?.toString() || extractActiveDocumentText();
      if (text && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      return;
    }
    const selected = editor.command.getRangeText() || '';
    editor.command.executeCopy();
    if (selected && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(selected).catch(() => {});
    }
  },
  paste: async () => {
    const editor = ensureEditorRange();
    if (!editor) return;
    try {
      editor.command.executePaste();
    } catch {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          editor.command.executeInsertElementList([{ type: ElementType.TEXT, value: text }]);
        }
      } catch {
        // Ignorar si el portapapeles no tiene permisos
      }
    }
  },
  pastePlainText: async () => {
    const editor = ensureEditorRange();
    if (!editor) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        editor.command.executeInsertElementList([
          {
            type: ElementType.TEXT,
            value: text,
          },
        ]);
      }
    } catch {
      editor.command.executePaste({ isPlainText: true });
    }
  },
  selectAll: () => {
    const editor = ensureEditorRange();
    editor?.command.executeSelectAll();
  },
  painter: (isDblclick = false) => {
    const editor = ensureEditorRange();
    editor?.command.executePainter({ isDblclick });
  },
  clearFormat: () => {
    if (dispatchToRustSession({ op: 'clearFormat' })) return;
    const editor = ensureEditorRange();
    editor?.command.executeFormat();
    editor?.command.executeTitle(null);
  },

  bold: () => {
    if (dispatchToRustSession({ op: 'toggleBold' })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeBold();
    const cur = useDocumentStore.getState().formatting.bold;
    useDocumentStore.getState().setFormatting({ bold: !cur });
  },
  italic: () => {
    if (dispatchToRustSession({ op: 'toggleItalic' })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeItalic();
    const cur = useDocumentStore.getState().formatting.italic;
    useDocumentStore.getState().setFormatting({ italic: !cur });
  },
  underline: (style?: 'solid' | 'double' | 'dashed' | 'dotted' | 'wavy' | 'none') => {
    if (dispatchToRustSession({ op: 'toggleUnderline' })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    if (!style) {
      editor.command.executeUnderline();
      return;
    }
    const styleMap: Record<string, TextDecorationStyle> = {
      solid: TextDecorationStyle.SOLID,
      double: TextDecorationStyle.DOUBLE,
      dashed: TextDecorationStyle.DASHED,
      dotted: TextDecorationStyle.DOTTED,
      wavy: TextDecorationStyle.WAVY,
    };
    if (style === 'none') {
      const isCurrentlyUnderlined = useDocumentStore.getState().formatting.underline;
      if (isCurrentlyUnderlined) {
        editor.command.executeUnderline();
      }
      useDocumentStore.getState().setFormatting({ underline: false, underlineStyle: 'none' });
      return;
    }
    editor.command.executeUnderline({ style: styleMap[style] || TextDecorationStyle.SOLID });
    useDocumentStore.getState().setFormatting({ underline: true, underlineStyle: style });
  },
  strikeout: () => {
    if (dispatchToRustSession({ op: 'toggleStrike' })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeStrikeout();
    const cur = useDocumentStore.getState().formatting.strike;
    useDocumentStore.getState().setFormatting({ strike: !cur });
  },
  superscript: () => {
    if (dispatchToRustSession({ op: 'toggleVertAlign', sup: true })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    const range = editor.command.getRange();
    if (range && range.startIndex !== range.endIndex) {
      editor.command.executeSuperscript();
    } else {
      const current = useDocumentStore.getState().formatting.superscript;
      useDocumentStore.getState().setFormatting({ superscript: !current, subscript: false });
      editor.command.executeInsertElementList([
        {
          type: !current ? ElementType.SUPERSCRIPT : ElementType.TEXT,
          value: '²',
        },
      ]);
    }
  },
  subscript: () => {
    if (dispatchToRustSession({ op: 'toggleVertAlign', sup: false })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    const range = editor.command.getRange();
    if (range && range.startIndex !== range.endIndex) {
      editor.command.executeSubscript();
    } else {
      const current = useDocumentStore.getState().formatting.subscript;
      useDocumentStore.getState().setFormatting({ subscript: !current, superscript: false });
      editor.command.executeInsertElementList([
        {
          type: !current ? ElementType.SUBSCRIPT : ElementType.TEXT,
          value: '₂',
        },
      ]);
    }
  },
  font: (fontFamily: string) => {
    const cleanFont = fontFamily.replace(' (Cuerpo)', '').replace(' (Títulos)', '');
    if (dispatchToRustSession({ op: 'setFont', font: cleanFont })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeFont(cleanFont);
    useDocumentStore.getState().setFormatting({ fontFamily });
  },
  size: (fontSize: number) => {
    const bounded = Math.max(6, Math.min(96, Math.round(fontSize)));
    if (dispatchToRustSession({ op: 'setSize', size: bounded })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeSize(bounded);
    useDocumentStore.getState().setFormatting({ fontSize: bounded });
  },
  sizeAdd: () => {
    const cur = useDocumentStore.getState().formatting.fontSize;
    if (dispatchToRustSession({ op: 'setSize', size: Math.min(96, cur + 2) })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeSizeAdd();
    useDocumentStore.getState().setFormatting({ fontSize: Math.min(96, cur + 2) });
  },
  sizeMinus: () => {
    const cur = useDocumentStore.getState().formatting.fontSize;
    if (dispatchToRustSession({ op: 'setSize', size: Math.max(6, cur - 2) })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeSizeMinus();
    useDocumentStore.getState().setFormatting({ fontSize: Math.max(6, cur - 2) });
  },
  color: (hexColor: string) => {
    if (dispatchToRustSession({ op: 'setColor', color: hexColor })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeColor(hexColor);
    useDocumentStore.getState().setFormatting({ color: hexColor });
  },
  highlight: (hexColor: string) => {
    if (dispatchToRustSession({ op: 'setHighlight', color: hexColor === 'transparent' ? null : hexColor })) return;
    const editor = ensureEditorRange();
    if (!editor) return;
    editor.command.executeHighlight(hexColor === 'transparent' ? null : hexColor);
    useDocumentStore.getState().setFormatting({ highlight: hexColor });
  },
  changeCase: (mode: CaseMode) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const ctx = editor.command.getRangeContext();
    const elements = ctx?.selectionElementList;

    if (!elements || elements.length === 0) {
      const para = editor.command.getRangeParagraph();
      if (!para || para.length === 0) return;
      const fullText = para.map((el) => el.value || '').join('');
      if (!fullText.trim()) return;
      editor.command.executeSearch(fullText);
      editor.command.executeReplace(transformCaseString(fullText, mode));
      editor.command.executeSearch(null);
      return;
    }

    const fullText = elements.map((el) => el.value || '').join('');
    const transformed = transformCaseString(fullText, mode);
    let charIdx = 0;
    const updatedElements = elements.map((el) => {
      const len = (el.value || '').length;
      const newVal = transformed.slice(charIdx, charIdx + len);
      charIdx += len;
      return { ...el, value: newVal };
    });

    editor.command.executeInsertElementList(updatedElements, { isReplace: true });
  },
  applyTextEffect: (effectId: string) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const cmd = editor.command;
    const store = useDocumentStore.getState();

    switch (effectId) {
      case 'shadow-blue':
      case 'office-shadow':
        cmd.executeColor('#2F6BFF');
        setTextFlag(editor, 'bold', true);
        store.setFormatting({ color: '#2F6BFF', bold: true });
        break;
      case 'glow-gold':
      case 'gold-glow':
        cmd.executeColor('#b45309');
        cmd.executeHighlight('#fef3c7');
        setTextFlag(editor, 'bold', true);
        store.setFormatting({ color: '#b45309', highlight: '#fef3c7', bold: true });
        break;
      case 'reflection-cyan':
      case 'cyan-reflection':
        cmd.executeColor('#0369a1');
        setTextFlag(editor, 'underline', false);
        cmd.executeUnderline({ style: TextDecorationStyle.WAVY });
        store.setFormatting({ color: '#0369a1', underline: true, underlineStyle: 'wavy' });
        break;
      case 'outline-coral':
      case 'coral-outline':
        cmd.executeColor('#be123c');
        cmd.executeHighlight('#ffe4e6');
        setTextFlag(editor, 'bold', true);
        store.setFormatting({ color: '#be123c', highlight: '#ffe4e6', bold: true });
        break;
      case 'badge-emerald':
      case 'emerald-badge':
        cmd.executeColor('#047857');
        cmd.executeHighlight('#d1fae5');
        setTextFlag(editor, 'bold', true);
        store.setFormatting({ color: '#047857', highlight: '#d1fae5', bold: true });
        break;
      case 'royal-purple':
        cmd.executeColor('#6d28d9');
        setTextFlag(editor, 'underline', false);
        cmd.executeUnderline({ style: TextDecorationStyle.DOUBLE });
        setTextFlag(editor, 'bold', true);
        store.setFormatting({
          color: '#6d28d9',
          underline: true,
          underlineStyle: 'double',
          bold: true,
        });
        break;
      case 'clear':
      case 'clear-effects':
        cmd.executeColor('#000000');
        cmd.executeHighlight(null);
        setTextFlag(editor, 'bold', false);
        setTextFlag(editor, 'underline', false);
        store.setFormatting({ color: '#000000', highlight: 'transparent' });
        break;
      default:
        break;
    }
  },
};
