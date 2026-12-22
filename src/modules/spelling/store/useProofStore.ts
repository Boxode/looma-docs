import { create } from 'zustand';

/** Una observación de revisión (ortografía en rojo o gramática/estilo en azul). */
export interface ProofItem {
  id: string;
  word: string;
  /** Sugerencia; si es igual a `word` todavía no se ha calculado (se pide bajo demanda). */
  suggestion: string;
  reason: string;
  kind: 'spelling' | 'grammar';
  /** Página (0-based) donde está la palabra, si el motor lo sabe. */
  pageIndex: number;
  /** Posición dentro de la página (para ir a la palabra). */
  x: number;
  y: number;
}

/** Acciones que implementa el editor activo (lienzo nativo Rust o editor de lienzo). */
export interface ProofActions {
  /** Calcula (si hace falta) y devuelve la sugerencia real de la observación. */
  resolveSuggestion: (item: ProofItem) => Promise<string>;
  /** Cambia solo esta aparición por `replacement`. */
  change: (item: ProofItem, replacement: string) => Promise<void>;
  /** Cambia todas las apariciones de la palabra. */
  changeAll: (item: ProofItem, replacement: string) => Promise<void>;
  /** Omitir solo esta aparición. */
  ignoreOnce: (item: ProofItem) => void;
  /** Omitir la palabra en todo el documento. */
  ignoreAll: (item: ProofItem) => Promise<void>;
  /** Agregar al diccionario del usuario. */
  addToDictionary: (item: ProofItem) => Promise<void>;
  /** Desplaza el documento hasta la palabra y la selecciona. */
  goTo: (item: ProofItem) => Promise<void>;
}

interface ProofStore {
  items: ProofItem[];
  /** true mientras se sigue revisando el resto del documento. */
  scanning: boolean;
  selectedId: string | null;
  fidelityActions: ProofActions | null;
  canvasActions: ProofActions | null;

  setItems: (items: ProofItem[], scanning: boolean) => void;
  select: (id: string | null) => void;
  registerActions: (mode: 'fidelity' | 'canvas', actions: ProofActions | null) => void;
  reset: () => void;
}

export const useProofStore = create<ProofStore>((set) => ({
  items: [],
  scanning: false,
  selectedId: null,
  fidelityActions: null,
  canvasActions: null,

  setItems: (items, scanning) =>
    set((state) => ({
      items,
      scanning,
      selectedId:
        state.selectedId && items.some((i) => i.id === state.selectedId)
          ? state.selectedId
          : items[0]?.id ?? null,
    })),
  select: (id) => set({ selectedId: id }),
  registerActions: (mode, actions) =>
    set(mode === 'fidelity' ? { fidelityActions: actions } : { canvasActions: actions }),
  reset: () => set({ items: [], scanning: false, selectedId: null }),
}));
