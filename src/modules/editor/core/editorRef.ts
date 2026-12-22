import Editor from '@hufe921/canvas-editor';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { CatalogHeadingItem } from '@/modules/document/types';
import { getDocxFidelityPlainText } from '../components/DocxFidelityCanvas';

let editorInstance: Editor | null = null;
let lastFidelityToastAt = 0;

export const setEditorInstance = (editor: Editor | null) => {
  editorInstance = editor;
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__loomaEditor = editor;
};

export const getEditorInstance = (): Editor | null => {
  return editorInstance;
};

/**
 * Extrae el texto completo del documento activo tanto en el motor nativo Rust (docx-fidelity)
 * como en el editor Canvas.
 */
export const extractActiveDocumentText = (): string => {
  const mode = useDocumentStore.getState().editorViewMode;
  if (mode === 'docx-fidelity') {
    const nativeText = getDocxFidelityPlainText();
    if (nativeText) return nativeText;
    const svgTexts = Array.from(document.querySelectorAll('.looma-native-svg-page text'));
    if (svgTexts.length > 0) {
      return svgTexts
        .map((el) => el.textContent || '')
        .filter((t) => t.trim().length > 0)
        .join(' ')
        .trim();
    }
    const previewContainer = document.querySelector('.looma-docx-preview-body');
    if (previewContainer) {
      return (previewContainer.textContent || '').trim();
    }
    return '';
  }
  if (editorInstance) {
    return (editorInstance.command.getText()?.main || '').trim();
  }
  return '';
};

export const ensureEditorRange = (): Editor | null => {
  if (!editorInstance) {
    const store = useDocumentStore.getState();
    if (store.editorViewMode === 'docx-fidelity') {
      const now = Date.now();
      if (now - lastFidelityToastAt > 2500) {
        lastFidelityToastAt = now;
        const isEn = store.uiLanguage === 'en';
        useToastStore.getState().showToast({
          type: 'info',
          title: isEn ? 'Native Fidelity View active' : 'Vista de Fidelidad Nativa activa',
          description: isEn
            ? 'Click "Edit content" in the top document bar to modify this file.'
            : 'Haz clic en «Editar contenido» en la barra superior del documento para modificar este archivo.',
        });
      }
    }
    return null;
  }
  const range = editorInstance.command.getRange();
  if (!range || range.endIndex === -1 || range.startIndex === -1) {
    editorInstance.command.executeFocus({ isMoveCursorToVisible: false });
  }
  return editorInstance;
};

export const refreshCatalog = async () => {
  if (!editorInstance) return;
  try {
    const rawCatalog = await editorInstance.command.getCatalog();
    useDocumentStore.getState().setCatalog((rawCatalog as CatalogHeadingItem[]) || []);
  } catch {
    // Ignore if catalog is empty
  }
};

/**
 * Devuelve el editor Canvas sin tocar el foco. Si el documento está en la vista nativa
 * (sin editor Canvas) avisa al usuario en vez de ignorar la acción en silencio.
 */
export const requireEditor = (): Editor | null => {
  if (editorInstance) return editorInstance;
  const store = useDocumentStore.getState();
  const now = Date.now();
  if (now - lastFidelityToastAt > 2500) {
    lastFidelityToastAt = now;
    const isEn = store.uiLanguage === 'en';
    useToastStore.getState().showToast({
      type: 'info',
      title: isEn ? 'Not available in this view' : 'No disponible en esta vista',
      description: isEn
        ? 'Click "Edit content" in the top document bar to use this tool.'
        : 'Haz clic en «Editar contenido» en la barra superior del documento para usar esta herramienta.',
    });
  }
  return null;
};

/**
 * Fuerza un estado (no alterna) de formato de texto. `executeBold/Italic/...` son
 * interruptores: llamarlos sobre texto que ya tiene el formato lo quitaría.
 */
export const setTextFlag = (
  editor: Editor,
  flag: 'bold' | 'italic' | 'underline' | 'strikeout',
  want: boolean
): void => {
  const current = Boolean(editor.command.getRangeContext()?.startElement?.[flag]);
  if (current === want) return;
  if (flag === 'bold') editor.command.executeBold();
  else if (flag === 'italic') editor.command.executeItalic();
  else if (flag === 'underline') editor.command.executeUnderline();
  else editor.command.executeStrikeout();
};

let lastTableInsertAt = 0;
/** Marca que se acaba de insertar una tabla (el editor deja el cursor fuera hasta el primer clic). */
export const markTableInserted = () => {
  lastTableInsertAt = Date.now();
};
export const wasTableJustInserted = (graceMs = 1500) => Date.now() - lastTableInsertAt < graceMs;
