export type PagePaperSize =
  | 'letter'
  | 'a4'
  | 'legal'
  | 'executive'
  | 'a5'
  | 'a3'
  | 'b5'
  | 'tabloid'
  | 'folio'
  | 'envelope10'
  | 'postcard'
  | 'custom';
export type PageOrientation = 'portrait' | 'landscape';
export type TextAlignment = 'left' | 'center' | 'right' | 'justify';

export interface PageMargins {
  top: number;    // en px a 96 DPI (96px = 2.54cm)
  bottom: number;
  left: number;
  right: number;
  gutter?: number; // encuadernación en px
  gutterPosition?: 'left' | 'top';
}

export interface PageSetup {
  paperSize: PagePaperSize;
  orientation: PageOrientation;
  margins: PageMargins;
  width: number;  // px a 96 DPI
  height: number; // px a 96 DPI
  columns: number;
  backgroundColor: string; // Color de fondo de la hoja (blanco, sepia, oscuro, etc.)
  hasPageBorder: boolean;
  pageBorderColor: string;
  hasLineNumbers: boolean;
  headerDistance?: number; // en cm (ej. 1.25)
  footerDistance?: number; // en cm (ej. 1.25)
  verticalAlignment?: 'top' | 'center' | 'justify' | 'bottom';
  differentFirstPage?: boolean;
  differentOddEven?: boolean;
  multiplePagesMode?: 'normal' | 'mirror' | 'twoPerSheet' | 'bookFold';
}

export interface TextFormattingState {
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  superscript: boolean;
  subscript: boolean;
  color: string;
  highlight: string;
  alignment: TextAlignment;
  lineSpacing: number;
  spacingBefore: number;
  spacingAfter: number;
  listType?: 'bullet' | 'ordered' | 'none';
  listStyle?: string;
  underlineStyle?: string;
  showFormattingMarks?: boolean;
  titleLevel?: string | null;
  isPainterActive?: boolean;
}

export interface DocumentMetadata {
  title: string;
  filePath: string | null;
  isModified: boolean;
  currentPage: number;
  pageCount: number;
  wordCount: number;
  characterCount: number;
  zoom: number; // en porcentaje (ej: 100)
  currentLanguage: string;
  lastAutoSaveAt?: string | null;
}

export interface CatalogHeadingItem {
  id: string;
  name: string;
  level: string;
  pageNo: number;
  subCatalog: CatalogHeadingItem[];
}

export interface DocumentComment {
  id: string;
  groupId: string;
  author: string;
  text: string;
  quote: string;
  createdAt: string;
  resolved: boolean;
}

export type NavigationTabMode = 'outline' | 'search' | 'comments';

export interface MailMergeRecord {
  Nombre: string;
  Empresa: string;
  Cargo: string;
  Direccion: string;
  Ciudad: string;
  Email: string;
  [key: string]: string;
}

export type LoomaAppTheme = 'luminous' | 'cosmic' | 'graphite' | 'ivory';

export type RibbonTab =
  | 'archivo'
  | 'inicio'
  | 'insertar'
  | 'dibujar'
  | 'diseno'
  | 'disposicion'
  | 'referencias'
  | 'correspondencia'
  | 'revisar'
  | 'vista'
  | 'ayuda'
  | 'tabla'
  | 'tabla-diseno'
  | 'tabla-disposicion';
