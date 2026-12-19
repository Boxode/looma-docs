import { create } from 'zustand';
import {
  CatalogHeadingItem,
  DocumentComment,
  DocumentMetadata,
  LoomaAppTheme,
  MailMergeRecord,
  NavigationTabMode,
  PageSetup,
  RibbonTab,
  TextFormattingState,
} from '../types/document';

interface DocumentStore {
  // Identidad, Idioma UI y Tema Visual Looma
  appTheme: LoomaAppTheme;
  setAppTheme: (theme: LoomaAppTheme) => void;
  uiLanguage: 'es' | 'en';
  setUiLanguage: (lang: 'es' | 'en') => void;
  authorName: string;
  setAuthorName: (name: string) => void;
  isAutoSaveEnabled: boolean;
  setIsAutoSaveEnabled: (enabled: boolean) => void;

  // Estado de la Cinta de Opciones
  activeTab: RibbonTab;
  setActiveTab: (tab: RibbonTab) => void;

  // Contexto de tabla activa
  isTableActive: boolean;
  setIsTableActive: (active: boolean) => void;

  // Paneles de Vista y Navegación
  showRuler: boolean;
  setShowRuler: (show: boolean) => void;
  showMarginIndicators: boolean;
  setShowMarginIndicators: (show: boolean) => void;
  showNavigationPane: boolean;
  setShowNavigationPane: (show: boolean) => void;
  navTabMode: NavigationTabMode;
  setNavTabMode: (mode: NavigationTabMode) => void;
  openNavigationTab: (mode: NavigationTabMode) => void;

  // Modal de Ayuda
  showHelpModal: boolean;
  setShowHelpModal: (show: boolean) => void;
  helpSection: 'help' | 'support' | 'shortcuts' | 'learning';
  openHelp: (section: 'help' | 'support' | 'shortcuts' | 'learning') => void;

  // Revisión, Comentarios y Ortografía
  comments: DocumentComment[];
  addComment: (comment: DocumentComment) => void;
  resolveComment: (id: string) => void;
  removeComment: (id: string) => void;
  isTrackChangesActive: boolean;
  setIsTrackChangesActive: (active: boolean) => void;
  showSpellcheckModal: boolean;
  setShowSpellcheckModal: (show: boolean) => void;

  // Voz (Lectura y Dictado)
  isSpeaking: boolean;
  setIsSpeaking: (speaking: boolean) => void;
  isDictating: boolean;
  setIsDictating: (dictating: boolean) => void;

  // Dibujar (Modo Pluma / Lápiz / Resaltador / Borrador / Lazo)
  drawTool: 'select' | 'lasso' | 'pen' | 'pencil' | 'highlighter' | 'eraser';
  setDrawTool: (tool: 'select' | 'lasso' | 'pen' | 'pencil' | 'highlighter' | 'eraser') => void;
  drawColor: string;
  setDrawColor: (color: string) => void;
  drawEffect: 'solid' | 'rainbow' | 'galaxy' | 'ocean' | 'gold' | 'lava';
  setDrawEffect: (effect: 'solid' | 'rainbow' | 'galaxy' | 'ocean' | 'gold' | 'lava') => void;
  drawSize: number;
  setDrawSize: (size: number) => void;
  inkToShapeEnabled: boolean;
  setInkToShapeEnabled: (enabled: boolean) => void;
  inkClearCounter: number;
  triggerInkClear: () => void;

  // Correspondencia (Combinación de correspondencia)
  mailMergeRecords: MailMergeRecord[];
  setMailMergeRecords: (records: MailMergeRecord[]) => void;
  currentMailRecordIndex: number;
  setCurrentMailRecordIndex: (index: number) => void;
  isMailPreviewActive: boolean;
  setIsMailPreviewActive: (active: boolean) => void;

  // Catálogo de títulos (Esquema / Tabla de Contenido)
  catalog: CatalogHeadingItem[];
  setCatalog: (catalog: CatalogHeadingItem[]) => void;

  // Estado del formato actual bajo el cursor
  formatting: TextFormattingState;
  setFormatting: (updates: Partial<TextFormattingState>) => void;

  // Configuración de página
  pageSetup: PageSetup;
  setPageSetup: (updates: Partial<PageSetup>) => void;

  // Metadatos del documento
  metadata: DocumentMetadata;
  setMetadata: (updates: Partial<DocumentMetadata>) => void;
  setZoom: (zoom: number) => void;
  incrementZoom: () => void;
  decrementZoom: () => void;

  // Fuentes faltantes detectadas al abrir documentos externos
  missingFonts: string[];
  setMissingFonts: (fonts: string[]) => void;

  // Modo de renderizado de alta fidelidad OpenXML para .docx externos
  editorViewMode: 'canvas' | 'docx-fidelity';
  externalDocxBase64: string | null;
  externalDocxFileName: string | null;
  setEditorViewMode: (mode: 'canvas' | 'docx-fidelity') => void;
  setExternalDocx: (base64: string | null, fileName?: string | null) => void;

  // Control de historial
  canUndo: boolean;
  canRedo: boolean;
  setHistoryState: (canUndo: boolean, canRedo: boolean) => void;
}

const DEFAULT_MAIL_RECORDS: MailMergeRecord[] = [
  {
    Nombre: 'Carlos Morales',
    Empresa: 'Corporativo Horizonte',
    Cargo: 'Director General',
    Direccion: 'Av. Paseo de la Reforma 450',
    Ciudad: 'Ciudad de México',
    Email: 'carlos@horizonte.com',
  },
  {
    Nombre: 'Elena Domínguez',
    Empresa: 'Soluciones Globales',
    Cargo: 'Gerente de Proyectos',
    Direccion: 'Calle Mayor 12',
    Ciudad: 'Madrid',
    Email: 'elena@soluciones.es',
  },
  {
    Nombre: 'Martín Rodríguez',
    Empresa: 'Andes Logística',
    Cargo: 'Jefe de Operaciones',
    Direccion: 'Av. Corrientes 1200',
    Ciudad: 'Buenos Aires',
    Email: 'martin@andeslog.com',
  },
];

const getInitialTheme = (): LoomaAppTheme => {
  try {
    const saved = localStorage.getItem('looma_app_theme') as LoomaAppTheme | null;
    if (saved && ['luminous', 'cosmic', 'graphite', 'ivory'].includes(saved)) {
      return saved;
    }
  } catch {}
  return 'cosmic';
};

const getInitialAuthor = (): string => {
  try {
    return localStorage.getItem('looma_author_name') || 'Usuario Local Looma';
  } catch {
    return 'Usuario Local Looma';
  }
};

const getInitialLanguage = (): 'es' | 'en' => {
  try {
    const saved = localStorage.getItem('looma_ui_language');
    if (saved === 'en' || saved === 'es') return saved;
  } catch {}
  return 'es';
};

export const useDocumentStore = create<DocumentStore>((set) => ({
  appTheme: getInitialTheme(),
  setAppTheme: (appTheme) => {
    try {
      localStorage.setItem('looma_app_theme', appTheme);
    } catch {}
    set({ appTheme });
  },

  uiLanguage: getInitialLanguage(),
  setUiLanguage: (uiLanguage) => {
    try {
      localStorage.setItem('looma_ui_language', uiLanguage);
    } catch {}
    set((state) => ({
      uiLanguage,
      metadata: {
        ...state.metadata,
        currentLanguage:
          uiLanguage === 'en' ? 'English (United States)' : 'Español (México)',
      },
    }));
  },

  authorName: getInitialAuthor(),
  setAuthorName: (authorName) => {
    try {
      localStorage.setItem('looma_author_name', authorName);
    } catch {}
    set({ authorName });
  },

  isAutoSaveEnabled: true,
  setIsAutoSaveEnabled: (isAutoSaveEnabled) => set({ isAutoSaveEnabled }),

  activeTab: 'inicio',
  setActiveTab: (tab) => set({ activeTab: tab }),

  isTableActive: false,
  setIsTableActive: (active) => set({ isTableActive: active }),

  showRuler: true,
  setShowRuler: (show) => set({ showRuler: show }),
  showMarginIndicators: false,
  setShowMarginIndicators: (show) => set({ showMarginIndicators: show }),

  showNavigationPane: false,
  setShowNavigationPane: (show) => set({ showNavigationPane: show }),
  navTabMode: 'outline',
  setNavTabMode: (mode) => set({ navTabMode: mode }),
  openNavigationTab: (mode) =>
    set({ showNavigationPane: true, navTabMode: mode }),

  showHelpModal: false,
  setShowHelpModal: (show) => set({ showHelpModal: show }),
  helpSection: 'help',
  openHelp: (section) => set({ helpSection: section, showHelpModal: true }),

  comments: [],
  addComment: (comment) =>
    set((state) => ({ comments: [comment, ...state.comments] })),
  resolveComment: (id) =>
    set((state) => ({
      comments: state.comments.map((c) =>
        c.id === id ? { ...c, resolved: !c.resolved } : c
      ),
    })),
  removeComment: (id) =>
    set((state) => ({
      comments: state.comments.filter((c) => c.id !== id),
    })),
  isTrackChangesActive: false,
  setIsTrackChangesActive: (active) => set({ isTrackChangesActive: active }),
  showSpellcheckModal: false,
  setShowSpellcheckModal: (show) => set({ showSpellcheckModal: show }),

  isSpeaking: false,
  setIsSpeaking: (speaking) => set({ isSpeaking: speaking }),
  isDictating: false,
  setIsDictating: (dictating) => set({ isDictating: dictating }),

  drawTool: 'select',
  setDrawTool: (tool) => set({ drawTool: tool }),
  drawColor: '#2F6BFF',
  setDrawColor: (color) => set({ drawColor: color }),
  drawEffect: 'solid',
  setDrawEffect: (effect) => set({ drawEffect: effect }),
  drawSize: 2,
  setDrawSize: (size) => set({ drawSize: size }),
  inkToShapeEnabled: false,
  setInkToShapeEnabled: (enabled) => set({ inkToShapeEnabled: enabled }),
  inkClearCounter: 0,
  triggerInkClear: () => set((state) => ({ inkClearCounter: state.inkClearCounter + 1 })),

  mailMergeRecords: DEFAULT_MAIL_RECORDS,
  setMailMergeRecords: (records) => set({ mailMergeRecords: records }),
  currentMailRecordIndex: 0,
  setCurrentMailRecordIndex: (index) => set({ currentMailRecordIndex: index }),
  isMailPreviewActive: false,
  setIsMailPreviewActive: (active) => set({ isMailPreviewActive: active }),

  catalog: [],
  setCatalog: (catalog) => set({ catalog }),

  formatting: {
    fontFamily: 'Arial',
    fontSize: 12,
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    superscript: false,
    subscript: false,
    color: '#000000',
    highlight: 'transparent',
    alignment: 'left',
    lineSpacing: 1.15,
    spacingBefore: 0,
    spacingAfter: 8,
    listType: 'none',
    titleLevel: null,
    isPainterActive: false,
  },
  setFormatting: (updates) =>
    set((state) => ({
      formatting: { ...state.formatting, ...updates },
    })),

  pageSetup: {
    paperSize: 'letter',
    orientation: 'portrait',
    margins: {
      top: 96,     // 2.54 cm (1 pulgada - Margen Normal estándar de Word)
      bottom: 96,  // 2.54 cm
      left: 96,    // 2.54 cm
      right: 96,   // 2.54 cm
    },
    width: 816,
    height: 1056,
    columns: 1,
    backgroundColor: '#ffffff',
    hasPageBorder: false,
    pageBorderColor: '#185abd',
    hasLineNumbers: false,
  },
  setPageSetup: (updates) =>
    set((state) => ({
      pageSetup: { ...state.pageSetup, ...updates },
    })),

  metadata: {
    title: 'Documento1 - Looma Docs',
    filePath: null,
    isModified: false,
    currentPage: 1,
    pageCount: 1,
    wordCount: 0,
    characterCount: 0,
    zoom: 100,
    currentLanguage: 'Español (México)',
    lastAutoSaveAt: null,
  },
  setMetadata: (updates) =>
    set((state) => ({
      metadata: { ...state.metadata, ...updates },
    })),

  setZoom: (zoom) =>
    set((state) => ({
      metadata: {
        ...state.metadata,
        zoom: Math.min(200, Math.max(50, Math.round(zoom))),
      },
    })),

  incrementZoom: () =>
    set((state) => ({
      metadata: {
        ...state.metadata,
        zoom: Math.min(200, state.metadata.zoom + 10),
      },
    })),

  decrementZoom: () =>
    set((state) => ({
      metadata: {
        ...state.metadata,
        zoom: Math.max(50, state.metadata.zoom - 10),
      },
    })),

  missingFonts: [],
  setMissingFonts: (missingFonts) => set({ missingFonts }),

  editorViewMode: 'canvas',
  externalDocxBase64: null,
  externalDocxFileName: null,
  setEditorViewMode: (editorViewMode) => set({ editorViewMode }),
  setExternalDocx: (base64, fileName = null) =>
    set({
      externalDocxBase64: base64,
      externalDocxFileName: fileName,
      editorViewMode: base64 ? 'docx-fidelity' : 'canvas',
    }),

  canUndo: false,
  canRedo: false,
  setHistoryState: (canUndo, canRedo) => set({ canUndo, canRedo }),
}));
