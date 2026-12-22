import React from 'react';
import { WarningCircle, MagnifyingGlass, Sparkle, X } from '@/shared/icons';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import {
  fontDisplayName,
  openFontDownloadSearch,
  openGoogleFontsSearch,
  substituteMissingFontsInEditor,
} from '../services/fontCheckService';

export const MissingFontsBanner: React.FC = () => {
  const { missingFonts, setMissingFonts, uiLanguage } = useDocumentStore();

  if (!missingFonts || missingFonts.length === 0) return null;

  const isEn = uiLanguage === 'en';

  const handleSubstituteAll = async () => {
    // Un .docx se muestra y edita en el motor nativo (Rust); el resto, en el editor de canvas.
    const inFidelity = Boolean(useDocumentStore.getState().externalDocxBase64);
    let replaced = false;
    if (inFidelity) {
      replaced = await new Promise<boolean>((resolve) => {
        const timer = window.setTimeout(() => resolve(false), 8000);
        window.dispatchEvent(
          new CustomEvent('looma:replace-fonts', {
            detail: {
              fonts: missingFonts,
              fallback: 'Arial',
              done: (ok: boolean) => {
                window.clearTimeout(timer);
                resolve(ok);
              },
            },
          })
        );
      });
    } else {
      replaced = substituteMissingFontsInEditor(missingFonts, 'Arial');
    }
    setMissingFonts([]);
    useToastStore.getState().showToast({
      type: 'success',
      title: isEn ? 'Fonts substituted' : 'Tipografías sustituidas',
      description: replaced
        ? isEn
          ? 'Missing fonts were replaced with Arial across the document.'
          : 'Las tipografías faltantes se sustituyeron por Arial en todo el documento.'
        : isEn
        ? 'No font changes were needed.'
        : 'No fue necesario modificar el documento.',
    });
  };

  return (
    <div
      role="status"
      className="bg-[#FFFBEB] dark:bg-[#1E1910] border-b border-amber-500/40 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 z-20"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
        <WarningCircle weight="fill" className="w-4 h-4 text-amber-500 shrink-0" />
        <span className="font-semibold text-amber-950 dark:text-amber-200">
          {missingFonts.length === 1
            ? isEn
              ? `The font "${fontDisplayName(missingFonts[0])}" is not installed on this computer.`
              : `La tipografía «${fontDisplayName(missingFonts[0])}» no está instalada en tu equipo.`
            : isEn
            ? `${missingFonts.length} document fonts are not installed on this computer:`
            : `${missingFonts.length} tipografías del documento no están instaladas en tu equipo:`}
        </span>

        <div className="flex items-center flex-wrap gap-1.5">
          {missingFonts.map((font) => (
            <div
              key={font}
              className="inline-flex items-center gap-1 bg-amber-500/12 border border-amber-500/35 px-2 py-0.5 rounded-[2px]"
            >
              <span className="font-mono text-[11px] font-semibold text-amber-900 dark:text-amber-100">
                {fontDisplayName(font)}
              </span>
              <button
                type="button"
                onClick={() => openGoogleFontsSearch(fontDisplayName(font))}
                title={isEn ? `Search "${fontDisplayName(font)}" on Google Fonts` : `Buscar "${fontDisplayName(font)}" en Google Fonts`}
                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#2F6BFF] hover:underline cursor-pointer ml-1"
              >
                <MagnifyingGlass className="w-3 h-3" />
                <span>Google Fonts</span>
              </button>
              <span className="text-amber-400">·</span>
              <button
                type="button"
                onClick={() => openFontDownloadSearch(fontDisplayName(font))}
                title={isEn ? `Search and install "${fontDisplayName(font)}"` : `Buscar e instalar "${fontDisplayName(font)}"`}
                className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
              >
                {isEn ? 'Install' : 'Instalar'}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void handleSubstituteAll()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#2F6BFF] hover:bg-[#1E56E5] text-white text-[11px] font-semibold transition-colors cursor-pointer"
        >
          <Sparkle weight="fill" className="w-3 h-3" />
          <span>{isEn ? 'Use Arial instead' : 'Sustituir por Arial'}</span>
        </button>
        <button
          type="button"
          onClick={() => setMissingFonts([])}
          title={isEn ? 'Dismiss' : 'Cerrar aviso'}
          className="p-1 rounded-[2px] text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 cursor-pointer"
        >
          <X weight="bold" className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
