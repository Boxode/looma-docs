/**
 * Rutas de los logotipos oficiales (carpeta public/brand). Es el único lugar del código que las conoce:
 * si un logo cambia de sitio o de nombre, solo se toca aquí (y en index.html para el favicon).
 */
export type LoomaSuiteAppKey = 'one' | 'docs' | 'sheets' | 'slides' | 'pdf';

export const APP_LOGOS: Record<LoomaSuiteAppKey, { src: string; alt: string }> = {
  one: { src: '/brand/apps/looma-one.svg', alt: 'Looma One' },
  docs: { src: '/brand/apps/looma-docs.svg', alt: 'Looma Docs' },
  sheets: { src: '/brand/apps/looma-sheets.svg', alt: 'Looma Sheets' },
  slides: { src: '/brand/apps/looma-slides.svg', alt: 'Looma Slides' },
  pdf: { src: '/brand/apps/looma-pdf.svg', alt: 'Looma PDF' },
};
