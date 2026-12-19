import React from 'react';

export interface FontOption {
  label: string;
  family: string;
  category: string;
  source?: 'looma' | 'system';
}

export const FONT_FAMILIES: FontOption[] = [
  // Firma Editorial Looma
  { label: 'Geist (Looma UI)', family: 'Geist', category: 'Editorial Looma', source: 'looma' },
  { label: 'Instrument Serif', family: 'Instrument Serif', category: 'Editorial Looma', source: 'looma' },
  { label: 'JetBrains Mono', family: 'JetBrains Mono', category: 'Editorial Looma', source: 'looma' },

  // Fuentes del Tema / Oficina Moderna
  { label: 'Aptos (Cuerpo)', family: 'Aptos', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Aptos Display', family: 'Aptos Display', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Aptos Narrow', family: 'Aptos Narrow', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Aptos Serif', family: 'Aptos Serif', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Calibri', family: 'Calibri', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Calibri Light', family: 'Calibri Light', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Cambria', family: 'Cambria', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Candara', family: 'Candara', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Corbel', family: 'Corbel', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Segoe UI', family: 'Segoe UI', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Segoe UI Light', family: 'Segoe UI Light', category: 'Oficina Moderna', source: 'looma' },
  { label: 'Segoe UI Semibold', family: 'Segoe UI Semibold', category: 'Oficina Moderna', source: 'looma' },

  // Sans-Serif Clásicas y Geométricas
  { label: 'Arial', family: 'Arial', category: 'Sans-Serif', source: 'looma' },
  { label: 'Arial Black', family: 'Arial Black', category: 'Sans-Serif', source: 'looma' },
  { label: 'Arial Narrow', family: 'Arial Narrow', category: 'Sans-Serif', source: 'looma' },
  { label: 'Helvetica', family: 'Helvetica', category: 'Sans-Serif', source: 'looma' },
  { label: 'Inter', family: 'Inter', category: 'Sans-Serif', source: 'looma' },
  { label: 'Roboto', family: 'Roboto', category: 'Sans-Serif', source: 'looma' },
  { label: 'Open Sans', family: 'Open Sans', category: 'Sans-Serif', source: 'looma' },
  { label: 'Montserrat', family: 'Montserrat', category: 'Sans-Serif', source: 'looma' },
  { label: 'Lato', family: 'Lato', category: 'Sans-Serif', source: 'looma' },
  { label: 'Poppins', family: 'Poppins', category: 'Sans-Serif', source: 'looma' },
  { label: 'Verdana', family: 'Verdana', category: 'Sans-Serif', source: 'looma' },
  { label: 'Tahoma', family: 'Tahoma', category: 'Sans-Serif', source: 'looma' },
  { label: 'Trebuchet MS', family: 'Trebuchet MS', category: 'Sans-Serif', source: 'looma' },
  { label: 'Century Gothic', family: 'Century Gothic', category: 'Sans-Serif', source: 'looma' },
  { label: 'Franklin Gothic Medium', family: 'Franklin Gothic Medium', category: 'Sans-Serif', source: 'looma' },
  { label: 'Gill Sans', family: 'Gill Sans', category: 'Sans-Serif', source: 'looma' },
  { label: 'Bahnschrift', family: 'Bahnschrift', category: 'Sans-Serif', source: 'looma' },

  // Serif Editoriales y Académicas
  { label: 'Times New Roman', family: 'Times New Roman', category: 'Serif Editorial', source: 'looma' },
  { label: 'Georgia', family: 'Georgia', category: 'Serif Editorial', source: 'looma' },
  { label: 'Garamond', family: 'Garamond', category: 'Serif Editorial', source: 'looma' },
  { label: 'Palatino Linotype', family: 'Palatino Linotype', category: 'Serif Editorial', source: 'looma' },
  { label: 'Book Antiqua', family: 'Book Antiqua', category: 'Serif Editorial', source: 'looma' },
  { label: 'Bookman Old Style', family: 'Bookman Old Style', category: 'Serif Editorial', source: 'looma' },
  { label: 'Constantia', family: 'Constantia', category: 'Serif Editorial', source: 'looma' },
  { label: 'Baskerville', family: 'Baskerville', category: 'Serif Editorial', source: 'looma' },
  { label: 'Didot', family: 'Didot', category: 'Serif Editorial', source: 'looma' },
  { label: 'Sitka Text', family: 'Sitka Text', category: 'Serif Editorial', source: 'looma' },

  // Monoespaciadas y Técnicas
  { label: 'Consolas', family: 'Consolas', category: 'Monoespaciadas', source: 'looma' },
  { label: 'Cascadia Code', family: 'Cascadia Code', category: 'Monoespaciadas', source: 'looma' },
  { label: 'Courier New', family: 'Courier New', category: 'Monoespaciadas', source: 'looma' },
  { label: 'Lucida Console', family: 'Lucida Console', category: 'Monoespaciadas', source: 'looma' },
  { label: 'Fira Code', family: 'Fira Code', category: 'Monoespaciadas', source: 'looma' },

  // Display, Títulos y Caligrafía
  { label: 'Impact', family: 'Impact', category: 'Display y Creativas', source: 'looma' },
  { label: 'Copperplate Gothic Light', family: 'Copperplate Gothic Light', category: 'Display y Creativas', source: 'looma' },
  { label: 'Segoe Script', family: 'Segoe Script', category: 'Display y Creativas', source: 'looma' },
  { label: 'Segoe Print', family: 'Segoe Print', category: 'Display y Creativas', source: 'looma' },
  { label: 'Brush Script MT', family: 'Brush Script MT', category: 'Display y Creativas', source: 'looma' },
  { label: 'Comic Sans MS', family: 'Comic Sans MS', category: 'Display y Creativas', source: 'looma' },
];

export const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];

export const UNDERLINE_STYLES: Array<{
  id: 'solid' | 'double' | 'dotted' | 'dashed' | 'wavy' | 'none';
  label: string;
  previewClass: string;
}> = [
  { id: 'solid', label: 'Subrayado simple', previewClass: 'border-b-2 border-solid border-neutral-800' },
  { id: 'double', label: 'Subrayado doble', previewClass: 'border-b-4 border-double border-neutral-800' },
  { id: 'dotted', label: 'Subrayado punteado', previewClass: 'border-b-2 border-dotted border-neutral-800' },
  { id: 'dashed', label: 'Subrayado con guiones', previewClass: 'border-b-2 border-dashed border-neutral-800' },
  { id: 'wavy', label: 'Subrayado ondulado', previewClass: 'underline decoration-wavy decoration-neutral-800' },
  { id: 'none', label: 'Ninguno (Quitar subrayado)', previewClass: '' },
];

export const TEXT_EFFECTS: Array<{
  id: string;
  name: string;
  sampleStyle: React.CSSProperties;
}> = [
  {
    id: 'shadow-blue',
    name: 'Resplandor Azure Looma',
    sampleStyle: { color: '#2F6BFF', fontWeight: 700, textShadow: '1px 1px 3px rgba(47,107,255,0.4)' },
  },
  {
    id: 'glow-gold',
    name: 'Iluminado Dorado',
    sampleStyle: { color: '#b45309', fontWeight: 700, backgroundColor: '#fef3c7', padding: '0 4px', borderRadius: '2px' },
  },
  {
    id: 'reflection-cyan',
    name: 'Reflejo Cian',
    sampleStyle: { color: '#0369a1', fontWeight: 700, fontStyle: 'italic' },
  },
  {
    id: 'outline-coral',
    name: 'Contorno Coral',
    sampleStyle: { color: '#c2410c', fontWeight: 700, textDecoration: 'underline' },
  },
  {
    id: 'badge-emerald',
    name: 'Insignia Esmeralda',
    sampleStyle: { color: '#047857', fontWeight: 700, backgroundColor: '#d1fae5', padding: '0 4px', borderRadius: '2px' },
  },
  {
    id: 'royal-purple',
    name: 'Púrpura Estelar',
    sampleStyle: { color: '#6d28d9', fontWeight: 700, backgroundColor: '#ede9fe', padding: '0 4px', borderRadius: '2px' },
  },
];

export const QUICK_STYLES = [
  { id: 'normal', label: 'Normal', font: 'Arial', size: 11, bold: false, italic: false, color: '#000000', level: null, uppercase: false },
  { id: 'sin-espaciado', label: 'Sin espaciado', font: 'Arial', size: 11, bold: false, italic: false, color: '#000000', level: 'no-space', uppercase: false },
  { id: 'titulo-1', label: 'Título 1', font: 'Arial', size: 20, bold: true, italic: false, color: '#2F6BFF', level: 'first', uppercase: false },
  { id: 'titulo-2', label: 'Título 2', font: 'Arial', size: 16, bold: true, italic: false, color: '#2f5496', level: 'second', uppercase: false },
  { id: 'titulo-3', label: 'Título 3', font: 'Arial', size: 14, bold: true, italic: false, color: '#1f3763', level: 'third', uppercase: false },
  { id: 'titulo-4', label: 'Título 4', font: 'Arial', size: 12, bold: true, italic: true, color: '#2f5496', level: 'fourth', uppercase: false },
  { id: 'titulo-5', label: 'Título 5', font: 'Arial', size: 11, bold: true, italic: false, color: '#1f3763', level: 'fifth', uppercase: false },
  { id: 'titulo-6', label: 'Título 6', font: 'Arial', size: 11, bold: false, italic: true, color: '#595959', level: 'sixth', uppercase: false },
  { id: 'titulo', label: 'Título', font: 'Arial', size: 28, bold: true, italic: false, color: '#0f172a', level: 'title', uppercase: false },
  { id: 'subtitulo', label: 'Subtítulo', font: 'Arial', size: 15, bold: false, italic: false, color: '#595959', level: 'subtitle', uppercase: false },
  { id: 'enfasis-sutil', label: 'Énfasis sutil', font: 'Arial', size: 11, bold: false, italic: true, color: '#595959', level: 'subtle', uppercase: false },
  { id: 'enfasis', label: 'Énfasis', font: 'Arial', size: 11, bold: false, italic: true, color: '#2F6BFF', level: 'emphasis', uppercase: false },
  { id: 'enfasis-intenso', label: 'Énfasis intenso', font: 'Arial', size: 11, bold: true, italic: true, color: '#1d4ed8', level: 'intense-emphasis', uppercase: false },
  { id: 'fuerte', label: 'Fuerte', font: 'Arial', size: 11, bold: true, italic: false, color: '#0f172a', level: 'strong', uppercase: false },
  { id: 'cita', label: 'Cita', font: 'Arial', size: 12, bold: false, italic: true, color: '#404040', level: 'quote', uppercase: false },
  { id: 'cita-destacada', label: 'Cita destacada', font: 'Arial', size: 13, bold: true, italic: true, color: '#2F6BFF', level: 'intense-quote', uppercase: false },
  { id: 'ref-sutil', label: 'Ref. sutil', font: 'Arial', size: 10, bold: false, italic: false, color: '#595959', level: 'subtle-ref', uppercase: true },
  { id: 'ref-intensa', label: 'Ref. intensa', font: 'Arial', size: 10, bold: true, italic: false, color: '#2F6BFF', level: 'intense-ref', uppercase: true },
  { id: 'titulo-libro', label: 'Título libro', font: 'Arial', size: 12, bold: true, italic: true, color: '#0f172a', level: 'book-title', uppercase: false },
  { id: 'parrafo-lista', label: 'Párrafo lista', font: 'Arial', size: 11, bold: false, italic: false, color: '#1e293b', level: 'list-para', uppercase: false },
];

export type QuickStylePreset = (typeof QUICK_STYLES)[number];
export type HomeDialogType = 'clipboard' | 'font' | 'paragraph' | 'styles' | null;
