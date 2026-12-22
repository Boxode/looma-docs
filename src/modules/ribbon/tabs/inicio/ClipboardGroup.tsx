import React from 'react';
import {
  ClipboardText as Clipboard,
  Scissors,
  Copy,
  PaintBrush as Paintbrush,
  CaretDown as ChevronDown,
  ArrowSquareOut as ExternalLink,
  FileText,
} from '@/shared/icons';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { HomeDialogType } from './constants';

interface ClipboardGroupProps {
  openDropdown: string | null;
  toggleMenu: (name: string) => void;
  closeMenus: () => void;
  onOpenDialog: (dialog: HomeDialogType) => void;
}

export const ClipboardGroup: React.FC<ClipboardGroupProps> = ({
  openDropdown,
  toggleMenu,
  closeMenus,
  onOpenDialog,
}) => {
  const { formatting, setFormatting } = useDocumentStore();

  return (
    <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 pr-2 relative group">
      <div className="flex items-center space-x-1">
        <div className="relative flex flex-col items-center h-16 w-12">
          <button
            onClick={() => executeCommand.paste()}
            title="Pegar (Ctrl+V)"
            className="flex flex-col items-center justify-center pt-1 pb-0.5 hover:bg-neutral-200/70 active:bg-neutral-300 rounded-t text-neutral-800 w-full flex-1 transition-colors cursor-pointer"
          >
            <Clipboard className="w-5 h-5 looma-icon" />
          </button>
          <button
            onClick={() => toggleMenu('paste')}
            title="Opciones de pegado"
            className="w-full py-0.5 hover:bg-neutral-200/70 rounded-b flex flex-col items-center justify-center text-neutral-800 cursor-pointer"
          >
            <span className="text-[10px] leading-none">Pegar</span>
            <ChevronDown className="w-2.5 h-2.5 text-neutral-500 mt-0.5" />
          </button>

          {openDropdown === 'paste' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-52 text-xs animate-dropdown">
              <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                Opciones de pegado
              </div>
              <button
                onClick={() => {
                  executeCommand.paste();
                  closeMenus();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-sky-50 flex items-center space-x-2 text-neutral-800 cursor-pointer"
              >
                <Clipboard className="w-3.5 h-3.5 looma-icon" />
                <span>Mantener formato de origen (K)</span>
              </button>
              <button
                onClick={() => {
                  executeCommand.pastePlainText();
                  closeMenus();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-sky-50 flex items-center space-x-2 text-neutral-800 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 looma-icon" />
                <span>Conservar solo texto (T)</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col space-y-0.5">
          <button
            onClick={() => executeCommand.cut()}
            title="Cortar (Ctrl+X)"
            className="flex items-center space-x-1.5 px-1.5 py-0.5 hover:bg-neutral-200/70 rounded text-neutral-700 cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5 looma-icon" />
            <span className="text-[11px] hidden sm:inline">Cortar</span>
          </button>
          <button
            onClick={() => executeCommand.copy()}
            title="Copiar (Ctrl+C)"
            className="flex items-center space-x-1.5 px-1.5 py-0.5 hover:bg-neutral-200/70 rounded text-neutral-700 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 looma-icon" />
            <span className="text-[11px] hidden sm:inline">Copiar</span>
          </button>
          <button
            onClick={() => {
              setFormatting({ isPainterActive: true });
              executeCommand.painter(false);
            }}
            onDoubleClick={() => {
              setFormatting({ isPainterActive: true });
              executeCommand.painter(true);
            }}
            title="Copiar formato (Clic una vez, doble clic para aplicar varias veces)"
            className={`flex items-center space-x-1.5 px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
              formatting.isPainterActive
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] font-semibold border border-[#2F6BFF]/40'
                : 'hover:bg-neutral-200/70 text-neutral-700'
            }`}
          >
            <Paintbrush className="w-3.5 h-3.5 looma-icon" />
            <span className="text-[11px] hidden sm:inline">Copiar formato</span>
          </button>
        </div>
      </div>

      <div className="w-full flex items-center justify-between px-1">
        <span className="text-[10px] text-neutral-500 font-normal">Portapapeles</span>
        <button
          onClick={() => onOpenDialog('clipboard')}
          title="Abrir panel del Portapapeles de Looma"
          className="p-0.5 hover:bg-neutral-200 rounded text-neutral-400 hover:text-neutral-700 cursor-pointer"
        >
          <ExternalLink className="w-2.5 h-2.5" />
        </button>
      </div>
    </div>
  );
};
