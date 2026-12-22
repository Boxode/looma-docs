import React from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { InstrumentGroup } from '../components/ResponsiveInstrumentDeck';
import {
  FileText,
  BookOpenText as BookOpen,
  GlobeHemisphereWest as Globe,
  CheckSquare,
  Square,
  MagnifyingGlassPlus as ZoomIn,
  CornersOut as Maximize2,
  CornersIn as Minimize2,
  Files as Copy,
} from '@/shared/icons';

export const TabVista: React.FC = () => {
  const {
    metadata,
    setZoom,
    showRuler,
    setShowRuler,
    showMarginIndicators,
    setShowMarginIndicators,
    showNavigationPane,
    setShowNavigationPane,
  } = useDocumentStore();

  const activeView = metadata.zoom === 130 ? 'read' : metadata.zoom === 90 ? 'web' : 'print';

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div editor-component="menu" className="flex items-stretch h-full space-x-1 select-none text-xs">
      {/* 1. Grupo Vistas */}
      <InstrumentGroup id="vista-vistas" label="Vistas" icon={FileText} expandedWidth={220} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-200 pr-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => {
              setZoom(100);
              executeCommand.setEditorReadonly(false);
            }}
            title="Diseño de impresión con hojas físicas"
            className={`flex flex-col items-center justify-center p-1.5 rounded h-14 w-16 transition-colors ${
              activeView === 'print'
                ? 'bg-blue-100 text-office-blue font-semibold border border-blue-300'
                : 'hover:bg-neutral-100 text-neutral-800'
            }`}
          >
            <FileText className="w-5 h-5 mb-0.5 looma-icon" />
            <span className="text-[10px] leading-tight text-center">Diseño impr.</span>
          </button>
          <button
            onClick={() => {
              setZoom(130);
              executeCommand.setEditorReadonly(true);
            }}
            title="Modo de lectura cómoda (solo lectura)"
            className={`flex flex-col items-center justify-center p-1.5 rounded h-14 w-16 transition-colors ${
              activeView === 'read'
                ? 'bg-blue-100 text-office-blue font-semibold border border-blue-300'
                : 'hover:bg-neutral-100 text-neutral-800'
            }`}
          >
            <BookOpen className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Lectura</span>
          </button>
          <button
            onClick={() => {
              setZoom(90);
              executeCommand.setEditorReadonly(false);
            }}
            title="Diseño Web fluido"
            className={`flex flex-col items-center justify-center p-1.5 rounded h-14 w-16 transition-colors ${
              activeView === 'web'
                ? 'bg-blue-100 text-office-blue font-semibold border border-blue-300'
                : 'hover:bg-neutral-100 text-neutral-800'
            }`}
          >
            <Globe className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Diseño Web</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-400 font-medium">Vistas</span>
      </div>
      </InstrumentGroup>

      {/* 2. Grupo Mostrar */}
      <InstrumentGroup id="vista-mostrar" label="Mostrar" icon={CheckSquare} expandedWidth={165} priority={2}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-200 px-2.5">
        <div className="flex flex-col space-y-1 py-0.5">
          <button
            onClick={() => {
              const next = !showRuler;
              setShowRuler(next);
              executeCommand.toggleRuler();
            }}
            className="flex items-center space-x-1.5 text-neutral-700 hover:text-neutral-900 cursor-pointer"
          >
            {showRuler ? (
              <CheckSquare weight="fill" className="w-3.5 h-3.5 text-office-blue" />
            ) : (
              <Square className="w-3.5 h-3.5 text-neutral-400 looma-icon" />
            )}
            <span className="text-[11px]">Regla graduada</span>
          </button>
          <button
            onClick={() => {
              const next = !showMarginIndicators;
              setShowMarginIndicators(next);
              executeCommand.toggleMarginIndicators(next);
            }}
            className="flex items-center space-x-1.5 text-neutral-700 hover:text-neutral-900 cursor-pointer"
          >
            {showMarginIndicators ? (
              <CheckSquare weight="fill" className="w-3.5 h-3.5 text-office-blue" />
            ) : (
              <Square className="w-3.5 h-3.5 text-neutral-400 looma-icon" />
            )}
            <span className="text-[11px]">Aristas de margen</span>
          </button>
          <button
            onClick={() => setShowNavigationPane(!showNavigationPane)}
            className="flex items-center space-x-1.5 text-neutral-700 hover:text-neutral-900 cursor-pointer"
          >
            {showNavigationPane ? (
              <CheckSquare weight="fill" className="w-3.5 h-3.5 text-office-blue" />
            ) : (
              <Square className="w-3.5 h-3.5 text-neutral-400 looma-icon" />
            )}
            <span className="text-[11px]">Panel navegación</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-400 font-medium">Mostrar</span>
      </div>
      </InstrumentGroup>

      {/* 3. Grupo Zoom */}
      <InstrumentGroup id="vista-zoom" label="Zoom" icon={ZoomIn} expandedWidth={265} priority={3}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-200 px-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => setZoom(100)}
            title="Restablecer Zoom al 100%"
            className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-14"
          >
            <ZoomIn className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center font-bold">100%</span>
          </button>
          <button
            onClick={() => setZoom(75)}
            title="Ajustar a una página completa"
            className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-14"
          >
            <FileText className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">1 página</span>
          </button>
          <button
            onClick={() => setZoom(60)}
            title="Varias páginas en pantalla"
            className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-14"
          >
            <Copy className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Varias pág.</span>
          </button>
          <button
            onClick={() => setZoom(125)}
            title="Ajustar al ancho de página"
            className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-16"
          >
            <FileText className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Ancho pág.</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-400 font-medium">Zoom</span>
      </div>
      </InstrumentGroup>

      {/* 4. Grupo Ventana */}
      <InstrumentGroup id="vista-ventana" label="Ventana" icon={Maximize2} expandedWidth={95} priority={4}>
      <div className="flex flex-col justify-between items-center px-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={handleToggleFullscreen}
            title="Pantalla completa (Modo inmersivo F11)"
            className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-16"
          >
            <Maximize2 className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Pantalla compl.</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-400 font-medium">Ventana</span>
      </div>
      </InstrumentGroup>
    </div>
  );
};
