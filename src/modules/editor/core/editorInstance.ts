export { setEditorInstance, getEditorInstance, refreshCatalog, extractActiveDocumentText, wasTableJustInserted } from './editorRef';
import {
  clipboardAndFontCommands,
  paragraphAndStyleCommands,
  insertAndTableCommands,
  pageAndReviewCommands,
} from '../commands';

/**
 * Despacha comandos de formato de texto, párrafo, tablas, imágenes y referencias al motor Canvas
 */
export const executeCommand = {
  ...clipboardAndFontCommands,
  ...paragraphAndStyleCommands,
  ...insertAndTableCommands,
  ...pageAndReviewCommands,
};
