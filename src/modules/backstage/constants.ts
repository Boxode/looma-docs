import { PagePaperSize } from '@/modules/document/types';
import { LoomaThemeOption, PrinterOption, SaveFormatOption } from './types';

export const SAVE_FORMATS: SaveFormatOption[] = [
  { id: 'docx', label: 'Documento de Looma / Word (*.docx)', ext: '.docx' },
  { id: 'looma', label: 'Documento de Looma (*.looma)', ext: '.looma' },
  { id: 'docm', label: 'Documento habilitado con macros (*.docm)', ext: '.docm' },
  { id: 'dotx', label: 'Plantilla de diseño (*.dotx)', ext: '.dotx' },
  { id: 'pdf', label: 'Documento PDF (*.pdf)', ext: '.pdf' },
  { id: 'rtf', label: 'Formato de texto enriquecido (*.rtf)', ext: '.rtf' },
  { id: 'txt', label: 'Texto sin formato UTF-8 (*.txt)', ext: '.txt' },
  { id: 'htm', label: 'Página web HTML5 (*.html)', ext: '.html' },
  { id: 'xml', label: 'Documento OpenXML (*.xml)', ext: '.xml' },
  { id: 'odt', label: 'Texto de OpenDocument (*.odt)', ext: '.odt' },
];

export const LOOMA_PDF_PRINTER: PrinterOption = {
  id: 'looma-pdf',
  name: 'Looma PDF Document Writer',
  status: 'Listo · Guardar documento como PDF',
  isReady: true,
  isSystem: false,
};

export const AVAILABLE_PRINTERS: PrinterOption[] = [LOOMA_PDF_PRINTER];

export const LOOMA_THEMES: LoomaThemeOption[] = [
  {
    id: 'cosmic',
    name: 'Obsidiana',
    description: 'Vacío cósmico Looma (#05060A) con acento cian y hoja en modo oscuro.',
    previewBg: '#07080B',
    previewAccent: 'linear-gradient(135deg, #22D3EE, #2F6BFF)',
    previewBorder: '#22D3EE',
  },
  {
    id: 'ivory',
    name: 'Estelar',
    description: 'Tema insignia claro de Looma: marfil atelier, tinta azul noche y luz estelar.',
    previewBg: '#F6F2EA',
    previewAccent: 'linear-gradient(135deg, #11162B, #2F6BFF)',
    previewBorder: '#B08E5C',
  },
  {
    id: 'graphite',
    name: 'Pizarra',
    description: 'Carbón técnico de contraste intermedio manteniendo la hoja blanca intacta.',
    previewBg: '#191D27',
    previewAccent: 'linear-gradient(135deg, #334155, #22D3EE)',
    previewBorder: '#64748B',
  },
  {
    id: 'luminous',
    name: 'Constelación',
    description: 'Plano técnico azul zafiro cósmico con luz cian y hoja blanca de contraste.',
    previewBg: '#08152C',
    previewAccent: 'linear-gradient(135deg, #2F6BFF, #38BDF8)',
    previewBorder: '#38BDF8',
  },
];

export const PAPER_SIZE_OPTIONS: Array<{
  id: PagePaperSize;
  name: string;
  dim: string;
  w: number;
  h: number;
}> = [
  { id: 'letter', name: 'Carta (Letter)', dim: '21.59 × 27.94 cm', w: 816, h: 1056 },
  { id: 'a4', name: 'A4 (ISO 216)', dim: '21.00 × 29.70 cm', w: 794, h: 1123 },
  { id: 'legal', name: 'Oficio / Legal', dim: '21.59 × 35.56 cm', w: 816, h: 1344 },
  { id: 'executive', name: 'Ejecutivo', dim: '18.41 × 26.67 cm', w: 696, h: 1008 },
  { id: 'a5', name: 'A5', dim: '14.80 × 21.00 cm', w: 559, h: 794 },
];

export const MARGIN_PRESET_OPTIONS = [
  { label: 'Normal (2.54 cm en cada borde)', vals: [96, 96, 96, 96] as const },
  { label: 'Estrecho (1.27 cm en cada borde)', vals: [48, 48, 48, 48] as const },
  { label: 'Moderado (Sup/Inf 2.54 cm · Izq/Der 1.91 cm)', vals: [96, 96, 72, 72] as const },
  { label: 'Ancho (Sup/Inf 2.54 cm · Izq/Der 5.08 cm)', vals: [96, 96, 192, 192] as const },
];
