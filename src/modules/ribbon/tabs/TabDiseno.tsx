import React, { useState, useRef, useEffect } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { InstrumentGroup } from '../components/ResponsiveInstrumentDeck';
import {
  Sparkle as Sparkles,
  ArrowsOutLineVertical as AlignVerticalSpaceAround,
  Stamp,
  PaintBucket,
  FrameCorners as Square,
  CaretDown as ChevronDown,
  Check,
} from '@/shared/icons';

const OFFICE_THEMES = [
  { id: 'office', name: 'Looma (Predeterminado)', font: 'Arial', label: 'Arial', primary: '#2F6BFF', spacing: 8 },
  { id: 'faceta', name: 'Faceta', font: 'Calibri', label: 'Calibri', primary: '#2f5496', spacing: 6 },
  { id: 'integral', name: 'Integral', font: 'Arial', label: 'Arial', primary: '#107c41', spacing: 10 },
  { id: 'retrospectiva', name: 'Retrospectiva', font: 'Times New Roman', label: 'Times New Roman', primary: '#8c5b2f', spacing: 12 },
  { id: 'ejecutivo', name: 'Ejecutivo', font: 'Segoe UI', label: 'Segoe UI', primary: '#004e8c', spacing: 8 },
  { id: 'minimalista', name: 'Minimalista', font: 'Georgia', label: 'Georgia', primary: '#333333', spacing: 14 },
];

const PARAGRAPH_SPACING_PRESETS = [
  { id: 'none', label: 'Sin espaciado', before: 0, after: 0, rowMargin: 1.0 },
  { id: 'compact', label: 'Compacto', before: 0, after: 4, rowMargin: 1.0 },
  { id: 'narrow', label: 'Estrecho', before: 2, after: 6, rowMargin: 1.15 },
  { id: 'open', label: 'Abierto', before: 4, after: 10, rowMargin: 1.25 },
  { id: 'double', label: 'Doble', before: 6, after: 16, rowMargin: 1.5 },
];

const PAGE_COLORS = [
  { name: 'Blanco', value: '#ffffff', border: '#e5e7eb' },
  { name: 'Marfil Crema', value: '#fdfbf7', border: '#e2ddd3' },
  { name: 'Sepia Suave', value: '#fbf3e4', border: '#dfd4bd' },
  { name: 'Pergamino', value: '#f4eee1', border: '#d9cfbe' },
  { name: 'Gris Perla', value: '#f3f2f1', border: '#d1d5db' },
  { name: 'Azul Pastel', value: '#eff6ff', border: '#bfdbfe' },
  { name: 'Verde Menta', value: '#f0fdf4', border: '#bbf7d0' },
];

export const TabDiseno: React.FC = () => {
  const { pageSetup, formatting, setFormatting } = useDocumentStore();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [customWatermark, setCustomWatermark] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-looma-group-flyout]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const toggleMenu = (name: string) => {
    setOpenMenu((prev) => (prev === name ? null : name));
  };

  const applyTheme = (theme: (typeof OFFICE_THEMES)[0]) => {
    executeCommand.font(theme.font);
    executeCommand.spacingAfter(theme.spacing);
    setFormatting({ fontFamily: theme.label, spacingAfter: theme.spacing });
    setOpenMenu(null);
  };

  const applySpacing = (preset: (typeof PARAGRAPH_SPACING_PRESETS)[0]) => {
    executeCommand.spacingBefore(preset.before);
    executeCommand.spacingAfter(preset.after);
    executeCommand.lineSpacing(preset.rowMargin);
    setFormatting({
      spacingBefore: preset.before,
      spacingAfter: preset.after,
      lineSpacing: preset.rowMargin,
    });
    setOpenMenu(null);
  };

  const applyPageColor = (color: string) => {
    executeCommand.setPageColor(color);
    setOpenMenu(null);
  };

  const applyPageBorder = (enabled: boolean, color = '#185abd') => {
    executeCommand.setPageBorder(enabled, color);
    setOpenMenu(null);
  };

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs text-neutral-800"
    >
      {/* 1. Grupo Temas de Office */}
      <InstrumentGroup id="diseno-temas" label="Temas" icon={Sparkles} expandedWidth={100} priority={2}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 pr-2 relative">
        <div className="relative">
          <button
            onClick={() => toggleMenu('themes')}
            title="Temas y paletas de estilo unificadas de Office"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16 transition-colors"
          >
            <Sparkles className="w-6 h-6 looma-icon mb-0.5" />
            <div className="flex items-center text-[11px]">
              <span>Temas</span>
              <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
            </div>
          </button>
          {openMenu === 'themes' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2 z-50 w-60 text-xs animate-dropdown">
              <div className="font-semibold text-neutral-800 mb-1 border-b border-neutral-200 pb-1">
                Temas de Office
              </div>
              <div className="space-y-1">
                {OFFICE_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    onClick={() => applyTheme(theme)}
                    className="w-full px-2 py-1.5 flex items-center justify-between hover:bg-blue-50 rounded text-left transition-colors"
                  >
                    <div>
                      <div className="font-medium text-neutral-800">{theme.name}</div>
                      <div className="text-[10px] text-neutral-500">{theme.label}</div>
                    </div>
                    <div
                      className="w-4 h-4 rounded-full border border-neutral-300 shadow-2xs"
                      style={{ backgroundColor: theme.primary }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Temas</span>
      </div>
      </InstrumentGroup>

      {/* 2. Grupo Formato del Documento */}
      <InstrumentGroup id="diseno-formato" label="Formato" icon={Square} expandedWidth={270} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2">
        <div className="flex items-center space-x-1.5 py-1">
          {[
            { name: 'Básico (Elegante)', color: '#185abd', style: 'normal' },
            { name: 'Sin Espaciado', color: '#2f5496', style: 'sin-espaciado' },
            { name: 'Título Principal', color: '#0f4761', style: 'titulo-1' },
            { name: 'Cita Académica', color: '#404040', style: 'cita' },
          ].map((card, i) => (
            <button
              key={i}
              onClick={() => executeCommand.applyQuickStyle(card.style)}
              title={`Aplicar formato ${card.name}`}
              className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-200/70 bg-white border border-neutral-300/80 rounded h-14 w-28 text-left transition-all hover:border-office-blue"
            >
              <div
                className="w-full text-[11px] font-bold truncate"
                style={{ color: card.color }}
              >
                {card.name}
              </div>
              <div className="w-full text-[9px] text-neutral-500 truncate mt-0.5">
                Formato rápido
              </div>
            </button>
          ))}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Formato del documento</span>
      </div>
      </InstrumentGroup>

      {/* 3. Grupo Espaciado entre Párrafos */}
      <InstrumentGroup id="diseno-espaciado" label="Párrafo" icon={AlignVerticalSpaceAround} expandedWidth={100} priority={4}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative">
        <div className="relative">
          <button
            onClick={() => toggleMenu('spacing')}
            title="Espaciado predeterminado entre párrafos"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16 transition-colors"
          >
            <AlignVerticalSpaceAround className="w-5 h-5 looma-icon mb-0.5" />
            <div className="flex items-center text-[10px]">
              <span>Espaciado</span>
              <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
            </div>
          </button>
          {openMenu === 'spacing' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-48 text-xs animate-dropdown">
              <div className="font-semibold text-neutral-800 px-3 py-1 border-b border-neutral-200 text-[11px]">
                Espaciado entre párrafos
              </div>
              {PARAGRAPH_SPACING_PRESETS.map((sp) => (
                <button
                  key={sp.id}
                  onClick={() => applySpacing(sp)}
                  className="w-full px-3 py-1.5 text-left hover:bg-blue-50 flex items-center justify-between"
                >
                  <span>{sp.label}</span>
                  {formatting.spacingAfter === sp.after && (
                    <Check className="w-3.5 h-3.5 text-office-blue" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Párrafo</span>
      </div>
      </InstrumentGroup>

      {/* 4. Grupo Fondo de Página: Marca de Agua, Color de Página, Bordes */}
      <InstrumentGroup id="diseno-fondo" label="Fondo" icon={PaintBucket} expandedWidth={260} priority={3}>
      <div className="flex flex-col justify-between items-center px-2">
        <div className="flex items-center space-x-1.5 relative">
          {/* Marca de agua */}
          <div className="relative">
            <button
              onClick={() => toggleMenu('watermark')}
              title="Marca de agua de fondo"
              className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16"
            >
              <Stamp className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px]">
                <span>Marca agua</span>
                <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'watermark' && (
              <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-56 text-xs animate-dropdown">
                {['CONFIDENCIAL', 'BORRADOR', 'NO COPIAR', 'URGENTE'].map((wm) => (
                  <button
                    key={wm}
                    onClick={() => {
                      executeCommand.setWatermark(wm);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-blue-50 font-medium"
                  >
                    {wm}
                  </button>
                ))}
                <div className="px-3 py-1.5 border-t border-neutral-100 space-y-1">
                  <span className="text-[10px] text-neutral-500 block">Texto personalizado:</span>
                  <div className="flex space-x-1">
                    <input
                      type="text"
                      value={customWatermark}
                      onChange={(e) => setCustomWatermark(e.target.value)}
                      placeholder="Ej. ORIGINAL"
                      className="flex-1 h-6 px-2 border border-neutral-300 rounded text-xs"
                    />
                    <button
                      onClick={() => {
                        if (customWatermark.trim()) {
                          executeCommand.setWatermark(customWatermark.trim());
                          setOpenMenu(null);
                        }
                      }}
                      className="px-2 looma-docs-gradient text-white rounded text-[11px]"
                    >
                      OK
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => {
                    executeCommand.setWatermark(null);
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-red-600 border-t border-neutral-100"
                >
                  Quitar marca de agua
                </button>
              </div>
            )}
          </div>

          {/* Color de página */}
          <div className="relative">
            <button
              onClick={() => toggleMenu('pageColor')}
              title="Color de fondo de las páginas del documento"
              className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16"
            >
              <PaintBucket className="w-5 h-5 text-[#185abd] mb-0.5 looma-icon" />
              <div className="flex items-center text-[10px]">
                <span>Color pág.</span>
                <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'pageColor' && (
              <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2 z-50 w-52 text-xs animate-dropdown">
                <div className="font-semibold text-neutral-800 mb-1.5 text-[11px]">
                  Color de fondo de página
                </div>
                <div className="space-y-1 mb-2">
                  {PAGE_COLORS.map((pc) => (
                    <button
                      key={pc.name}
                      onClick={() => applyPageColor(pc.value)}
                      className={`w-full px-2 py-1 flex items-center justify-between rounded hover:bg-neutral-100 ${
                        pageSetup.backgroundColor === pc.value ? 'bg-blue-50 font-bold' : ''
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <div
                          className="w-4 h-4 rounded border shadow-2xs"
                          style={{ backgroundColor: pc.value, borderColor: pc.border }}
                        />
                        <span>{pc.name}</span>
                      </div>
                      {pageSetup.backgroundColor === pc.value && (
                        <Check className="w-3.5 h-3.5 text-office-blue" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="border-t border-neutral-200 pt-1.5 flex items-center justify-between">
                  <span className="text-[10px] text-neutral-500">Color personalizado:</span>
                  <input
                    type="color"
                    value={pageSetup.backgroundColor || '#ffffff'}
                    onChange={(e) => applyPageColor(e.target.value)}
                    className="w-8 h-6 border-0 bg-transparent cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Bordes de página */}
          <div className="relative">
            <button
              onClick={() => toggleMenu('pageBorder')}
              title="Bordes de página"
              className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16"
            >
              <Square className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px]">
                <span>Bordes</span>
                <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'pageBorder' && (
              <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-48 text-xs animate-dropdown">
                <button
                  onClick={() => applyPageBorder(false)}
                  className={`w-full px-3 py-1.5 text-left hover:bg-neutral-100 flex items-center justify-between ${
                    !pageSetup.hasPageBorder ? 'font-bold text-office-blue' : ''
                  }`}
                >
                  <span>Sin bordes</span>
                  {!pageSetup.hasPageBorder && <Check className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => applyPageBorder(true, '#185abd')}
                  className={`w-full px-3 py-1.5 text-left hover:bg-neutral-100 flex items-center justify-between ${
                    pageSetup.hasPageBorder && pageSetup.pageBorderColor === '#185abd'
                      ? 'font-bold text-office-blue'
                      : ''
                  }`}
                >
                  <span>Marco Azul Word</span>
                  {pageSetup.hasPageBorder && pageSetup.pageBorderColor === '#185abd' && (
                    <Check className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  onClick={() => applyPageBorder(true, '#000000')}
                  className={`w-full px-3 py-1.5 text-left hover:bg-neutral-100 flex items-center justify-between ${
                    pageSetup.hasPageBorder && pageSetup.pageBorderColor === '#000000'
                      ? 'font-bold text-office-blue'
                      : ''
                  }`}
                >
                  <span>Marco Negro clásico</span>
                  {pageSetup.hasPageBorder && pageSetup.pageBorderColor === '#000000' && (
                    <Check className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  onClick={() => applyPageBorder(true, '#d83b01')}
                  className={`w-full px-3 py-1.5 text-left hover:bg-neutral-100 flex items-center justify-between ${
                    pageSetup.hasPageBorder && pageSetup.pageBorderColor === '#d83b01'
                      ? 'font-bold text-office-blue'
                      : ''
                  }`}
                >
                  <span>Marco Terracota</span>
                  {pageSetup.hasPageBorder && pageSetup.pageBorderColor === '#d83b01' && (
                    <Check className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Fondo de página</span>
      </div>
      </InstrumentGroup>
    </div>
  );
};
