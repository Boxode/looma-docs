import React from 'react';
import {
  MagnifyingGlass as Search,
  ArrowsLeftRight as Replace,
  Cursor as MousePointer,
  CaretDown as ChevronDown,
  Microphone as Mic,
  PenNib as PenTool,
  SquaresFour,
} from '@/shared/icons';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';

interface EditingAndVoiceGroupProps {
  openDropdown: string | null;
  toggleMenu: (name: string) => void;
  closeMenus: () => void;
}

export const EditingAndVoiceGroup: React.FC<EditingAndVoiceGroupProps> = ({
  openDropdown,
  toggleMenu,
  closeMenus,
}) => {
  const { openNavigationTab, isDictating, setShowSpellcheckModal } = useDocumentStore();

  return (
    <>
      {/* 5. EDICIÓN */}
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative group">
        <div className="flex flex-col space-y-0.5 justify-center h-16">
          <div className="relative flex items-center">
            <button
              onClick={() => openNavigationTab('search')}
              title="Buscar en el documento (Ctrl+F)"
              className="flex items-center space-x-1.5 px-1.5 py-0.5 hover:bg-neutral-200/70 rounded-l text-neutral-700 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 looma-icon" />
              <span className="text-[11px]">Buscar</span>
            </button>
            <button
              onClick={() => toggleMenu('searchMenu')}
              className="px-0.5 py-1 hover:bg-neutral-200/70 rounded-r text-neutral-500 cursor-pointer"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>
            {openDropdown === 'searchMenu' && (
              <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-44 text-xs animate-dropdown">
                <button
                  onClick={() => {
                    openNavigationTab('search');
                    closeMenus();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-50 cursor-pointer"
                >
                  Buscar... (Ctrl+F)
                </button>
                <button
                  onClick={() => {
                    openNavigationTab('outline');
                    closeMenus();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-50 cursor-pointer"
                >
                  Ir a título o sección...
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => openNavigationTab('search')}
            title="Reemplazar texto (Ctrl+H)"
            className="flex items-center space-x-1.5 px-1.5 py-0.5 hover:bg-neutral-200/70 rounded text-neutral-700 cursor-pointer"
          >
            <Replace className="w-3.5 h-3.5 looma-icon" />
            <span className="text-[11px]">Reemplazar</span>
          </button>

          <div className="relative flex items-center">
            <button
              onClick={() => executeCommand.selectAll()}
              title="Seleccionar todo (Ctrl+E)"
              className="flex items-center space-x-1.5 px-1.5 py-0.5 hover:bg-neutral-200/70 rounded-l text-neutral-700 cursor-pointer"
            >
              <MousePointer className="w-3.5 h-3.5 looma-icon" />
              <span className="text-[11px]">Seleccionar</span>
            </button>
            <button
              onClick={() => toggleMenu('selectMenu')}
              className="px-0.5 py-1 hover:bg-neutral-200/70 rounded-r text-neutral-500 cursor-pointer"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>
            {openDropdown === 'selectMenu' && (
              <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-48 text-xs animate-dropdown">
                <button
                  onClick={() => {
                    executeCommand.selectAll();
                    closeMenus();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-50 cursor-pointer"
                >
                  Seleccionar todo (Ctrl+E)
                </button>
                <button
                  onClick={() => {
                    executeCommand.setDrawMode('select');
                    closeMenus();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-50 cursor-pointer"
                >
                  Cursor de selección de texto
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="w-full flex items-center justify-center px-1">
          <span className="text-[10px] text-neutral-500 font-normal">Edición</span>
        </div>
      </div>

      {/* 6. VOZ */}
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative group">
        <button
          onClick={() => executeCommand.toggleDictation()}
          title={isDictating ? 'Detener dictado por voz' : 'Dictar texto por voz'}
          className={`flex flex-col items-center justify-center p-1 rounded h-16 w-14 transition-all cursor-pointer ${
            isDictating
              ? 'bg-red-50 text-red-600 ring-2 ring-red-500 animate-pulse'
              : 'hover:bg-neutral-200/70 text-neutral-800'
          }`}
        >
          <div className="relative">
            <Mic className={`w-6 h-6 ${isDictating ? 'text-red-600' : 'looma-icon'}`} />
            {isDictating && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-600 rounded-full animate-ping" />
            )}
          </div>
          <span className="text-[11px] font-normal mt-0.5">
            {isDictating ? 'Grabando' : 'Dictar'}
          </span>
        </button>
        <span className="text-[10px] text-neutral-500 font-normal">Voz</span>
      </div>

      {/* 7. EDITOR */}
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative group">
        <button
          onClick={() => setShowSpellcheckModal(true)}
          title="Revisor ortográfico y gramatical (F7)"
          className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-12 cursor-pointer"
        >
          <PenTool className="w-6 h-6 looma-icon" />
          <span className="text-[11px] font-normal mt-0.5">Editor</span>
        </button>
        <span className="text-[10px] text-neutral-500 font-normal">Editor</span>
      </div>

      {/* 8. COMPLEMENTOS */}
      <div className="flex flex-col justify-between items-center px-2 relative group">
        <button
          onClick={() => toggleMenu('addins')}
          title="Complementos integrados de Looma Docs"
          className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16 cursor-pointer"
        >
          <SquaresFour className="w-6 h-6 looma-icon" />
          <span className="text-[10px] font-normal mt-0.5 leading-tight">Complementos</span>
        </button>
        <span className="text-[10px] text-neutral-500 font-normal">Complementos</span>

        {openDropdown === 'addins' && (
          <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-2 px-3 z-50 w-64 text-xs animate-dropdown">
            <div className="font-semibold text-neutral-800 mb-1 border-b border-neutral-200 pb-1">
              Complementos locales activos
            </div>
            <div className="space-y-1.5 py-1">
              <button
                onClick={() => {
                  setShowSpellcheckModal(true);
                  closeMenus();
                }}
                className="w-full flex items-center justify-between p-1.5 hover:bg-sky-50 rounded text-left cursor-pointer"
              >
                <div>
                  <div className="font-medium text-neutral-800">Corrector Ortográfico</div>
                  <div className="text-[10px] text-neutral-500">Clic para abrir revisión</div>
                </div>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                  Abrir
                </span>
              </button>
              <button
                onClick={() => {
                  executeCommand.toggleDictation();
                  closeMenus();
                }}
                className="w-full flex items-center justify-between p-1.5 hover:bg-sky-50 rounded text-left cursor-pointer"
              >
                <div>
                  <div className="font-medium text-neutral-800">Dictado por Voz</div>
                  <div className="text-[10px] text-neutral-500">Speech-to-Text en español</div>
                </div>
                <span className="text-[10px] bg-[#2F6BFF]/10 text-[#2F6BFF] px-1.5 py-0.5 rounded font-medium">
                  Iniciar
                </span>
              </button>
              <button
                onClick={() => {
                  executeCommand.readAloud();
                  closeMenus();
                }}
                className="w-full flex items-center justify-between p-1.5 hover:bg-sky-50 rounded text-left cursor-pointer"
              >
                <div>
                  <div className="font-medium text-neutral-800">Lector Inmersivo</div>
                  <div className="text-[10px] text-neutral-500">Leer documento en voz alta</div>
                </div>
                <span className="text-[10px] bg-cyan-100 text-cyan-800 px-1.5 py-0.5 rounded">
                  Escuchar
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
