import React from 'react';
import {
  CaretDown as ChevronDown,
  Eraser,
  ArrowSquareOut as ExternalLink,
} from '@/shared/icons';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { QUICK_STYLES, QuickStylePreset, HomeDialogType } from './constants';

interface StylesGroupProps {
  openDropdown: string | null;
  toggleMenu: (name: string) => void;
  closeMenus: () => void;
  onApplyStylePreset: (preset: QuickStylePreset) => void;
  onOpenDialog: (dialog: HomeDialogType) => void;
}

export const StylesGroup: React.FC<StylesGroupProps> = ({
  openDropdown,
  toggleMenu,
  closeMenus,
  onApplyStylePreset,
  onOpenDialog,
}) => {
  const { formatting } = useDocumentStore();

  return (
    <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative group">
      <div className="flex items-center space-x-1.5 h-16 relative">
        {QUICK_STYLES.slice(0, 4).map((st) => {
          const isActive =
            (st.level === null && !formatting.titleLevel) || formatting.titleLevel === st.level;
          return (
            <button
              key={st.id}
              onClick={() => onApplyStylePreset(st)}
              title={`${st.label} (${st.font} ${st.size}pt)`}
              className={`h-14 px-2 py-1 border rounded-md flex flex-col justify-between items-center transition-all bg-white shadow-2xs min-w-[78px] cursor-pointer ${
                isActive
                  ? 'border-[#2F6BFF] ring-2 ring-[#2F6BFF]/20 bg-sky-50/30'
                  : 'border-neutral-300 hover:border-neutral-400'
              }`}
            >
              <span
                className="leading-none truncate mt-1"
                style={{
                  color: st.color,
                  fontFamily: st.font,
                  fontWeight: st.bold ? 700 : 400,
                  fontStyle: st.italic ? 'italic' : 'normal',
                  fontSize: `${Math.min(18, Math.max(11, st.size - 1))}px`,
                  textTransform: st.uppercase ? 'uppercase' : 'none',
                }}
              >
                AaBbCc
              </span>
              <span className="text-[9.5px] text-neutral-600 leading-tight truncate max-w-[72px]">
                {st.label}
              </span>
            </button>
          );
        })}

        <button
          onClick={() => toggleMenu('stylesGallery')}
          title="Más estilos de Looma Docs"
          className="h-14 w-5 border border-neutral-300 hover:border-neutral-400 rounded-md flex items-center justify-center bg-white text-neutral-600 hover:bg-neutral-100 cursor-pointer"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>

        {openDropdown === 'stylesGallery' && (
          <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-[440px] max-h-[420px] overflow-y-auto text-xs animate-dropdown">
            <div className="font-semibold text-neutral-700 mb-2 border-b border-neutral-200 pb-1 flex items-center justify-between">
              <span>Galería de estilos (Word / Looma)</span>
              <span className="text-[10px] font-normal text-neutral-400">{QUICK_STYLES.length} estilos</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_STYLES.map((st) => {
                const isActive =
                  (st.level === null && !formatting.titleLevel) || formatting.titleLevel === st.level;
                return (
                  <button
                    key={st.id}
                    onClick={() => onApplyStylePreset(st)}
                    title={`${st.label} · ${st.font} ${st.size}pt`}
                    className={`h-14 border rounded-lg px-1.5 py-1 flex flex-col justify-between items-center text-center transition-all cursor-pointer ${
                      isActive
                        ? 'border-[#2F6BFF] bg-sky-50/60 ring-1 ring-[#2F6BFF]/30'
                        : 'border-neutral-200 hover:border-[#2F6BFF] hover:bg-sky-50/40'
                    }`}
                  >
                    <span
                      className="truncate w-full leading-none mt-1"
                      style={{
                        color: st.color,
                        fontFamily: st.font,
                        fontWeight: st.bold ? 700 : 400,
                        fontStyle: st.italic ? 'italic' : 'normal',
                        fontSize: `${Math.min(16, Math.max(10, st.size - 1))}px`,
                        textTransform: st.uppercase ? 'uppercase' : 'none',
                      }}
                    >
                      AaBbCc
                    </span>
                    <span className="text-[9.5px] text-neutral-600 truncate w-full leading-tight">
                      {st.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="border-t border-neutral-200 mt-2 pt-2 flex justify-between">
              <button
                onClick={() => {
                  executeCommand.clearFormat();
                  closeMenus();
                }}
                className="text-rose-600 hover:underline text-[11px] flex items-center space-x-1 cursor-pointer"
              >
                <Eraser className="w-3 h-3 looma-icon" />
                <span>Borrar formato de selección</span>
              </button>
              <button
                onClick={() => {
                  closeMenus();
                  onOpenDialog('styles');
                }}
                className="text-[#2F6BFF] hover:underline text-[11px] font-medium cursor-pointer"
              >
                Inspector de estilos...
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="w-full flex items-center justify-between px-1">
        <span className="text-[10px] text-neutral-500 font-normal">Estilos</span>
        <button
          onClick={() => onOpenDialog('styles')}
          title="Abrir inspector de Estilos"
          className="p-0.5 hover:bg-neutral-200 rounded text-neutral-400 hover:text-neutral-700 cursor-pointer"
        >
          <ExternalLink className="w-2.5 h-2.5" />
        </button>
      </div>
    </div>
  );
};
