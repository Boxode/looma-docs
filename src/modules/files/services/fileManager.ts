import { saveAs } from 'file-saver';
import { ElementType } from '@hufe921/canvas-editor';
import { buildDocumentTemplate } from '@/modules/templates/services/documentTemplates';
import { findTemplateMeta } from '@/modules/templates/services/catalog';
import { getEditorInstance, refreshCatalog } from '@/modules/editor/core/editorRef';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { nativeCompute } from '@/shared/native/nativeCompute';
import { docxExporter } from '../docx/docxExporter';
import { docxImporter } from '../docx/docxImporter';
import { pdfExporter, PrintExportOptions } from '@/modules/printing/services/pdfExporter';
import { recentDocsService } from './recentDocsService';
import { autoSaveService } from './autoSaveService';

export const fileManager = {
  /**
   * Crea un documento completamente en blanco o carga una plantilla prediseñada de Word
   */
  async newDocument(templateId?: string): Promise<boolean> {
    const { metadata, setMetadata } = useDocumentStore.getState();
    if (metadata.isModified) {
      const confirmDiscard = window.confirm(
        'El documento actual tiene cambios sin guardar. ¿Deseas crear un documento nuevo de todos modos?'
      );
      if (!confirmDiscard) return false;
    }

    useDocumentStore.getState().setExternalDocx(null);
    let templateTitle = 'Documento1 - Looma Docs';
    const editor = getEditorInstance();
    if (editor) {
      useDocumentStore.getState().setPageSetup({
        paperSize: 'letter',
        orientation: 'portrait',
        width: 816,
        height: 1056,
        margins: { top: 96, right: 96, bottom: 96, left: 96 },
      });
      editor.command.executePaperSize(816, 1056);
      editor.command.executeSetPaperMargin([96, 96, 96, 96]);
      const st = useDocumentStore.getState();
      const built = buildDocumentTemplate(templateId || 'blank', st.uiLanguage === 'en' ? 'en' : 'es', st.authorName || '');
      const meta = templateId ? findTemplateMeta(templateId) : undefined;
      if (meta?.margins) {
        editor.command.executeSetPaperMargin(meta.margins);
        st.setPageSetup({
          paperSize: 'letter',
          orientation: 'portrait',
          width: 816,
          height: 1056,
          margins: { top: meta.margins[0], right: meta.margins[1], bottom: meta.margins[2], left: meta.margins[3] },
        });
      }
      editor.command.executeSetValue({
        // Siempre se pasan (vacíos si la plantilla no los tiene) para no heredar los del documento anterior.
        header: built.header ?? [],
        main: built.elements,
        footer: built.footer ?? [],
      });
      templateTitle = built.title;
    }

    setMetadata({
      title: templateTitle,
      filePath: null,
      isModified: false,
      currentPage: 1,
      pageCount: 1,
      wordCount: 0,
      characterCount: 0,
    });

    useDocumentStore.getState().setMissingFonts([]);
    autoSaveService.clearRecovery();
    await refreshCatalog();
    return true;
  },

  /**
   * Abre un documento (.docx, .looma, .txt) desde el sistema de archivos
   */
  async openDocument(): Promise<boolean> {
    if (window.electronAPI) {
      const res = await window.electronAPI.openFile();
      if (!res) return false;
      await docxImporter.importDocxFromBase64(res.content, res.fileName, res.filePath);
      const { metadata } = useDocumentStore.getState();
      recentDocsService.addRecentDoc({
        title: res.fileName,
        filePath: res.filePath,
        updatedAt: new Date().toLocaleString('es-MX'),
        wordCount: metadata.wordCount,
        pageCount: metadata.pageCount,
      });
      return true;
    }

    // Fallback para navegador web (input file dinámico)
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.docx,.looma,.txt';
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) {
          resolve(false);
          return;
        }
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result === 'string') {
            const base64 = reader.result.includes(',')
              ? reader.result.split(',')[1]
              : reader.result;
            await docxImporter.importDocxFromBase64(base64, file.name, file.name);
            const { metadata } = useDocumentStore.getState();
            recentDocsService.addRecentDoc({
              title: file.name,
              filePath: file.name,
              updatedAt: new Date().toLocaleString('es-MX'),
              wordCount: metadata.wordCount,
              pageCount: metadata.pageCount,
            });
            resolve(true);
          }
        };
        reader.readAsDataURL(file);
      };
      input.click();
    });
  },

  /**
   * Abre un documento directamente desde la lista de Recientes
   */
  async openRecentDocument(filePath: string): Promise<boolean> {
    if (window.electronAPI) {
      const res = await window.electronAPI.openFileByPath(filePath);
      if (!res) {
        useToastStore.getState().showToast({
          type: 'warning',
          title: 'Archivo no encontrado',
          description: 'No se encontró en la ubicación original; pudo haber sido movido o eliminado.',
        });
        recentDocsService.removeRecentDoc(filePath);
        return false;
      }
      await docxImporter.importDocxFromBase64(res.content, res.fileName, res.filePath);
      return true;
    } else {
      useToastStore.getState().showToast({
        type: 'info',
        title: 'Selecciona el archivo desde tu equipo',
      });
      return this.openDocument();
    }
  },

  /**
   * Guarda el documento actual (si ya tiene ruta, sobrescribe directamente; si no, abre Guardar como)
   */
  async saveDocument(): Promise<boolean> {
    const { metadata, setMetadata, editorViewMode } = useDocumentStore.getState();

    if (metadata.filePath && window.electronAPI) {
      const isLooma = metadata.filePath.toLowerCase().endsWith('.looma');
      let dataBase64: string;
      if (editorViewMode === 'docx-fidelity') {
        const rustB64 = await nativeCompute.sessionSaveDocx();
        if (!rustB64) return false;
        dataBase64 = rustB64;
      } else {
        dataBase64 = isLooma
          ? docxExporter.exportToLoomaJson().base64
          : (await docxExporter.exportToDocx()).base64;
      }

      const res = await window.electronAPI.saveFileDirect({
        filePath: metadata.filePath,
        dataBase64,
      });

      if (res && res.success) {
        setMetadata({ isModified: false });
        autoSaveService.clearRecovery();
        recentDocsService.addRecentDoc({
          title: res.fileName,
          filePath: res.filePath,
          updatedAt: new Date().toLocaleString('es-MX'),
          wordCount: metadata.wordCount,
          pageCount: metadata.pageCount,
        });
        return true;
      }
    }

    return this.saveDocumentAs();
  },

  /**
   * Abre el diálogo Guardar como (.docx compatible con Word)
   */
  async saveDocumentAs(): Promise<boolean> {
    const { metadata, setMetadata, editorViewMode } = useDocumentStore.getState();
    const cleanName = metadata.title
      .replace(' - Looma Docs', '')
      .replace(/\.(docx|looma|txt)$/i, '')
      .trim() || 'Documento1';
    const defaultFileName = `${cleanName}.docx`;

    let base64: string;
    let blob: Blob | null = null;
    if (editorViewMode === 'docx-fidelity') {
      const rustB64 = await nativeCompute.sessionSaveDocx();
      if (!rustB64) return false;
      base64 = rustB64;
    } else {
      const exported = await docxExporter.exportToDocx();
      base64 = exported.base64;
      blob = exported.blob;
    }

    if (window.electronAPI) {
      const res = await window.electronAPI.saveFile({
        defaultName: defaultFileName,
        dataBase64: base64,
      });

      if (res && res.success) {
        const cleanTitle = res.fileName.replace(/\.(docx|looma)$/i, '');
        setMetadata({
          title: `${cleanTitle} - Looma Docs`,
          filePath: res.filePath,
          isModified: false,
        });
        autoSaveService.clearRecovery();
        recentDocsService.addRecentDoc({
          title: res.fileName,
          filePath: res.filePath,
          updatedAt: new Date().toLocaleString('es-MX'),
          wordCount: metadata.wordCount,
          pageCount: metadata.pageCount,
        });
        return true;
      }
      return false;
    }

    // Fallback de descarga directa en navegador
    if (blob) {
      saveAs(blob, defaultFileName);
    }
    setMetadata({
      filePath: defaultFileName,
      isModified: false,
    });
    autoSaveService.clearRecovery();
    recentDocsService.addRecentDoc({
      title: defaultFileName,
      filePath: defaultFileName,
      updatedAt: new Date().toLocaleString('es-MX'),
      wordCount: metadata.wordCount,
      pageCount: metadata.pageCount,
    });
    return true;
  },

  /**
   * Exporta a PDF o lanza impresión de alta fidelidad
   */
  async exportPdf(options?: PrintExportOptions): Promise<void> {
    await pdfExporter.exportOrPrintPdf(options);
  },
};
