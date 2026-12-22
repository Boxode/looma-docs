import React, { useState, useRef, useEffect } from 'react';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { ColorPickerDropdown } from '@/shared/ui/ColorPickerDropdown';
import { InstrumentGroup } from '@/modules/ribbon/components/ResponsiveInstrumentDeck';
import {
  PaintBucket,
  GridFour as Grid,
  Swatches,
  SlidersHorizontal,
  CaretDown as ChevronDown,
} from '@/shared/icons';

const TABLE_STYLES: Array<{
  id: 'grid' | 'looma' | 'dark' | 'minimal' | 'striped' | 'borderless';
  label: string;
  hdrBg: string;
  rowBg: string;
  border: string;
}> = [
  { id: 'grid', label: 'Cuadrícula', hdrBg: '#ffffff', rowBg: '#ffffff', border: '#94a3b8' },
  { id: 'looma', label: 'Looma Azul', hdrBg: '#1e3a5f', rowBg: '#f1f5f9', border: '#cbd5e1' },
  { id: 'dark', label: 'Obsidiana', hdrBg: '#111318', rowBg: '#f8fafc', border: '#334155' },
  { id: 'striped', label: 'Bandas', hdrBg: '#e2e8f0', rowBg: '#f8fafc', border: '#cbd5e1' },
  { id: 'minimal', label: 'Minimalista', hdrBg: '#ffffff', rowBg: '#ffffff', border: '#cbd5e1' },
  { id: 'borderless', label: 'Sin bordes', hdrBg: '#f8fafc', rowBg: '#ffffff', border: 'transparent' },
];

export const TabDisenoTabla: React.FC = () => {
  const [look, setLook] = useState({
    headerRow: true,
    firstColumn: false,
    totalRow: false,
    lastColumn: false,
    bandedRows: true,
    bandedColumns: false,
  });
  const [showBgColorPicker, setShowBgColorPicker] = useState(false);
  const [showBorderColorPicker, setShowBorderColorPicker] = useState(false);
  const [showBorderMenu, setShowBorderMenu] = useState(false);
  const [cellBgColor, setCellBgColor] = useState('#dbe5f1');
  const [borderColor, setBorderColor] = useState('#475569');
  const [borderWidth, setBorderWidth] = useState(0.75);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const closeAll = () => {
      setShowBgColorPicker(false);
      setShowBorderColorPicker(false);
      setShowBorderMenu(false);
    };
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-looma-group-flyout]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeAll();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAll();
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const toggleLook = (key: keyof typeof look) => {
    const next = { ...look, [key]: !look[key] };
    setLook(next);
    executeCommand.tableLook(next);
  };

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs"
    >
      {/* 1. Opciones de estilo de tabla (idéntico a WordCraft / Word: 2x3 checkboxes) */}
      <InstrumentGroup
        id="tbl-style-options"
        label="Opciones de estilo"
        icon={SlidersHorizontal}
        expandedWidth={250}
        priority={1}
      >
        <div className="flex flex-col justify-between items-center border-r border-neutral-200 pr-2.5">
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 py-0.5 text-[10px]">
            {(
              [
                ['headerRow', 'Fila de encabezado'],
                ['firstColumn', 'Primera columna'],
                ['totalRow', 'Fila de totales'],
                ['lastColumn', 'Última columna'],
                ['bandedRows', 'Filas con bandas'],
                ['bandedColumns', 'Columnas con bandas'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={look[key]}
                  onChange={() => toggleLook(key)}
                  className="w-3 h-3 accent-[#2F6BFF] cursor-pointer"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <span className="text-[10px] text-neutral-500 mt-auto">Opciones de estilo de tabla</span>
        </div>
      </InstrumentGroup>

      {/* 2. Estilos de tabla + Sombreado (idéntico a WordCraft / Word) */}
      <InstrumentGroup id="tbl-styles" label="Estilos de tabla" icon={Swatches} expandedWidth={470} priority={2}>
        <div className="flex flex-col justify-between items-center border-r border-neutral-200 pr-2.5 pl-1">
          <div className="flex items-center gap-1.5">
            {TABLE_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => executeCommand.tableStylePreset(st.id)}
                title={`Aplicar estilo ${st.label}`}
                className="flex flex-col items-center p-1 hover:bg-neutral-100 rounded transition-colors cursor-pointer"
              >
                <div
                  className="w-12 h-8 flex flex-col overflow-hidden mb-0.5"
                  style={{ border: `1px solid ${st.border === 'transparent' ? '#e2e8f0' : st.border}` }}
                >
                  <div className="h-2.5 w-full" style={{ backgroundColor: st.hdrBg }} />
                  <div className="flex-1 w-full bg-white" />
                  <div className="flex-1 w-full" style={{ backgroundColor: st.rowBg }} />
                </div>
                <span className="text-[9px] leading-tight whitespace-nowrap">{st.label}</span>
              </button>
            ))}

            <div className="relative pl-1.5 border-l border-neutral-200">
              <button
                type="button"
                onClick={() => {
                  setShowBgColorPicker(!showBgColorPicker);
                  setShowBorderColorPicker(false);
                  setShowBorderMenu(false);
                }}
                title="Color de sombreado de la celda"
                className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded h-14 w-16 cursor-pointer"
              >
                <PaintBucket className="w-4 h-4 looma-icon mb-0.5" />
                <div
                  className="w-6 h-1 rounded-sm mb-0.5 border border-neutral-300"
                  style={{ backgroundColor: cellBgColor }}
                />
                <span className="text-[9px] flex items-center">
                  Sombreado <ChevronDown className="w-2.5 h-2.5 ml-0.5" />
                </span>
              </button>
              {showBgColorPicker && (
                <ColorPickerDropdown
                  title="Sombreado de celda"
                  currentColor={cellBgColor}
                  allowTransparent={true}
                  onSelectColor={(c) => {
                    setCellBgColor(c);
                    executeCommand.tableTdBgColor(c === 'transparent' ? '' : c);
                  }}
                  onClose={() => setShowBgColorPicker(false)}
                />
              )}
            </div>
          </div>
          <span className="text-[10px] text-neutral-500 mt-auto">Estilos de tabla</span>
        </div>
      </InstrumentGroup>

      {/* 3. Bordes, Color de pluma y Grosor (idéntico a WordCraft / Word) */}
      <InstrumentGroup id="tbl-borders" label="Bordes" icon={Grid} expandedWidth={270} priority={3}>
        <div className="flex flex-col justify-between items-center pr-2 pl-1">
          <div className="flex items-center space-x-1.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowBorderMenu(!showBorderMenu);
                  setShowBgColorPicker(false);
                  setShowBorderColorPicker(false);
                }}
                title="Estilos de bordes"
                className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded h-14 w-16 cursor-pointer"
              >
                <Grid className="w-4 h-4 looma-icon mb-0.5" />
                <span className="text-[9px] flex items-center mt-0.5">
                  Bordes <ChevronDown className="w-2.5 h-2.5 ml-0.5" />
                </span>
              </button>
              {showBorderMenu && (
                <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-neutral-200 shadow-lg py-1 z-50 animate-dropdown">
                  {(
                    [
                      { id: 'all', label: 'Todos los bordes' },
                      { id: 'external', label: 'Bordes externos' },
                      { id: 'internal', label: 'Bordes internos' },
                      { id: 'empty', label: 'Sin borde' },
                      { id: 'top', label: 'Borde superior' },
                      { id: 'bottom', label: 'Borde inferior' },
                      { id: 'dash', label: 'Bordes punteados' },
                    ] as const
                  ).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        executeCommand.tableBorderType(b.id, borderColor, borderWidth);
                        setShowBorderMenu(false);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowBorderColorPicker(!showBorderColorPicker);
                  setShowBgColorPicker(false);
                  setShowBorderMenu(false);
                }}
                title="Color de pluma"
                className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded h-14 w-16 cursor-pointer"
              >
                <div
                  className="w-4 h-4 rounded-sm border border-neutral-300 mb-0.5"
                  style={{ backgroundColor: borderColor }}
                />
                <span className="text-[9px] leading-tight text-center">Color pluma</span>
              </button>
              {showBorderColorPicker && (
                <ColorPickerDropdown
                  title="Color de pluma"
                  currentColor={borderColor}
                  onSelectColor={(c) => {
                    setBorderColor(c);
                    executeCommand.tableBorderColor(c);
                  }}
                  onClose={() => setShowBorderColorPicker(false)}
                />
              )}
            </div>

            <div className="flex flex-col space-y-1 pl-1 border-l border-neutral-200">
              <span className="text-[9px] text-neutral-500 uppercase tracking-wider">Grosor</span>
              <select
                value={borderWidth}
                onChange={(e) => {
                  const w = Number(e.target.value);
                  setBorderWidth(w);
                  executeCommand.tableBorderType('all', borderColor, w);
                }}
                className="h-6 px-1.5 text-[10px] border border-neutral-300 bg-white text-neutral-800"
              >
                <option value={0.5}>½ pt</option>
                <option value={0.75}>¾ pt</option>
                <option value={1}>1 pt</option>
                <option value={1.5}>1½ pt</option>
                <option value={2.25}>2¼ pt</option>
              </select>
            </div>
          </div>
          <span className="text-[10px] text-neutral-500 mt-auto">Bordes</span>
        </div>
      </InstrumentGroup>
    </div>
  );
};
