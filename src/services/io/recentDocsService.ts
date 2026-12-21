import { invoke } from '@tauri-apps/api/core';
export interface RecentDocumentEntry {
  title: string;
  filePath: string;
  updatedAt: string;
  wordCount: number;
  pageCount: number;
}

const STORAGE_KEY = 'looma_recent_documents_v1';

/** Avisa a la lista compartida de la suite (Looma One → Archivos). Mejor esfuerzo: nunca rompe Recientes. */
function suiteNotify(command: 'suite_recent_touch' | 'suite_recent_forget', args: Record<string, unknown>): void {
  try {
    if (typeof window === 'undefined' || !(window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__) return;
    void invoke(command, args).catch(() => undefined);
  } catch {
    /* ignorar */
  }
}

export const recentDocsService = {
  getRecentDocs(): RecentDocumentEntry[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      // Los datos de localStorage pueden estar corruptos o manipulados: solo se aceptan entradas bien formadas.
      return parsed.filter(
        (e): e is RecentDocumentEntry =>
          !!e && typeof e === 'object' && typeof (e as RecentDocumentEntry).filePath === 'string' && typeof (e as RecentDocumentEntry).title === 'string'
      );
    } catch {
      return [];
    }
  },

  addRecentDoc(entry: RecentDocumentEntry): RecentDocumentEntry[] {
    try {
      const current = this.getRecentDocs().filter(
        (item) => item.filePath !== entry.filePath
      );
      const updated = [entry, ...current].slice(0, 12);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      suiteNotify('suite_recent_touch', { path: entry.filePath, title: entry.title });
      return updated;
    } catch {
      return [];
    }
  },

  removeRecentDoc(filePath: string): RecentDocumentEntry[] {
    try {
      const updated = this.getRecentDocs().filter((item) => item.filePath !== filePath);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      suiteNotify('suite_recent_forget', { path: filePath });
      return updated;
    } catch {
      return [];
    }
  },

  clearRecentDocs(): void {
    localStorage.removeItem(STORAGE_KEY);
    suiteNotify('suite_recent_forget', { path: null });
  },
};
