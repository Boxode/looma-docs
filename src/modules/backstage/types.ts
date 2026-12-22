import { RecentDocumentEntry } from '@/modules/files/services/recentDocsService';
import { LoomaAppTheme, PageOrientation, PagePaperSize, PageSetup } from '@/modules/document/types';
import { PrinterDriverSettings } from '@/modules/printing/components/PrinterPropertiesModal';

export type BackstageSection =
  | 'inicio'
  | 'nuevo'
  | 'abrir'
  | 'compartir'
  | 'informacion'
  | 'guardar'
  | 'guardar-como'
  | 'imprimir'
  | 'exportar'
  | 'cerrar'
  | 'cuenta'
  | 'opciones';

export type RecentFilterTab = 'recientes' | 'favoritos';

export interface SaveFormatOption {
  id: string;
  label: string;
  ext: string;
}

export interface PrinterOption {
  id: string;
  name: string;
  status: string;
  isReady: boolean;
  isSystem?: boolean;
  isDefault?: boolean;
  driver?: string;
  port?: string;
}

export interface PreviewParagraph {
  text: string;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  size?: number;
}

export interface LoomaThemeOption {
  id: LoomaAppTheme;
  name: string;
  description: string;
  previewBg: string;
  previewAccent: string;
  previewBorder: string;
}

export interface PrintControlsState {
  printCopies: number;
  setPrintCopies: (copies: number) => void;
  availablePrinters: PrinterOption[];
  selectedPrinter: PrinterOption;
  setSelectedPrinter: (printer: PrinterOption) => void;
  printRangeMode: 'all' | 'selection' | 'current' | 'custom';
  setPrintRangeMode: (mode: 'all' | 'selection' | 'current' | 'custom') => void;
  customPageRange: string;
  setCustomPageRange: (range: string) => void;
  collation: 'collated' | 'uncollated';
  setCollation: (collation: 'collated' | 'uncollated') => void;
  printerSettings: PrinterDriverSettings;
  setPrinterSettings: React.Dispatch<React.SetStateAction<PrinterDriverSettings>>;
  previewPage: number;
  setPreviewPage: React.Dispatch<React.SetStateAction<number>>;
  previewZoom: number;
  setPreviewZoom: React.Dispatch<React.SetStateAction<number>>;
  openPrintDropdown: string | null;
  setOpenPrintDropdown: (key: string | null) => void;
  applyPrintOrientation: (orientation: PageOrientation) => void;
  applyPrintPaperSize: (paperSize: PagePaperSize, widthPx: number, heightPx: number) => void;
  applyPrintMargins: (top: number, bottom: number, left: number, right: number) => void;
  onOpenPrinterProps: () => void;
  onOpenPageSetup: () => void;
  onExportPdf: () => Promise<void>;
  previewPageImages: string[];
  isLoadingPreview: boolean;
  pageSetup: PageSetup;
  pageCount: number;
  documentTitle: string;
}

export interface RecentDocListProps {
  recentDocs: RecentDocumentEntry[];
  favorites: string[];
  onOpenRecent: (filePath: string) => Promise<void>;
  onToggleFavorite: (filePath: string, e: React.MouseEvent) => void;
  onRemoveRecent: (filePath: string, e: React.MouseEvent) => void;
}
