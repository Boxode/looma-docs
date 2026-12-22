import { EditorMode, ElementType, PaperDirection } from '@hufe921/canvas-editor';
import { invoke } from '@tauri-apps/api/core';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { CatalogHeadingItem } from '@/modules/document/types';
import {
  ensureEditorRange,
  extractActiveDocumentText,
  getEditorInstance,
  refreshCatalog,
  requireEditor,
} from '../core/editorRef';
import { dispatchToRustSession } from '../core/rustSessionBridge';

let speechSynth: SpeechSynthesis | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let speechRecognizer: any = null;
let mailMergeTemplateSnapshot: any[] | null = null;

export const pageAndReviewCommands = {
  setWatermark: (text: string | null) => {
    const editor = requireEditor();
    if (!editor) return;
    if (!text) {
      editor.command.executeDeleteWatermark();
    } else {
      editor.command.executeAddWatermark({
        data: text,
        color: '#c8c6c4',
        opacity: 0.35,
        size: 72,
        font: 'Arial',
      });
    }
  },
  setPageColor: (color: string) => {
    const editor = requireEditor();
    if (!editor) return;
    useDocumentStore.getState().setPageSetup({ backgroundColor: color });
    editor.command.executeUpdateOptions({ background: { color } });
  },
  setPageBorder: (enabled: boolean, color = '#2F6BFF') => {
    const editor = requireEditor();
    if (!editor) return;
    useDocumentStore.getState().setPageSetup({ hasPageBorder: enabled, pageBorderColor: color });
    editor.command.executeUpdateOptions({
      pageBorder: { disabled: !enabled, color, lineWidth: 2 },
    });
  },
  setLineNumbers: (enabled: boolean) => {
    const editor = requireEditor();
    if (!editor) return;
    useDocumentStore.getState().setPageSetup({ hasLineNumbers: enabled });
    editor.command.executeUpdateOptions({ lineNumber: { disabled: !enabled } });
  },
  pageBreak: () => {
    const editor = ensureEditorRange();
    editor?.command.executePageBreak();
  },

  insertTableOfContents: async () => {
    const editor = ensureEditorRange();
    if (!editor) return;
    const catalog = await editor.command.getCatalog();
    await refreshCatalog();

    if (!catalog || catalog.length === 0) {
      editor.command.executeInsertElementList([
        { type: ElementType.TEXT, value: 'TABLA DE CONTENIDO\n', size: 16, bold: true, color: '#2F6BFF' },
        { type: ElementType.TEXT, value: '1. Introducción .................................................................................................. Pág. 1\n', size: 11, bold: true },
        { type: ElementType.TEXT, value: '   1.1. Desarrollo del tema ................................................................................ Pág. 1\n', size: 11 },
        { type: ElementType.TEXT, value: '2. Conclusiones .................................................................................................. Pág. 1\n\n', size: 11, bold: true },
      ]);
      return;
    }

    const elements: {
      type: ElementType;
      value: string;
      size?: number;
      bold?: boolean;
      color?: string;
    }[] = [{ type: ElementType.TEXT, value: 'TABLA DE CONTENIDO\n', size: 16, bold: true, color: '#2F6BFF' }];

    const flattenCatalog = (items: CatalogHeadingItem[], depth = 0) => {
      for (const item of items) {
        const indent = '    '.repeat(depth);
        const cleanName = item.name.trim() || 'Sección sin título';
        const dotsCount = Math.max(8, 65 - cleanName.length - depth * 4);
        elements.push({
          type: ElementType.TEXT,
          value: `${indent}${cleanName} ${'.'.repeat(dotsCount)} Pág. ${item.pageNo}\n`,
          size: depth === 0 ? 11 : 10,
          bold: depth === 0,
          color: depth === 0 ? '#1f2937' : '#4b5563',
        });
        if (item.subCatalog && item.subCatalog.length > 0) {
          flattenCatalog(item.subCatalog, depth + 1);
        }
      }
    };

    flattenCatalog(catalog as CatalogHeadingItem[]);
    elements.push({ type: ElementType.TEXT, value: '\n' });
    editor.command.executeInsertElementList(elements);
  },

  locationCatalog: (titleId: string) => getEditorInstance()?.command.executeLocationCatalog(titleId),

  search: (keyword: string): { index: number; count: number } | null => {
    const editor = getEditorInstance();
    if (!editor) return null;
    if (!keyword.trim()) {
      editor.command.executeSearch(null);
      return null;
    }
    editor.command.executeSearch(keyword);
    return editor.command.getSearchNavigateInfo();
  },
  searchNext: (): { index: number; count: number } | null => {
    const editor = getEditorInstance();
    if (!editor) return null;
    editor.command.executeSearchNavigateNext();
    return editor.command.getSearchNavigateInfo();
  },
  searchPrev: (): { index: number; count: number } | null => {
    const editor = getEditorInstance();
    if (!editor) return null;
    editor.command.executeSearchNavigatePre();
    return editor.command.getSearchNavigateInfo();
  },
  replaceAll: (replacement: string) => getEditorInstance()?.command.executeReplace(replacement),

  createComment: (commentText: string, author?: string) => {
    const editor = requireEditor();
    if (!editor) return;
    const resolvedAuthor = author || useDocumentStore.getState().authorName || 'Autor Local';
    const quote = editor.command.getRangeText()?.trim() || 'Párrafo seleccionado';
    const groupId = editor.command.executeSetGroup() || `grp_${Date.now()}`;
    useDocumentStore.getState().addComment({
      id: `cmt_${Date.now()}`,
      groupId,
      author: resolvedAuthor,
      text: commentText,
      quote: quote.slice(0, 80),
      createdAt: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
      resolved: false,
    });
    useDocumentStore.getState().openNavigationTab('comments');
  },
  focusComment: (groupId: string) => getEditorInstance()?.command.executeLocationGroup(groupId),
  deleteCommentGroup: (id: string, groupId: string) => {
    getEditorInstance()?.command.executeDeleteGroup(groupId);
    useDocumentStore.getState().removeComment(id);
  },
  toggleTrackChanges: () => {
    const editor = requireEditor();
    if (!editor) return;
    editor.command.executeToggleTrace();
    const current = useDocumentStore.getState().isTrackChangesActive;
    useDocumentStore.getState().setIsTrackChangesActive(!current);
  },

  toggleDictation: () => {
    const store = useDocumentStore.getState();
    const isEn = store.uiLanguage === 'en';
    const toast = (type: 'info' | 'warning' | 'error', title: string, description?: string) =>
      useToastStore.getState().showToast({ type, title, description });

    // Detener una sesión activa.
    if (store.isDictating) {
      try {
        speechRecognizer?.stop();
      } catch {
        // ya detenido
      }
      speechRecognizer = null;
      store.setIsDictating(false);
      return;
    }

    /** Inserta el texto reconocido en el motor activo (Canvas o sesión nativa Rust). */
    const insertDictated = (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      if (dispatchToRustSession({ op: 'insertText', text: text + ' ' })) return;
      getEditorInstance()?.command.executeInsertElementList([
        { type: ElementType.TEXT, value: text + ' ' },
      ]);
    };

    /**
     * WebView2 (Tauri en Windows) no trae el servicio de voz de Chrome: la Web Speech API existe
     * pero falla con «network». En ese caso se usa el dictado del sistema (Win + H), que escribe
     * directamente en el editor enfocado.
     */
    const startSystemDictation = async () => {
      try {
        getEditorInstance()?.command.executeFocus({ isMoveCursorToVisible: false });
        await invoke('start_system_dictation');
        toast(
          'info',
          isEn ? 'System voice typing opened' : 'Dictado del sistema abierto',
          isEn
            ? 'Speak now: the text is typed where your cursor is. Press Win + H to stop.'
            : 'Habla ahora: el texto se escribe donde está el cursor. Pulsa Win + H para detenerlo.'
        );
      } catch (err) {
        toast(
          'warning',
          isEn ? 'Dictation unavailable' : 'Dictado no disponible',
          typeof err === 'string'
            ? err
            : isEn
              ? 'Voice recognition is not available on this system.'
              : 'El reconocimiento de voz no está disponible en este sistema.'
        );
      }
    };

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const isTauri = Boolean((window as any).__TAURI_INTERNALS__);

    if (!SpeechRecognition) {
      void startSystemDictation();
      return;
    }

    try {
      const recognizer = new SpeechRecognition();
      speechRecognizer = recognizer;
      recognizer.lang = isEn ? 'en-US' : 'es-MX';
      recognizer.continuous = true;
      recognizer.interimResults = false;

      recognizer.onstart = () => useDocumentStore.getState().setIsDictating(true);
      recognizer.onresult = (event: any) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) insertDictated(event.results[i][0].transcript);
        }
      };
      recognizer.onerror = (event: any) => {
        useDocumentStore.getState().setIsDictating(false);
        const code = String(event?.error || '');
        if (code === 'no-speech' || code === 'aborted') return;
        if (code === 'not-allowed' && !isTauri) {
          toast(
            'warning',
            isEn ? 'Microphone blocked' : 'Micrófono bloqueado',
            isEn
              ? 'Allow microphone access for this app and try again.'
              : 'Permite el acceso al micrófono para esta aplicación e inténtalo de nuevo.'
          );
          return;
        }
        if (code === 'audio-capture') {
          toast(
            'warning',
            isEn ? 'No microphone found' : 'No se encontró micrófono',
            isEn ? 'Connect a microphone and try again.' : 'Conecta un micrófono e inténtalo de nuevo.'
          );
          return;
        }
        // network / service-not-allowed / language-not-supported → dictado nativo del sistema.
        void startSystemDictation();
      };
      recognizer.onend = () => {
        useDocumentStore.getState().setIsDictating(false);
        if (speechRecognizer === recognizer) speechRecognizer = null;
      };
      recognizer.start();
    } catch {
      useDocumentStore.getState().setIsDictating(false);
      void startSystemDictation();
    }
  },

  readAloud: () => {
    if (!('speechSynthesis' in window)) {
      useToastStore.getState().showToast({
        type: 'warning',
        title: 'Lectura no disponible',
        description: 'El entorno actual no soporta síntesis de voz.',
      });
      return;
    }

    speechSynth = window.speechSynthesis;
    if (speechSynth.speaking) {
      speechSynth.cancel();
      useDocumentStore.getState().setIsSpeaking(false);
      return;
    }

    const fullText = extractActiveDocumentText();
    if (!fullText) {
      useToastStore.getState().showToast({
        type: 'info',
        title: 'Documento vacío',
        description: 'Escribe contenido para reproducirlo con Lector Inmersivo.',
      });
      return;
    }

    activeUtterance = new SpeechSynthesisUtterance(fullText);
    activeUtterance.lang = useDocumentStore.getState().uiLanguage === 'en' ? 'en-US' : 'es-MX';
    activeUtterance.rate = 1.0;
    activeUtterance.onstart = () => useDocumentStore.getState().setIsSpeaking(true);
    activeUtterance.onend = () => useDocumentStore.getState().setIsSpeaking(false);
    activeUtterance.onerror = () => useDocumentStore.getState().setIsSpeaking(false);
    speechSynth.speak(activeUtterance);
  },

  stopReadAloud: () => {
    if (speechSynth) {
      speechSynth.cancel();
      useDocumentStore.getState().setIsSpeaking(false);
    }
  },

  insertMailMergeField: (fieldName: string) => {
    const editor = ensureEditorRange();
    if (!editor) return;
    mailMergeTemplateSnapshot = null;
    editor.command.executeInsertElementList([
      { type: ElementType.TEXT, value: `«${fieldName}»`, bold: true, color: '#2F6BFF' },
    ]);
  },

  previewMailMergeRecord: (index: number) => {
    const editor = getEditorInstance();
    if (!editor) return;
    const store = useDocumentStore.getState();
    const records = store.mailMergeRecords;
    if (!records || records.length === 0) return;

    // Guardar copia intacta de la plantilla con «Campos» antes del primer reemplazo
    if (!mailMergeTemplateSnapshot) {
      const val = editor.command.getValue();
      mailMergeTemplateSnapshot = JSON.parse(JSON.stringify(val?.data?.main || []));
    } else {
      // Restaurar la plantilla original antes de aplicar el nuevo registro
      editor.command.executeSetValue({
        main: JSON.parse(JSON.stringify(mailMergeTemplateSnapshot)),
      });
    }

    const rec = records[index] || records[0];
    store.setCurrentMailRecordIndex(index);
    store.setIsMailPreviewActive(true);

    Object.keys(rec).forEach((field) => {
      editor.command.executeSearch(`«${field}»`);
      editor.command.executeReplace(rec[field]);
      editor.command.executeSearch(null);
    });
  },

  exitMailMergePreview: () => {
    const editor = getEditorInstance();
    if (editor && mailMergeTemplateSnapshot) {
      editor.command.executeSetValue({
        main: JSON.parse(JSON.stringify(mailMergeTemplateSnapshot)),
      });
    }
    mailMergeTemplateSnapshot = null;
    useDocumentStore.getState().setIsMailPreviewActive(false);
  },

  setEditorReadonly: (readonly: boolean) => {
    const editor = requireEditor();
    if (!editor) return;
    editor.command.executeMode(readonly ? EditorMode.READONLY : EditorMode.EDIT);
  },

  setDrawMode: (
    tool: 'select' | 'lasso' | 'pen' | 'pencil' | 'highlighter' | 'eraser',
    color?: string,
    size?: number
  ) => {
    const store = useDocumentStore.getState();
    store.setDrawTool(tool);
    if (color !== undefined) store.setDrawColor(color);
    if (size !== undefined) store.setDrawSize(size);

    // Mantener el motor de texto en modo EDIT para que InkOverlayCanvas gestione
    // trazos, lápiz, resaltador, borrador por trazo y selección de lazo con precisión.
    const editor = getEditorInstance();
    if (editor) {
      editor.command.executeMode(EditorMode.EDIT);
    }
  },
  clearGraffiti: () => {
    getEditorInstance()?.command.executeClearGraffiti();
    useDocumentStore.getState().triggerInkClear();
  },

  undo: () => {
    if (dispatchToRustSession({ op: 'undo' }, true)) return;
    getEditorInstance()?.command.executeUndo();
  },
  redo: () => {
    if (dispatchToRustSession({ op: 'redo' }, true)) return;
    getEditorInstance()?.command.executeRedo();
  },
  paperSize: (width: number, height: number) => {
    if (dispatchToRustSession({ op: 'setPageSize', width, height })) return;
    getEditorInstance()?.command.executePaperSize(width, height);
  },
  paperDirection: (direction: 'portrait' | 'landscape') =>
    getEditorInstance()?.command.executePaperDirection(
      direction === 'portrait' ? PaperDirection.VERTICAL : PaperDirection.HORIZONTAL
    ),
  setMargins: (top: number, right: number, bottom: number, left: number) => {
    if (dispatchToRustSession({ op: 'setMargins', top, right, bottom, left })) return;
    getEditorInstance()?.command.executeSetPaperMargin([top, right, bottom, left]);
  },
  setColumns: (cols: number) => {
    if (dispatchToRustSession({ op: 'setColumns', count: cols })) return;
    const editor = getEditorInstance();
    if (!editor) return;
    editor.command.executeSetColumns(cols <= 1 ? null : { count: cols, gap: 24 });
  },
  toggleRuler: () => requireEditor()?.command.executeToggleRuler(),
  toggleMarginIndicators: (show: boolean) =>
    getEditorInstance()?.command.executeUpdateOptions({ marginIndicatorSize: show ? 25 : 0 }),
  setZoom: (scale: number) => getEditorInstance()?.command.executePageScale(scale),
  print: () => {
    const editor = getEditorInstance();
    if (editor) editor.command.executePrint();
    else window.print();
  },
};
