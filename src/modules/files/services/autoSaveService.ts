import { getEditorInstance, refreshCatalog } from '@/modules/editor/core/editorRef';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { DocumentMetadata, PageSetup } from '@/modules/document/types';
import { IEditorData } from '@hufe921/canvas-editor';
import { nativeCompute } from '@/shared/native/nativeCompute';
import { docxImporter } from '../docx/docxImporter';

export interface RecoverySnapshot {
  savedAt: string;
  metadata: DocumentMetadata;
  pageSetup: PageSetup;
  editorData: IEditorData;
  /** Documento .docx abierto con el motor nativo de Rust: copia completa en Base64. */
  docxBase64?: string;
  docxFileName?: string;
}

const AUTOSAVE_KEY = 'looma_autosave_recovery_v1';

export const autoSaveService = {
  /**
   * Guarda una instantánea de seguridad local en tiempo inactivo (requestIdleCallback)
   * para no bloquear la escritura ni provocar micro-congelamientos cada 10s.
   */
  saveSnapshot(immediate = false): string | null {
    const editor = getEditorInstance();
    if (!editor) return null;

    const state = useDocumentStore.getState();
    const { metadata, pageSetup, setMetadata } = state;
    if (!metadata.isModified) return null;

    const timeStr = new Date().toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
    });

    // Documento .docx editado por el motor nativo: el lienzo está vacío, la copia real vive en la sesión de Rust.
    if (state.editorViewMode === 'docx-fidelity') {
      void (async () => {
        const base64 = await nativeCompute.sessionSaveDocx();
        if (!base64) return;
        try {
          const latest = useDocumentStore.getState();
          const snapshot: RecoverySnapshot = {
            savedAt: timeStr,
            metadata: latest.metadata,
            pageSetup: latest.pageSetup ?? pageSetup,
            editorData: { main: [] } as unknown as IEditorData,
            docxBase64: base64,
            docxFileName: latest.externalDocxFileName ?? latest.metadata.title,
          };
          localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(snapshot));
          setMetadata({ lastAutoSaveAt: timeStr });
        } catch {
          // Almacenamiento local lleno: se conserva el respaldo anterior.
        }
      })();
      return timeStr;
    }

    const persist = () => {
      try {
        const activeEditor = getEditorInstance();
        if (!activeEditor) return;
        const val = activeEditor.command.getValue();
        const latestState = useDocumentStore.getState();
        const snapshot: RecoverySnapshot = {
          savedAt: timeStr,
          metadata: latestState.metadata,
          pageSetup: latestState.pageSetup ?? pageSetup,
          editorData: val.data,
        };
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(snapshot));
        setMetadata({ lastAutoSaveAt: timeStr });
      } catch {
        // Ignorar si el almacenamiento local está lleno
      }
    };

    if (immediate) {
      persist();
    } else if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(
        persist,
        { timeout: 2000 }
      );
    } else {
      setTimeout(persist, 0);
    }

    return timeStr;
  },

  /**
   * Verifica si existe un borrador de recuperación pendiente de una sesión anterior no guardada
   */
  getPendingRecovery(): RecoverySnapshot | null {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as RecoverySnapshot;
    } catch {
      return null;
    }
  },

  /**
   * Restaura el borrador recuperado en el lienzo
   */
  async restoreRecovery(snapshot: RecoverySnapshot): Promise<void> {
    if (snapshot.docxBase64) {
            await docxImporter.importDocxFromBase64(
        snapshot.docxBase64,
        snapshot.docxFileName || snapshot.metadata?.title || 'Documento.docx',
        snapshot.metadata?.filePath ?? null
      );
      useDocumentStore.getState().setMetadata({ isModified: true });
      return;
    }
    const editor = getEditorInstance();
    if (!editor) return;

    const { setMetadata, setPageSetup } = useDocumentStore.getState();
    if (snapshot.pageSetup) {
      setPageSetup(snapshot.pageSetup);
    }
    if (snapshot.editorData) {
      editor.command.executeSetValue(snapshot.editorData);
    }
    if (snapshot.metadata) {
      setMetadata({
        ...snapshot.metadata,
        isModified: true,
      });
    }
    await refreshCatalog();
  },

  /**
   * Limpia el borrador de recuperación (ej. cuando el usuario guarda en disco o descarta)
   */
  clearRecovery(): void {
    localStorage.removeItem(AUTOSAVE_KEY);
  },
};
