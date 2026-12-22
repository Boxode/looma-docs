import React, { useMemo, useRef, useEffect } from 'react';
import {
  Printer,
  CaretDown,
  Check,
  GearSix,
  FileText,
  BookOpenText,
  Copy,
  Columns,
  Rows,
  SlidersHorizontal,
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  CornersOut,
} from '@/shared/icons';
import { PagePaperSize } from '@/modules/document/types';
import { PAPER_SIZE_OPTIONS, MARGIN_PRESET_OPTIONS } from '../constants';
import { PrintControlsState } from '../types';

export const PrintSection: React.FC<PrintControlsState> = ({
  printCopies,
  setPrintCopies,
  availablePrinters,
  selectedPrinter,
  setSelectedPrinter,
  printRangeMode,
  setPrintRangeMode,
  customPageRange,
  setCustomPageRange,
  collation,
  setCollation,
  printerSettings,
  setPrinterSettings,
  previewPage,
  setPreviewPage,
  previewZoom,
  setPreviewZoom,
  openPrintDropdown,
  setOpenPrintDropdown,
  applyPrintOrientation,
  applyPrintPaperSize,
  applyPrintMargins,
  onOpenPrinterProps,
  onOpenPageSetup,
  onExportPdf,
  previewPageImages,
  isLoadingPreview,
  pageSetup,
  pageCount,
  documentTitle,
}) => {
  const controlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (controlsRef.current && !controlsRef.current.contains(e.target as Node)) {
        setOpenPrintDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [setOpenPrintDropdown]);

  const currentPaperLabel = useMemo(() => {
    if (pageSetup.paperSize === 'letter') return 'Carta (Letter)';
    if (pageSetup.paperSize === 'a4') return 'A4 (ISO 216)';
    if (pageSetup.paperSize === 'legal') return 'Oficio / Legal';
    if (pageSetup.paperSize === 'executive') return 'Ejecutivo';
    if (pageSetup.paperSize === 'a5') return 'A5';
    return 'Tamaño personalizado';
  }, [pageSetup.paperSize]);

  const currentMarginsLabel = useMemo(() => {
    const { top, left } = pageSetup.margins;
    if (top === 96 && left === 96) return 'Márgenes normales (2.54 cm)';
    if (top === 48 && left === 48) return 'Márgenes estrechos (1.27 cm)';
    if (top === 96 && left === 72) return 'Márgenes moderados';
    if (top === 96 && left === 192) return 'Márgenes anchos';
    return `Personalizados (${(top / 37.8).toFixed(1)} cm)`;
  }, [pageSetup.margins]);

  return (
    <div className="max-w-[1240px] space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Imprimir</h1>
        <div className="text-xs text-slate-500 flex items-center space-x-2">
          <span>Modo de color:</span>
          <span className="font-semibold text-[#2F6BFF] bg-[#2F6BFF]/8 px-2.5 py-0.5 rounded-full border border-[#2F6BFF]/25">
            {printerSettings.colorMode === 'color'
              ? 'Color Completo'
              : printerSettings.colorMode === 'grayscale'
              ? 'Escala de Grises'
              : 'Blanco y Negro'}
          </span>
          <span>•</span>
          <span>Escala: {printerSettings.scalePercent}%</span>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-8 items-start">
        <div ref={controlsRef} className="col-span-4 space-y-4 max-w-[350px]">
          <div className="flex items-center space-x-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
            <button
              onClick={onExportPdf}
              className="w-24 h-16 looma-docs-gradient hover:brightness-110 text-white rounded-xl flex flex-col items-center justify-center p-2 transition-all shadow-sm cursor-pointer"
            >
              <Printer weight="duotone" className="w-6 h-6 mb-0.5" />
              <span className="text-xs font-semibold leading-tight">Imprimir</span>
            </button>

            <div className="flex-1 space-y-1 text-xs text-slate-700">
              <label className="block font-medium text-slate-600">Número de copias:</label>
              <input
                type="number"
                min={1}
                max={99}
                value={printCopies}
                onChange={(e) => setPrintCopies(Math.max(1, Number(e.target.value)))}
                className="w-full h-8 px-2.5 bg-slate-50 border border-slate-300 rounded-lg text-center text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>
          </div>

          <div className="space-y-1.5 relative">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">Impresora</span>
              <span
                className={`text-[10px] font-medium flex items-center space-x-1 ${
                  selectedPrinter.isReady ? 'text-emerald-600' : 'text-amber-600'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full inline-block ${
                    selectedPrinter.isReady ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span>{selectedPrinter.isReady ? 'Conectada' : 'Sin conexión'}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                setOpenPrintDropdown(openPrintDropdown === 'printer' ? null : 'printer')
              }
              className="w-full bg-white border border-slate-300 hover:border-[#2F6BFF] rounded-xl p-2.5 flex items-center justify-between transition-colors shadow-2xs cursor-pointer"
            >
              <div className="flex items-center space-x-2.5 truncate">
                <div className="w-8 h-8 bg-[#2F6BFF]/10 rounded-lg flex items-center justify-center text-[#2F6BFF] relative shrink-0">
                  <Printer weight="duotone" className="w-5 h-5" />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                      selectedPrinter.isReady ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                </div>
                <div className="truncate text-left">
                  <div className="text-xs font-semibold text-slate-800 truncate">
                    {selectedPrinter.name}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {selectedPrinter.status}
                    {selectedPrinter.isDefault ? ' · Predeterminada' : ''}
                  </div>
                </div>
              </div>
              <CaretDown className="w-3.5 h-3.5 text-slate-500 shrink-0 ml-1" />
            </button>

            {openPrintDropdown === 'printer' && (
              <div className="absolute left-0 right-0 top-16 bg-white border border-slate-300 rounded-xl shadow-2xl py-1.5 z-40 text-xs animate-dropdown max-h-64 overflow-y-auto">
                {availablePrinters.map((prn) => (
                  <button
                    key={prn.id}
                    type="button"
                    onClick={() => {
                      setSelectedPrinter(prn);
                      setOpenPrintDropdown(null);
                    }}
                    className={`w-full px-3 py-2 text-left hover:bg-sky-50 flex items-center justify-between cursor-pointer ${
                      selectedPrinter.id === prn.id
                        ? 'bg-sky-50/80 font-semibold text-[#2F6BFF]'
                        : 'text-slate-700'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            prn.isReady ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                        <span className="truncate">{prn.name}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 pl-3">
                        {prn.status}
                        {prn.isDefault ? ' · Predeterminada' : ''}
                      </div>
                    </div>
                    {selectedPrinter.id === prn.id && (
                      <Check weight="bold" className="w-4 h-4 text-[#2F6BFF] shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={onOpenPrinterProps}
                className="text-xs font-medium text-[#2F6BFF] hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <GearSix weight="duotone" className="w-3.5 h-3.5" />
                <span>Propiedades de impresora...</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold text-slate-800">Configuración</div>

            {/* 1. Rango */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPrintDropdown(openPrintDropdown === 'range' ? null : 'range')
                }
                className="w-full bg-white border border-slate-300 hover:border-[#2F6BFF] rounded-lg p-2 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <FileText weight="duotone" className="w-4 h-4 text-[#2F6BFF] shrink-0" />
                  <div className="truncate">
                    <div className="text-xs font-medium text-slate-800">
                      {printRangeMode === 'all' && 'Imprimir todas las páginas'}
                      {printRangeMode === 'current' && 'Imprimir página actual'}
                      {printRangeMode === 'selection' && 'Imprimir selección'}
                      {printRangeMode === 'custom' && 'Impresión personalizada'}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {printRangeMode === 'all'
                        ? `Todo el documento (${pageCount} pág.)`
                        : printRangeMode === 'current'
                        ? `Solo la página ${previewPage}`
                        : 'Intervalo específico de páginas'}
                    </div>
                  </div>
                </div>
                <CaretDown className="w-3.5 h-3.5 text-slate-500 shrink-0 ml-1" />
              </button>

              {openPrintDropdown === 'range' && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl py-1 z-40 text-xs animate-dropdown">
                  {[
                    { id: 'all', label: 'Imprimir todas las páginas', sub: 'Todo el documento completo' },
                    { id: 'selection', label: 'Imprimir selección', sub: 'Solo el texto seleccionado actualmente' },
                    { id: 'current', label: 'Imprimir página actual', sub: 'Imprime únicamente la página visible' },
                    { id: 'custom', label: 'Impresión personalizada', sub: 'Especificar páginas (ej. 1-3, 5)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setPrintRangeMode(opt.id as PrintControlsState['printRangeMode']);
                        setOpenPrintDropdown(null);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-sky-50 flex flex-col cursor-pointer"
                    >
                      <span className="font-semibold text-slate-800">{opt.label}</span>
                      <span className="text-[10px] text-slate-500">{opt.sub}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center space-x-2 text-xs">
              <span className="text-slate-600">Páginas:</span>
              <input
                type="text"
                value={customPageRange}
                onChange={(e) => {
                  setCustomPageRange(e.target.value);
                  if (e.target.value.trim()) setPrintRangeMode('custom');
                }}
                placeholder="Ej. 1-3, 5"
                className="flex-1 h-7 px-2.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>

            {/* 2. Doble cara */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPrintDropdown(openPrintDropdown === 'duplex' ? null : 'duplex')
                }
                className="w-full bg-white border border-slate-300 hover:border-[#2F6BFF] rounded-lg p-2 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <BookOpenText weight="duotone" className="w-4 h-4 text-[#2F6BFF] shrink-0" />
                  <div className="truncate">
                    <div className="text-xs font-medium text-slate-800">
                      {printerSettings.duplexMode === 'none' && 'Imprimir a una cara'}
                      {printerSettings.duplexMode === 'longEdge' && 'Doble cara (Borde largo)'}
                      {printerSettings.duplexMode === 'shortEdge' && 'Doble cara (Borde corto)'}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {printerSettings.duplexMode === 'none'
                        ? 'Imprime solo en una cara de la hoja'
                        : 'Voltea las hojas automáticamente'}
                    </div>
                  </div>
                </div>
                <CaretDown className="w-3.5 h-3.5 text-slate-500 shrink-0 ml-1" />
              </button>

              {openPrintDropdown === 'duplex' && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl py-1 z-40 text-xs animate-dropdown">
                  {[
                    { id: 'none', label: 'Imprimir a una cara', sub: 'Imprime solo en el anverso' },
                    { id: 'longEdge', label: 'Doble cara (Borde largo)', sub: 'Voltea por el borde vertical' },
                    { id: 'shortEdge', label: 'Doble cara (Borde corto)', sub: 'Voltea como bloc de notas' },
                  ].map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setPrinterSettings((prev) => ({
                          ...prev,
                          duplexMode: d.id as 'none' | 'longEdge' | 'shortEdge',
                        }));
                        setOpenPrintDropdown(null);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-sky-50 flex flex-col cursor-pointer"
                    >
                      <span className="font-semibold text-slate-800">{d.label}</span>
                      <span className="text-[10px] text-slate-500">{d.sub}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Intercalado */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPrintDropdown(openPrintDropdown === 'collation' ? null : 'collation')
                }
                className="w-full bg-white border border-slate-300 hover:border-[#2F6BFF] rounded-lg p-2 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <Copy weight="duotone" className="w-4 h-4 text-[#2F6BFF] shrink-0" />
                  <div className="truncate">
                    <div className="text-xs font-medium text-slate-800">
                      {collation === 'collated' ? 'Intercaladas' : 'Sin intercalar'}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {collation === 'collated' ? '1,2,3   1,2,3' : '1,1,1   2,2,2'}
                    </div>
                  </div>
                </div>
                <CaretDown className="w-3.5 h-3.5 text-slate-500 shrink-0 ml-1" />
              </button>

              {openPrintDropdown === 'collation' && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl py-1 z-40 text-xs animate-dropdown">
                  <button
                    type="button"
                    onClick={() => {
                      setCollation('collated');
                      setOpenPrintDropdown(null);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-sky-50 flex flex-col cursor-pointer"
                  >
                    <span className="font-semibold text-slate-800">Intercaladas (1,2,3 · 1,2,3)</span>
                    <span className="text-[10px] text-slate-500">Imprime juegos completos en orden</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCollation('uncollated');
                      setOpenPrintDropdown(null);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-sky-50 flex flex-col cursor-pointer"
                  >
                    <span className="font-semibold text-slate-800">Sin intercalar (1,1,1 · 2,2,2)</span>
                    <span className="text-[10px] text-slate-500">Agrupa copias por número de página</span>
                  </button>
                </div>
              )}
            </div>

            {/* 4. Orientación */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPrintDropdown(openPrintDropdown === 'orientation' ? null : 'orientation')
                }
                className="w-full bg-white border border-slate-300 hover:border-[#2F6BFF] rounded-lg p-2 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <FileText
                    weight="duotone"
                    className={`w-4 h-4 text-[#2F6BFF] shrink-0 transition-transform ${
                      pageSetup.orientation === 'landscape' ? 'rotate-90' : ''
                    }`}
                  />
                  <div className="text-xs font-medium text-slate-800">
                    {pageSetup.orientation === 'landscape'
                      ? 'Orientación horizontal'
                      : 'Orientación vertical'}
                  </div>
                </div>
                <CaretDown className="w-3.5 h-3.5 text-slate-500 shrink-0 ml-1" />
              </button>

              {openPrintDropdown === 'orientation' && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl py-1 z-40 text-xs animate-dropdown">
                  <button
                    type="button"
                    onClick={() => applyPrintOrientation('portrait')}
                    className="w-full px-3 py-2 text-left hover:bg-sky-50 flex items-center justify-between cursor-pointer"
                  >
                    <span>Orientación vertical</span>
                    {pageSetup.orientation === 'portrait' && (
                      <Check weight="bold" className="w-3.5 h-3.5 text-[#2F6BFF]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPrintOrientation('landscape')}
                    className="w-full px-3 py-2 text-left hover:bg-sky-50 flex items-center justify-between cursor-pointer"
                  >
                    <span>Orientación horizontal</span>
                    {pageSetup.orientation === 'landscape' && (
                      <Check weight="bold" className="w-3.5 h-3.5 text-[#2F6BFF]" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* 5. Papel */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPrintDropdown(openPrintDropdown === 'paper' ? null : 'paper')
                }
                className="w-full bg-white border border-slate-300 hover:border-[#2F6BFF] rounded-lg p-2 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <Columns weight="duotone" className="w-4 h-4 text-[#2F6BFF] shrink-0" />
                  <div className="truncate">
                    <div className="text-xs font-medium text-slate-800">{currentPaperLabel}</div>
                    <div className="text-[10px] text-slate-500">
                      {(pageSetup.width / 37.795).toFixed(1)} cm ×{' '}
                      {(pageSetup.height / 37.795).toFixed(1)} cm
                    </div>
                  </div>
                </div>
                <CaretDown className="w-3.5 h-3.5 text-slate-500 shrink-0 ml-1" />
              </button>

              {openPrintDropdown === 'paper' && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl py-1 z-40 text-xs animate-dropdown">
                  {PAPER_SIZE_OPTIONS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPrintPaperSize(p.id as PagePaperSize, p.w, p.h)}
                      className="w-full px-3 py-1.5 text-left hover:bg-sky-50 flex items-center justify-between cursor-pointer"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">{p.name}</div>
                        <div className="text-[10px] text-slate-500">{p.dim}</div>
                      </div>
                      {pageSetup.paperSize === p.id && (
                        <Check weight="bold" className="w-3.5 h-3.5 text-[#2F6BFF]" />
                      )}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPrintDropdown(null);
                      onOpenPageSetup();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-sky-50 text-[#2F6BFF] font-medium border-t border-slate-100 cursor-pointer"
                  >
                    Más tamaños de papel...
                  </button>
                </div>
              )}
            </div>

            {/* 6. Márgenes */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPrintDropdown(openPrintDropdown === 'margins' ? null : 'margins')
                }
                className="w-full bg-white border border-slate-300 hover:border-[#2F6BFF] rounded-lg p-2 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <Rows weight="duotone" className="w-4 h-4 text-[#2F6BFF] shrink-0" />
                  <div className="truncate">
                    <div className="text-xs font-medium text-slate-800">{currentMarginsLabel}</div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Sup: {(pageSetup.margins.top / 37.795).toFixed(2)} cm · Izq:{' '}
                      {(pageSetup.margins.left / 37.795).toFixed(2)} cm
                    </div>
                  </div>
                </div>
                <CaretDown className="w-3.5 h-3.5 text-slate-500 shrink-0 ml-1" />
              </button>

              {openPrintDropdown === 'margins' && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl py-1 z-40 text-xs animate-dropdown">
                  {MARGIN_PRESET_OPTIONS.map((m, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => applyPrintMargins(m.vals[0], m.vals[1], m.vals[2], m.vals[3])}
                      className="w-full px-3 py-1.5 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer"
                    >
                      {m.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPrintDropdown(null);
                      onOpenPageSetup();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-sky-50 text-[#2F6BFF] font-medium border-t border-slate-100 cursor-pointer"
                  >
                    Márgenes personalizados...
                  </button>
                </div>
              )}
            </div>

            {/* 7. Páginas por hoja */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPrintDropdown(openPrintDropdown === 'nup' ? null : 'nup')}
                className="w-full bg-white border border-slate-300 hover:border-[#2F6BFF] rounded-lg p-2 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <FileText weight="duotone" className="w-4 h-4 text-[#2F6BFF] shrink-0" />
                  <div className="text-xs font-medium text-slate-800">
                    {printerSettings.pagesPerSheet === 1
                      ? '1 página por hoja'
                      : `${printerSettings.pagesPerSheet} páginas por hoja`}
                  </div>
                </div>
                <CaretDown className="w-3.5 h-3.5 text-slate-500 shrink-0 ml-1" />
              </button>

              {openPrintDropdown === 'nup' && (
                <div className="absolute left-0 right-0 bottom-full mb-1 bg-white border border-slate-300 rounded-lg shadow-xl py-1 z-40 text-xs animate-dropdown">
                  {[1, 2, 4, 6, 9, 16].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setPrinterSettings((prev) => ({
                          ...prev,
                          pagesPerSheet: n as 1 | 2 | 4 | 6 | 9 | 16,
                        }));
                        setOpenPrintDropdown(null);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-sky-50 flex items-center justify-between cursor-pointer"
                    >
                      <span>{n === 1 ? '1 página por hoja' : `${n} páginas por hoja`}</span>
                      {printerSettings.pagesPerSheet === n && (
                        <Check weight="bold" className="w-3.5 h-3.5 text-[#2F6BFF]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onOpenPageSetup}
                className="text-xs font-semibold text-[#2F6BFF] hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <SlidersHorizontal weight="duotone" className="w-3.5 h-3.5" />
                <span>Configurar página...</span>
              </button>
            </div>
          </div>
        </div>

        {/* Vista previa en vivo */}
        <div className="col-span-8 flex flex-col items-center">
          <div className="w-full bg-slate-200/75 border border-slate-300/80 rounded-2xl p-8 flex flex-col items-center justify-center min-h-[540px] overflow-auto shadow-inner">
            <div
              className="looma-paper-preview bg-white border border-slate-300 shadow-2xl transition-all duration-200 relative overflow-hidden"
              style={{
                width: `${Math.round(
                  (pageSetup.orientation === 'landscape' ? 540 : 390) * (previewZoom / 70)
                )}px`,
                height: `${Math.round(
                  (pageSetup.orientation === 'landscape' ? 390 : 510) * (previewZoom / 70)
                )}px`,
                backgroundColor: pageSetup.backgroundColor || '#ffffff',
                outline: pageSetup.hasPageBorder
                  ? `2px solid ${pageSetup.pageBorderColor || '#2F6BFF'}`
                  : 'none',
                outlineOffset: '-8px',
                filter:
                  printerSettings.colorMode === 'grayscale'
                    ? 'grayscale(100%)'
                    : printerSettings.colorMode === 'monochrome'
                    ? 'grayscale(100%) contrast(180%)'
                    : 'none',
              }}
            >
              {printerSettings.printWatermark && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-10">
                  <span className="text-3xl font-black text-slate-300/50 -rotate-45 tracking-widest uppercase">
                    {printerSettings.printWatermark}
                  </span>
                </div>
              )}

              <div className="w-full h-full flex items-center justify-center overflow-hidden bg-white">
                {isLoadingPreview ? (
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <div className="w-6 h-6 border-2 border-[#2F6BFF]/30 border-t-[#2F6BFF] rounded-full animate-spin" />
                    <span className="text-[11px] font-medium">Generando vista previa...</span>
                  </div>
                ) : previewPageImages[previewPage - 1] ? (
                  <img
                    src={previewPageImages[previewPage - 1]}
                    alt={`${documentTitle.replace(' - Looma Docs', '')} - Página ${previewPage}`}
                    className="w-full h-full object-contain select-none"
                    draggable={false}
                  />
                ) : (
                  <div className="space-y-2 p-8 w-full opacity-40">
                    <div className="text-[11px] font-semibold text-slate-400">
                      {documentTitle.replace(' - Looma Docs', '')}
                    </div>
                    <div className="h-2 bg-slate-200 rounded w-3/4" />
                    <div className="h-1.5 bg-slate-200 rounded w-full" />
                    <div className="h-1.5 bg-slate-200 rounded w-11/12" />
                    <div className="h-1.5 bg-slate-200 rounded w-4/5" />
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="w-full pt-3 flex items-center justify-between text-xs text-slate-600 px-2">
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                disabled={previewPage <= 1}
                className="p-1.5 hover:bg-slate-200 disabled:opacity-40 rounded-lg text-slate-600 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2.5 py-0.5 bg-white border border-slate-300 rounded font-semibold text-slate-800">
                {previewPage}
              </span>
              <span>de {pageCount}</span>
              <button
                type="button"
                onClick={() => setPreviewPage((p) => Math.min(pageCount, p + 1))}
                disabled={previewPage >= pageCount}
                className="p-1.5 hover:bg-slate-200 disabled:opacity-40 rounded-lg text-slate-600 cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center space-x-2.5">
              <span className="text-[11px] font-semibold text-slate-700 w-10 text-right">
                {previewZoom}%
              </span>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(30, z - 10))}
                className="p-1 hover:bg-slate-200 rounded text-slate-600 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={30}
                max={130}
                value={previewZoom}
                onChange={(e) => setPreviewZoom(Number(e.target.value))}
                className="w-28 h-1.5 bg-slate-300 rounded-lg cursor-pointer accent-[#2F6BFF]"
              />
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(130, z + 10))}
                className="p-1 hover:bg-slate-200 rounded text-slate-600 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewZoom(70)}
                title="Ajustar a la página"
                className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-600 cursor-pointer"
              >
                <CornersOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
