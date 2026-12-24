/** Código de idioma para los servicios en línea, a partir del idioma del documento. */
export function languageCode(documentLanguage: string): string {
  if (/^(es|espa)/i.test(documentLanguage)) return 'es';
  if (/^(en|ingl)/i.test(documentLanguage)) return 'en-US';
  return 'auto';
}
