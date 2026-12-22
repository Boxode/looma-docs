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
