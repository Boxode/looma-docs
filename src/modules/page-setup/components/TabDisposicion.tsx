import React, { useState, useRef, useEffect } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { PagePaperSize, PageOrientation } from '@/modules/document/types';
import { PageSetupModal } from './PageSetupModal';
import { InstrumentGroup } from '@/modules/ribbon/components/ResponsiveInstrumentDeck';
import {
  Ruler,
  ArrowsClockwise,
  FileText,
  Columns,
  CaretDown,
  FilePlus,
  ListNumbers,
  Check,
  ArrowSquareOut,
  SlidersHorizontal,
} from '@/shared/icons';

export const TabDisposicion: React.FC = () => {
  const {
    pageSetup,
    setPageSetup,
    formatting,
    setFormatting,
    showRuler,
    setShowRuler,
    showMarginIndicators,
    setShowMarginIndicators,
  } = useDocumentStore();
  const [showMarginsMenu, setShowMarginsMenu] = useState(false);
  const [showOrientationMenu, setShowOrientationMenu] = useState(false);
  const [showSizeMenu, setShowSizeMenu] = useState(false);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [showBreaksMenu, setShowBreaksMenu] = useState(false);
  const [showLineNumMenu, setShowLineNumMenu] = useState(false);
  const [showPageSetupDialog, setShowPageSetupDialog] = useState(false);
  const [pageSetupTab, setPageSetupTab] = useState<'margenes' | 'papel' | 'diseno'>('margenes');
  const containerRef = useRef<HTMLDivElement>(null);

  const closeAllMenus = () => {
    setShowMarginsMenu(false);
    setShowOrientationMenu(false);
    setShowSizeMenu(false);
    setShowColumnsMenu(false);
    setShowBreaksMenu(false);
    setShowLineNumMenu(false);
  };

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-looma-group-flyout]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeAllMenus();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAllMenus();
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const applyMargins = (top: number, bottom: number, left: number, right: number) => {
    setPageSetup({
      margins: { ...pageSetup.margins, top, bottom, left, right },
    });
    executeCommand.setMargins(top, right, bottom, left);
    setShowMarginsMenu(false);
  };

  const applyOrientation = (orientation: PageOrientation) => {
    const isCurrentlyPortrait = pageSetup.orientation === 'portrait';
    const willBePortrait = orientation === 'portrait';

    let width = pageSetup.width;
    let height = pageSetup.height;

    if (isCurrentlyPortrait !== willBePortrait) {
      width = pageSetup.height;
      height = pageSetup.width;
    }

    setPageSetup({ orientation, width, height });
    executeCommand.paperSize(width, height);
    executeCommand.paperDirection(orientation);
    setShowOrientationMenu(false);
  };

  const applyPaperSize = (paperSize: PagePaperSize) => {
    const sizeMap: Record<PagePaperSize, [number, number]> = {
      letter: [816, 1056],
      a4: [794, 1123],
      legal: [816, 1344],
      executive: [696, 1008],
      a5: [559, 794],
      a3: [1123, 1587],
      b5: [688, 971],
      tabloid: [1056, 1632],
      folio: [816, 1248],
      envelope10: [396, 912],
      postcard: [384, 576],
      custom: [pageSetup.width, pageSetup.height],
    };

    let [width, height] = sizeMap[paperSize] || [816, 1056];

    if (pageSetup.orientation === 'landscape') {
      const temp = width;
      width = height;
      height = temp;
    }

    setPageSetup({ paperSize, width, height });
    executeCommand.paperSize(width, height);
    setShowSizeMenu(false);
  };

  const applyColumns = (cols: number) => {
    setPageSetup({ columns: cols });
    executeCommand.setColumns(cols);
    setShowColumnsMenu(false);
  };

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs"
    >
      {/* 1. Grupo Configurar Página */}
      <InstrumentGroup id="disp-config" label="Página" icon={Ruler} expandedWidth={485} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-slate-200 pr-2">
        <div className="flex items-center space-x-1 relative">
          {/* Desplegable de Márgenes */}
          <div className="relative">
            <button
              onClick={() => {
                const next = !showMarginsMenu;
                closeAllMenus();
                setShowMarginsMenu(next);
              }}
              title="Márgenes de página"
              className="flex flex-col items-center justify-center p-1.5 hover:bg-[#2F6BFF]/10 rounded-lg text-slate-800 h-15 w-15 transition-colors"
            >
              <Ruler weight="duotone" className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight font-medium">
                <span>Márgenes</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-slate-500" />
              </div>
            </button>
            {showMarginsMenu && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-slate-300 shadow-2xl rounded-xl py-1.5 z-50 w-64 text-xs animate-dropdown">
                <button
                  onClick={() => applyMargins(95, 95, 113, 113)}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col"
                >
                  <span className="font-semibold text-slate-800">Normal (Predeterminado de Word)</span>
                  <span className="text-[10px] text-slate-500">
                    Sup: 2.5 cm · Inf: 2.5 cm · Izq: 3.0 cm · Der: 3.0 cm
                  </span>
                </button>
                <button
                  onClick={() => applyMargins(96, 96, 96, 96)}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col"
                >
                  <span className="font-semibold text-slate-800">Normal (1 pulgada / 2.54 cm)</span>
                  <span className="text-[10px] text-slate-500">
                    Sup/Inf: 2.54 cm · Izq/Der: 2.54 cm
                  </span>
                </button>
                <button
                  onClick={() => applyMargins(48, 48, 48, 48)}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col"
                >
                  <span className="font-semibold text-slate-800">Estrecho (1.27 cm)</span>
                  <span className="text-[10px] text-slate-500">
                    Sup/Inf: 1.27 cm · Izq/Der: 1.27 cm
                  </span>
                </button>
                <button
                  onClick={() => applyMargins(96, 96, 72, 72)}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col"
                >
                  <span className="font-semibold text-slate-800">Moderado</span>
                  <span className="text-[10px] text-slate-500">
                    Sup/Inf: 2.54 cm · Izq/Der: 1.91 cm
                  </span>
                </button>
                <button
                  onClick={() => applyMargins(96, 96, 192, 192)}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col"
                >
                  <span className="font-semibold text-slate-800">Ancho</span>
                  <span className="text-[10px] text-slate-500">
                    Sup/Inf: 2.54 cm · Izq/Der: 5.08 cm
                  </span>
                </button>
                <button
                  onClick={() => applyMargins(96, 96, 120, 96)}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col"
                >
                  <span className="font-semibold text-slate-800">Reflejado (Libro)</span>
                  <span className="text-[10px] text-slate-500">
                    Sup/Inf: 2.54 cm · Interior: 3.18 cm · Exterior: 2.54 cm
                  </span>
                </button>
                <button
                  onClick={() => applyMargins(96, 96, 120, 120)}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col"
                >
                  <span className="font-semibold text-slate-800">Office 2003 (Clásico)</span>
                  <span className="text-[10px] text-slate-500">
                    Sup/Inf: 2.54 cm · Izq/Der: 3.18 cm
                  </span>
                </button>
                <button
                  onClick={() => {
                    closeAllMenus();
                    setPageSetupTab('margenes');
                    setShowPageSetupDialog(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold border-t border-slate-100 mt-1"
                >
                  Márgenes personalizados...
                </button>
              </div>
            )}
          </div>

          {/* Desplegable de Orientación */}
          <div className="relative">
            <button
              onClick={() => {
                const next = !showOrientationMenu;
                closeAllMenus();
                setShowOrientationMenu(next);
              }}
              title="Orientación de página"
              className="flex flex-col items-center justify-center p-1.5 hover:bg-[#2F6BFF]/10 rounded-lg text-slate-800 h-15 w-15 transition-colors"
            >
              <ArrowsClockwise weight="duotone" className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight font-medium">
                <span>Orientac.</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-slate-500" />
              </div>
            </button>
            {showOrientationMenu && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-slate-300 shadow-2xl rounded-xl py-1.5 z-50 w-40 text-xs animate-dropdown">
                <button
                  onClick={() => applyOrientation('portrait')}
                  className={`w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex items-center justify-between ${
                    pageSetup.orientation === 'portrait'
                      ? 'font-bold text-[#2F6BFF] bg-[#2F6BFF]/10'
                      : 'text-slate-700'
                  }`}
                >
                  <span>Vertical</span>
                  {pageSetup.orientation === 'portrait' && (
                    <Check weight="bold" className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  onClick={() => applyOrientation('landscape')}
                  className={`w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex items-center justify-between ${
                    pageSetup.orientation === 'landscape'
                      ? 'font-bold text-[#2F6BFF] bg-[#2F6BFF]/10'
                      : 'text-slate-700'
                  }`}
                >
                  <span>Horizontal</span>
                  {pageSetup.orientation === 'landscape' && (
                    <Check weight="bold" className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Desplegable de Tamaño */}
          <div className="relative">
            <button
              onClick={() => {
                const next = !showSizeMenu;
                closeAllMenus();
                setShowSizeMenu(next);
              }}
              title="Tamaño de papel"
              className="flex flex-col items-center justify-center p-1.5 hover:bg-[#2F6BFF]/10 rounded-lg text-slate-800 h-15 w-15 transition-colors"
            >
              <FileText weight="duotone" className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight font-medium">
                <span>Tamaño</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-slate-500" />
              </div>
            </button>
            {showSizeMenu && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-slate-300 shadow-2xl rounded-xl py-1.5 z-50 w-60 max-h-80 overflow-y-auto text-xs animate-dropdown">
                {[
                  { id: 'letter', name: 'Carta (Letter)', dim: '21.59 × 27.94 cm' },
                  { id: 'a4', name: 'A4 (ISO 216)', dim: '21.00 × 29.70 cm' },
                  { id: 'legal', name: 'Oficio (Legal)', dim: '21.59 × 35.56 cm' },
                  { id: 'executive', name: 'Ejecutivo', dim: '18.41 × 26.67 cm' },
                  { id: 'a5', name: 'A5', dim: '14.80 × 21.00 cm' },
                  { id: 'a3', name: 'A3 (Doble A4)', dim: '29.70 × 42.00 cm' },
                  { id: 'b5', name: 'B5 (JIS / ISO)', dim: '18.20 × 25.70 cm' },
                  { id: 'tabloid', name: 'Tabloide / Doble Carta', dim: '27.94 × 43.18 cm' },
                  { id: 'folio', name: 'Folio / F4', dim: '21.59 × 33.02 cm' },
                  { id: 'envelope10', name: 'Sobre #10', dim: '10.48 × 24.13 cm' },
                  { id: 'postcard', name: 'Tarjeta Postal', dim: '10.16 × 15.24 cm' },
                ].map((sz) => (
                  <button
                    key={sz.id}
                    onClick={() => applyPaperSize(sz.id as PagePaperSize)}
                    className={`w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col ${
                      pageSetup.paperSize === sz.id
                        ? 'bg-[#2F6BFF]/10 text-[#2F6BFF] font-bold'
                        : 'text-slate-700'
                    }`}
                  >
                    <span>{sz.name}</span>
                    <span className="text-[10px] text-slate-500 font-normal">{sz.dim}</span>
                  </button>
                ))}
                <button
                  onClick={() => {
                    closeAllMenus();
                    setPageSetupTab('papel');
                    setShowPageSetupDialog(true);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold border-t border-slate-100 mt-1 sticky bottom-0 bg-white"
                >
                  Más tamaños de papel...
                </button>
              </div>
            )}
          </div>

          {/* Desplegable de Columnas */}
          <div className="relative">
            <button
              onClick={() => {
                const next = !showColumnsMenu;
                closeAllMenus();
                setShowColumnsMenu(next);
              }}
              title="Dividir texto en columnas"
              className="flex flex-col items-center justify-center p-1.5 hover:bg-[#2F6BFF]/10 rounded-lg text-slate-800 h-15 w-15 transition-colors"
            >
              <Columns weight="duotone" className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight font-medium">
                <span>Columnas</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-slate-500" />
              </div>
            </button>
            {showColumnsMenu && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-slate-300 shadow-2xl rounded-xl py-1.5 z-50 w-40 text-xs animate-dropdown">
                {[
                  { count: 1, label: 'Una columna' },
                  { count: 2, label: 'Dos columnas' },
                  { count: 3, label: 'Tres columnas' },
                ].map((col) => (
                  <button
                    key={col.count}
                    onClick={() => applyColumns(col.count)}
                    className={`w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex items-center justify-between ${
                      pageSetup.columns === col.count
                        ? 'font-bold text-[#2F6BFF]'
                        : 'text-slate-700'
                    }`}
                  >
                    <span>{col.label}</span>
                    {pageSetup.columns === col.count && (
                      <Check weight="bold" className="w-3.5 h-3.5" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Desplegable de Saltos */}
          <div className="relative">
            <button
              onClick={() => {
                const next = !showBreaksMenu;
                closeAllMenus();
                setShowBreaksMenu(next);
              }}
              title="Insertar saltos de página o sección"
              className="flex flex-col items-center justify-center p-1.5 hover:bg-[#2F6BFF]/10 rounded-lg text-slate-800 h-15 w-15 transition-colors"
            >
              <FilePlus weight="duotone" className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight font-medium">
                <span>Saltos</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-slate-500" />
              </div>
            </button>
            {showBreaksMenu && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-slate-300 shadow-2xl rounded-xl py-1.5 z-50 w-44 text-xs animate-dropdown">
                <button
                  onClick={() => {
                    executeCommand.pageBreak();
                    setShowBreaksMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 font-medium"
                >
                  Salto de página
                </button>
                <button
                  onClick={() => {
                    executeCommand.pageBreak();
                    setShowBreaksMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 text-slate-600"
                >
                  Salto de sección (Página siguiente)
                </button>
              </div>
            )}
          </div>

          {/* Números de Línea */}
          <div className="relative">
            <button
              onClick={() => {
                const next = !showLineNumMenu;
                closeAllMenus();
                setShowLineNumMenu(next);
              }}
              title="Numeración de líneas en el margen"
              className={`flex flex-col items-center justify-center p-1.5 rounded-lg h-15 w-16 transition-colors ${
                pageSetup.hasLineNumbers
                  ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] font-semibold border border-[#2F6BFF]/40'
                  : 'hover:bg-[#2F6BFF]/10 text-slate-800'
              }`}
            >
              <ListNumbers weight="duotone" className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight font-medium">
                <span>Núm. línea</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-slate-500" />
              </div>
            </button>
            {showLineNumMenu && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-slate-300 shadow-2xl rounded-xl py-1.5 z-50 w-40 text-xs animate-dropdown">
                <button
                  onClick={() => {
                    executeCommand.setLineNumbers(false);
                    setShowLineNumMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex items-center justify-between"
                >
                  <span>Ninguno</span>
                  {!pageSetup.hasLineNumbers && <Check weight="bold" className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => {
                    executeCommand.setLineNumbers(true);
                    setShowLineNumMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex items-center justify-between"
                >
                  <span>Continuo</span>
                  {pageSetup.hasLineNumbers && <Check weight="bold" className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>

          {/* Botón directo de Cuadro de Diálogo Configurar Página */}
          <button
            onClick={() => {
              closeAllMenus();
              setPageSetupTab('margenes');
              setShowPageSetupDialog(true);
            }}
            title="Abrir cuadro completo de Configurar página"
            className="flex flex-col items-center justify-center p-1.5 hover:bg-[#2F6BFF]/10 rounded-lg text-slate-800 h-15 w-16 transition-colors"
          >
            <SlidersHorizontal weight="duotone" className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight font-medium text-center">
              Ajustes pág.
            </span>
          </button>
        </div>

        <div className="w-full flex items-center justify-between px-1">
          <span className="text-[10px] text-slate-400 font-medium">Configurar página</span>
          <button
            onClick={() => {
              setPageSetupTab('margenes');
              setShowPageSetupDialog(true);
            }}
            title="Abrir Configurar página"
            className="p-0.5 hover:bg-slate-200 rounded text-slate-400 hover:text-[#2F6BFF]"
          >
            <ArrowSquareOut className="w-3 h-3" />
          </button>
        </div>
      </div>
      </InstrumentGroup>

      {/* 2. Grupo Espaciado de Párrafo */}
      <InstrumentGroup id="disp-parrafo" label="Párrafo" icon={SlidersHorizontal} expandedWidth={175} priority={2}>
      <div className="flex flex-col justify-between items-center px-3">
        <div className="flex items-center space-x-4 pt-1">
          <div className="flex flex-col space-y-1">
            <span className="text-[10px] font-semibold text-slate-600">
              Espaciado de Párrafo (pt)
            </span>
            <div className="flex items-center space-x-2 text-[11px]">
              <span className="w-14 text-slate-500">Anterior:</span>
              <input
                type="number"
                min={0}
                max={72}
                step={2}
                value={formatting.spacingBefore}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  setFormatting({ spacingBefore: val });
                  executeCommand.spacingBefore(val);
                }}
                className="w-16 h-5 border border-slate-300 rounded px-1 text-center bg-white font-medium"
              />
            </div>
            <div className="flex items-center space-x-2 text-[11px]">
              <span className="w-14 text-slate-500">Posterior:</span>
              <input
                type="number"
                min={0}
                max={72}
                step={2}
                value={formatting.spacingAfter}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  setFormatting({ spacingAfter: val });
                  executeCommand.spacingAfter(val);
                }}
                className="w-16 h-5 border border-slate-300 rounded px-1 text-center bg-white font-medium"
              />
            </div>
          </div>
        </div>
        <span className="text-[10px] text-slate-400 font-medium">Párrafo</span>
      </div>
      </InstrumentGroup>

      {/* Modal Completo de Configurar Página */}
      {showPageSetupDialog && (
        <PageSetupModal
          initialTab={pageSetupTab}
          onClose={() => setShowPageSetupDialog(false)}
        />
      )}
    </div>
  );
};
