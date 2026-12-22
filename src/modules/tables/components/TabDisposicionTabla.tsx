import React, { useState, useRef, useEffect } from 'react';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { InstrumentGroup } from '@/modules/ribbon/components/ResponsiveInstrumentDeck';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Trash as Trash2,
  ArrowsInLineHorizontal as Combine,
  ArrowsOutLineHorizontal as Split,
  GridFour as Grid,
  AlignTop as AlignVerticalJustifyStart,
  CornersOut as Maximize2,
  Columns,
  Rows,
  ArrowsDownUp as SortAscending,
  TextAlignLeft,
  SlidersHorizontal,
  Table,
  CaretDown as ChevronDown,
} from '@/shared/icons';

const ALIGN_GRID: Array<{
  v: 'top' | 'middle' | 'bottom';
  h: 'left' | 'center' | 'right';
  label: string;
}> = [
  { v: 'top', h: 'left', label: 'Alinear arriba a la izquierda' },
  { v: 'top', h: 'center', label: 'Alinear arriba en el centro' },
  { v: 'top', h: 'right', label: 'Alinear arriba a la derecha' },
  { v: 'middle', h: 'left', label: 'Alinear en el centro a la izquierda' },
  { v: 'middle', h: 'center', label: 'Alinear verticalmente' },
  { v: 'middle', h: 'right', label: 'Alinear en el centro a la derecha' },
  { v: 'bottom', h: 'left', label: 'Alinear abajo a la izquierda' },
  { v: 'bottom', h: 'center', label: 'Alinear abajo en el centro' },
  { v: 'bottom', h: 'right', label: 'Alinear abajo a la derecha' },
];

export const TabDisposicionTabla: React.FC = () => {
  const [openMenu, setOpenMenu] = useState<'delete' | 'autofit' | 'margins' | 'props' | 'sort' | null>(null);
  const [rowHeightCm, setRowHeightCm] = useState('0.80');
  const [colWidthCm, setColWidthCm] = useState('4.50');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-looma-group-flyout]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs"
    >
      {/* 1. Tabla (Propiedades / Alineación de tabla, estilo WordCraft) */}
      <InstrumentGroup id="tbl-props" label="Tabla" icon={Table} expandedWidth={94} priority={1}>
        <div className="flex flex-col justify-between items-center border-r border-neutral-200 pr-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'props' ? null : 'props')}
              title="Propiedades y alineación de la tabla"
              className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded h-14 w-16 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 looma-icon mb-0.5" />
              <span className="text-[9px] flex items-center leading-tight">
                Propiedades <ChevronDown className="w-2.5 h-2.5 ml-0.5" />
              </span>
            </button>
            {openMenu === 'props' && (
              <div className="absolute top-full left-0 mt-1 w-44 bg-white border border-neutral-200 shadow-lg py-1 z-50 animate-dropdown">
                <div className="px-3 py-1 text-[9px] uppercase tracking-wider text-neutral-400">
                  Alineación de tabla
                </div>
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.tableAlign('left');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                >
                  Alinear a la izquierda
                </button>
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.tableAlign('center');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                >
                  Centrar tabla
                </button>
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.tableAlign('right');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                >
                  Alinear a la derecha
                </button>
              </div>
            )}
          </div>
          <span className="text-[10px] text-neutral-500 mt-auto">Tabla</span>
        </div>
      </InstrumentGroup>

      {/* 2. Filas y columnas (exacto a WordCraft: Eliminar + Insertar arriba + pila de 3) */}
      <InstrumentGroup id="tbl-rows-cols" label="Filas y columnas" icon={Grid} expandedWidth={265} priority={2}>
        <div className="flex flex-col justify-between items-center border-r border-neutral-200 pr-2 pl-1">
          <div className="flex items-center space-x-1">
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'delete' ? null : 'delete')}
                title="Eliminar filas, columnas o tabla"
                className="flex flex-col items-center justify-center p-1 hover:bg-red-50 rounded h-14 w-14 cursor-pointer"
              >
                <Trash2 className="w-4 h-4 text-red-600 mb-0.5" />
                <span className="text-[9px] flex items-center leading-tight">
                  Eliminar <ChevronDown className="w-2.5 h-2.5 ml-0.5" />
                </span>
              </button>
              {openMenu === 'delete' && (
                <div className="absolute top-full left-0 mt-1 w-44 bg-white border border-neutral-200 shadow-lg py-1 z-50 animate-dropdown">
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.deleteTableCol();
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Eliminar columnas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.deleteTableRow();
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Eliminar filas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.deleteTable();
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-[11px] text-red-700 font-semibold cursor-pointer"
                  >
                    Eliminar tabla
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => executeCommand.insertTableTopRow()}
              title="Insertar fila arriba"
              className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded h-14 w-14 cursor-pointer"
            >
              <ArrowUp className="w-4 h-4 looma-icon mb-0.5" />
              <span className="text-[9px] leading-tight text-center">Insertar arriba</span>
            </button>

            <div className="flex flex-col space-y-0.5">
              <button
                type="button"
                onClick={() => executeCommand.insertTableBottomRow()}
                className="flex items-center space-x-1 px-1.5 py-0.5 hover:bg-neutral-100 rounded cursor-pointer"
              >
                <ArrowDown className="w-3 h-3 looma-icon" />
                <span className="text-[10px] whitespace-nowrap">Insertar debajo</span>
              </button>
              <button
                type="button"
                onClick={() => executeCommand.insertTableLeftCol()}
                className="flex items-center space-x-1 px-1.5 py-0.5 hover:bg-neutral-100 rounded cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3 looma-icon" />
                <span className="text-[10px] whitespace-nowrap">Insertar a la izq.</span>
              </button>
              <button
                type="button"
                onClick={() => executeCommand.insertTableRightCol()}
                className="flex items-center space-x-1 px-1.5 py-0.5 hover:bg-neutral-100 rounded cursor-pointer"
              >
                <ArrowRight className="w-3 h-3 looma-icon" />
                <span className="text-[10px] whitespace-nowrap">Insertar a la der.</span>
              </button>
            </div>
          </div>
          <span className="text-[10px] text-neutral-500 mt-auto">Filas y columnas</span>
        </div>
      </InstrumentGroup>

      {/* 3. Combinar (exacto a WordCraft: Combinar celdas, Dividir celdas, Dividir tabla) */}
      <InstrumentGroup id="tbl-merge" label="Combinar" icon={Combine} expandedWidth={128} priority={3}>
        <div className="flex flex-col justify-between items-center border-r border-neutral-200 pr-2 pl-1">
          <div className="flex flex-col space-y-0.5">
            <button
              type="button"
              onClick={() => executeCommand.mergeTableCell()}
              className="flex items-center space-x-1.5 px-1.5 py-0.5 hover:bg-neutral-100 rounded cursor-pointer"
            >
              <Combine className="w-3 h-3 looma-icon" />
              <span className="text-[10px] whitespace-nowrap">Combinar celdas</span>
            </button>
            <button
              type="button"
              onClick={() => executeCommand.unmergeTableCell()}
              className="flex items-center space-x-1.5 px-1.5 py-0.5 hover:bg-neutral-100 rounded cursor-pointer"
            >
              <Split className="w-3 h-3 looma-icon" />
              <span className="text-[10px] whitespace-nowrap">Dividir celdas</span>
            </button>
            <button
              type="button"
              onClick={() => executeCommand.tableSplitTable()}
              className="flex items-center space-x-1.5 px-1.5 py-0.5 hover:bg-neutral-100 rounded cursor-pointer"
            >
              <Rows className="w-3 h-3 looma-icon" />
              <span className="text-[10px] whitespace-nowrap">Dividir tabla</span>
            </button>
          </div>
          <span className="text-[10px] text-neutral-500 mt-auto">Combinar</span>
        </div>
      </InstrumentGroup>

      {/* 4. Tamaño de celda (exacto a WordCraft: Autoajustar + Alto/Ancho + Distribuir filas/columnas) */}
      <InstrumentGroup id="tbl-cell-size" label="Tamaño de celda" icon={Maximize2} expandedWidth={305} priority={4}>
        <div className="flex flex-col justify-between items-center border-r border-neutral-200 pr-2 pl-1">
          <div className="flex items-center space-x-1.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'autofit' ? null : 'autofit')}
                className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded h-14 w-16 cursor-pointer"
              >
                <Maximize2 className="w-4 h-4 looma-icon mb-0.5" />
                <span className="text-[9px] flex items-center leading-tight">
                  Autoajustar <ChevronDown className="w-2.5 h-2.5 ml-0.5" />
                </span>
              </button>
              {openMenu === 'autofit' && (
                <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-neutral-200 shadow-lg py-1 z-50 animate-dropdown">
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.tableAutoFitContent();
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Autoajustar al contenido
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.tableAutoFitPage();
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Autoajustar a la ventana
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col space-y-1 text-[10px]">
              <label className="flex items-center gap-1">
                <span className="w-9 text-right opacity-75">Alto:</span>
                <input
                  type="number"
                  step="0.2"
                  min="0.4"
                  max="15"
                  value={rowHeightCm}
                  onChange={(e) => {
                    setRowHeightCm(e.target.value);
                    const n = parseFloat(e.target.value);
                    if (!Number.isNaN(n) && n > 0.2) executeCommand.tableRowHeightCm(n);
                  }}
                  className="w-12 h-5 px-1 border border-neutral-300 bg-white text-neutral-900 text-[10px]"
                />
                <span className="text-[9px] opacity-60">cm</span>
              </label>
              <label className="flex items-center gap-1">
                <span className="w-9 text-right opacity-75">Ancho:</span>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="18"
                  value={colWidthCm}
                  onChange={(e) => {
                    setColWidthCm(e.target.value);
                    const n = parseFloat(e.target.value);
                    if (!Number.isNaN(n) && n >= 1) executeCommand.tableColWidthCm(n);
                  }}
                  className="w-12 h-5 px-1 border border-neutral-300 bg-white text-neutral-900 text-[10px]"
                />
                <span className="text-[9px] opacity-60">cm</span>
              </label>
            </div>

            <div className="flex flex-col space-y-0.5 pl-1 border-l border-neutral-200">
              <button
                type="button"
                onClick={() => executeCommand.tableDistributeRows()}
                className="flex items-center space-x-1 px-1.5 py-1 hover:bg-neutral-100 rounded cursor-pointer"
              >
                <Rows className="w-3 h-3 looma-icon" />
                <span className="text-[10px] whitespace-nowrap">Distribuir filas</span>
              </button>
              <button
                type="button"
                onClick={() => executeCommand.tableDistributeCols()}
                className="flex items-center space-x-1 px-1.5 py-1 hover:bg-neutral-100 rounded cursor-pointer"
              >
                <Columns className="w-3 h-3 looma-icon" />
                <span className="text-[10px] whitespace-nowrap">Distribuir col.</span>
              </button>
            </div>
          </div>
          <span className="text-[10px] text-neutral-500 mt-auto">Tamaño de celda</span>
        </div>
      </InstrumentGroup>

      {/* 5. Alineación 3x3 + Márgenes de celda (exacto a WordCraft) */}
      <InstrumentGroup id="tbl-align" label="Alineación" icon={AlignVerticalJustifyStart} expandedWidth={172} priority={5}>
        <div className="flex flex-col justify-between items-center border-r border-neutral-200 pr-2 pl-1">
          <div className="flex items-center space-x-1.5">
            <div className="grid grid-cols-3 gap-0.5 p-0.5">
              {ALIGN_GRID.map((cell) => (
                <button
                  key={`${cell.v}-${cell.h}`}
                  type="button"
                  onClick={() => executeCommand.tableCellAlignment(cell.v, cell.h)}
                  title={cell.label}
                  className="w-5 h-4 border border-neutral-300/80 hover:border-[#2F6BFF] hover:bg-[#2F6BFF]/10 flex flex-col p-[2px] cursor-pointer"
                  style={{
                    justifyContent:
                      cell.v === 'top' ? 'flex-start' : cell.v === 'middle' ? 'center' : 'flex-end',
                    alignItems:
                      cell.h === 'left' ? 'flex-start' : cell.h === 'center' ? 'center' : 'flex-end',
                  }}
                >
                  <span className="block w-2.5 h-[1.5px] bg-current mb-[1px]" />
                  <span className="block w-1.5 h-[1.5px] bg-current opacity-70" />
                </button>
              ))}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'margins' ? null : 'margins')}
                className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded h-14 w-16 cursor-pointer"
              >
                <Grid className="w-4 h-4 looma-icon mb-0.5" />
                <span className="text-[9px] leading-tight text-center">Márgenes celda</span>
              </button>
              {openMenu === 'margins' && (
                <div className="absolute top-full right-0 mt-1 w-44 bg-white border border-neutral-200 shadow-lg py-1 z-50 animate-dropdown">
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.tableCellMargins(4, 8, 4, 8);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Normal (4 / 8 px)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.tableCellMargins(2, 4, 2, 4);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Estrecho (2 / 4 px)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.tableCellMargins(8, 14, 8, 14);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Amplio (8 / 14 px)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.tableCellMargins(0, 0, 0, 0);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Sin margen (0 px)
                  </button>
                </div>
              )}
            </div>
          </div>
          <span className="text-[10px] text-neutral-500 mt-auto">Alineación</span>
        </div>
      </InstrumentGroup>

      {/* 6. Datos (exacto a WordCraft: Ordenar, Repetir filas de título, Convertir a texto) */}
      <InstrumentGroup id="tbl-data" label="Datos" icon={SortAscending} expandedWidth={205} priority={6}>
        <div className="flex flex-col justify-between items-center pr-2 pl-1">
          <div className="flex items-center space-x-1">
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'sort' ? null : 'sort')}
                className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded h-14 w-14 cursor-pointer"
              >
                <SortAscending className="w-4 h-4 looma-icon mb-0.5" />
                <span className="text-[9px] flex items-center leading-tight">
                  Ordenar <ChevronDown className="w-2.5 h-2.5 ml-0.5" />
                </span>
              </button>
              {openMenu === 'sort' && (
                <div className="absolute top-full right-0 mt-1 w-40 bg-white border border-neutral-200 shadow-lg py-1 z-50 animate-dropdown">
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.tableSortByCol(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Ascendente (A → Z)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.tableSortByCol(false);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-[11px] text-neutral-800 cursor-pointer"
                  >
                    Descendente (Z → A)
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col space-y-0.5">
              <button
                type="button"
                onClick={() => executeCommand.tableToggleRepeatHeader()}
                className="flex items-center space-x-1 px-1.5 py-0.5 hover:bg-neutral-100 rounded cursor-pointer"
                title="Repetir la primera fila como encabezado en cada página"
              >
                <Rows className="w-3 h-3 looma-icon" />
                <span className="text-[10px] whitespace-nowrap">Repetir títulos</span>
              </button>
              <button
                type="button"
                onClick={() => executeCommand.tableConvertToText()}
                className="flex items-center space-x-1 px-1.5 py-0.5 hover:bg-neutral-100 rounded cursor-pointer"
                title="Convertir esta tabla en párrafos de texto"
              >
                <TextAlignLeft className="w-3 h-3 looma-icon" />
                <span className="text-[10px] whitespace-nowrap">Convertir a texto</span>
              </button>
            </div>
          </div>
          <span className="text-[10px] text-neutral-500 mt-auto">Datos</span>
        </div>
      </InstrumentGroup>
    </div>
  );
};
