import { useDocumentStore } from '../store/useDocumentStore';
import { TRANSLATIONS, TranslationKey } from '@/shared/i18n/translations';

/** Traducciones en el idioma elegido por el usuario (guardado en el estado del documento). */
export function useTranslation() {
  const uiLanguage = useDocumentStore((s) => s.uiLanguage);
  const setUiLanguage = useDocumentStore((s) => s.setUiLanguage);
  const dict = TRANSLATIONS[uiLanguage];
  const t = (key: TranslationKey): string => dict[key];
  return { t, uiLanguage, setUiLanguage };
}
