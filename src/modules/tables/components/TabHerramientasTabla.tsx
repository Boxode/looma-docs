import React, { useState, useRef, useEffect } from 'react';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { ColorPickerDropdown } from '@/shared/ui/ColorPickerDropdown';
import { InstrumentGroup } from '@/modules/ribbon/components/ResponsiveInstrumentDeck';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Trash as Trash2,
  ArrowsInLineHorizontal as Combine,
  ArrowsOutLineHorizontal as Split,
  PaintBucket,
  GridFour as Grid,
  AlignTop as AlignVerticalJustifyStart,
  AlignCenterVertical as AlignVerticalJustifyCenter,
  AlignBottom as AlignVerticalJustifyEnd,
  CornersOut as Maximize2,
  CornersIn as Minimize2,
  CaretDown as ChevronDown,
} from '@/shared/icons';

export const TabHerramientasTabla: React.FC = () => {
  const [showBgColorPicker, setShowBgColorPicker] = useState(false);
  const [showBorderColorPicker, setShowBorderColorPicker] = useState(false);
  const [showBorderMenu, setShowBorderMenu] = useState(false);
  const [cellBgColor, setCellBgColor] = useState('#dbe5f1');
  const [borderColor, setBorderColor] = useState('#000000');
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

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs"
    >
      {/* 1. Grupo Filas y Columnas */}
      <InstrumentGroup id="tbl-filas" label="Filas/Col." icon={Grid} expandedWidth={345} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-200 pr-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => executeCommand.insertTableTopRow()}
            title="Insertar fila arriba"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-14"
          >
            <ArrowUp className="w-4 h-4 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Insertar arriba</span>
          </button>
          <button
            onClick={() => executeCommand.insertTableBottomRow()}
            title="Insertar fila debajo"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-14"
          >
            <ArrowDown className="w-4 h-4 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Insertar debajo</span>
          </button>
          <button
            onClick={() => executeCommand.insertTableLeftCol()}
            title="Insertar columna a la izquierda"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-14"
          >
            <ArrowLeft className="w-4 h-4 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Insertar izq.</span>
          </button>
          <button
            onClick={() => executeCommand.insertTableRightCol()}
            title="Insertar columna a la derecha"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-14"
          >
            <ArrowRight className="w-4 h-4 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Insertar der.</span>
          </button>

          <div className="flex flex-col space-y-0.5 pl-1 border-l border-neutral-200">
            <button
              onClick={() => executeCommand.deleteTableRow()}
              className="flex items-center space-x-1 px-1.5 py-0.5 hover:bg-red-50 text-red-700 rounded"
              title="Eliminar fila actual"
            >
              <Trash2 className="w-3 h-3" />
              <span className="text-[10px]">Eliminar fila</span>
            </button>
            <button
              onClick={() => executeCommand.deleteTableCol()}
              className="flex items-center space-x-1 px-1.5 py-0.5 hover:bg-red-50 text-red-700 rounded"
              title="Eliminar columna actual"
            >
              <Trash2 className="w-3 h-3" />
              <span className="text-[10px]">Eliminar col.</span>
            </button>
            <button
              onClick={() => executeCommand.deleteTable()}
              className="flex items-center space-x-1 px-1.5 py-0.5 hover:bg-red-100 text-red-800 font-semibold rounded"
              title="Eliminar toda la tabla"
            >
              <Trash2 className="w-3 h-3" />
              <span className="text-[10px]">Eliminar tabla</span>
            </button>
          </div>
        </div>
        <span className="text-[10px] text-neutral-400 font-medium">Filas y columnas</span>
      </div>
      </InstrumentGroup>

      {/* 2. Grupo Combinar */}
      <InstrumentGroup id="tbl-combinar" label="Combinar" icon={Combine} expandedWidth={145} priority={3}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-200 px-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => executeCommand.mergeTableCell()}
            title="Combinar celdas seleccionadas"
            className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-16"
          >
            <Combine className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Combinar celdas</span>
          </button>
          <button
            onClick={() => executeCommand.unmergeTableCell()}
            title="Cancelar combinación de celdas"
            className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-16"
          >
            <Split className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Dividir celdas</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-400 font-medium">Combinar</span>
      </div>
      </InstrumentGroup>

      {/* 3. Grupo Sombreado y Bordes */}
      <InstrumentGroup id="tbl-bordes" label="Bordes" icon={PaintBucket} expandedWidth={225} priority={2}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-200 px-2 relative">
        <div className="flex items-center space-x-1.5">
          {/* Sombreado de celda */}
          <div className="relative">
            <button
              onClick={() => {
                setShowBgColorPicker(!showBgColorPicker);
                setShowBorderColorPicker(false);
                setShowBorderMenu(false);
              }}
              title="Color de fondo de las celdas seleccionadas"
              className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-16"
            >
              <PaintBucket className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center space-x-0.5">
                <span className="text-[10px]">Sombreado</span>
                <ChevronDown className="w-2.5 h-2.5" />
              </div>
            </button>
            {showBgColorPicker && (
              <ColorPickerDropdown
                title="Color de sombreado de celda"
                currentColor={cellBgColor}
                allowTransparent={true}
                onSelectColor={(color) => {
                  setCellBgColor(color);
                  executeCommand.tableTdBgColor(color === 'transparent' ? '' : color);
                }}
                onClose={() => setShowBgColorPicker(false)}
              />
            )}
          </div>

          {/* Tipo de Bordes */}
          <div className="relative">
            <button
              onClick={() => {
                setShowBorderMenu(!showBorderMenu);
                setShowBgColorPicker(false);
                setShowBorderColorPicker(false);
              }}
              title="Estilos de borde de la tabla"
              className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-16"
            >
              <Grid className="w-5 h-5 looma-icon mb-0.5" />
              <div className="flex items-center space-x-0.5">
                <span className="text-[10px]">Bordes</span>
                <ChevronDown className="w-2.5 h-2.5" />
              </div>
            </button>
            {showBorderMenu && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-xl rounded-xl py-1 z-50 w-40 text-xs animate-dropdown">
                <button
                  onClick={() => {
                    executeCommand.tableBorderType('all');
                    setShowBorderMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-neutral-100"
                >
                  Todos los bordes
                </button>
                <button
                  onClick={() => {
                    executeCommand.tableBorderType('external');
                    setShowBorderMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-neutral-100"
                >
                  Bordes externos
                </button>
                <button
                  onClick={() => {
                    executeCommand.tableBorderType('internal');
                    setShowBorderMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-neutral-100"
                >
                  Bordes internos
                </button>
                <button
                  onClick={() => {
                    executeCommand.tableBorderType('dash');
                    setShowBorderMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-neutral-100"
                >
                  Bordes punteados
                </button>
                <button
                  onClick={() => {
                    executeCommand.tableBorderType('empty');
                    setShowBorderMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-neutral-100 text-red-600"
                >
                  Sin bordes
                </button>
              </div>
            )}
          </div>

          {/* Color de Borde */}
          <div className="relative">
            <button
              onClick={() => {
                setShowBorderColorPicker(!showBorderColorPicker);
                setShowBgColorPicker(false);
                setShowBorderMenu(false);
              }}
              title="Color de los bordes de la tabla"
              className="flex flex-col items-center justify-center p-1.5 hover:bg-neutral-100 rounded text-neutral-800 h-14 w-16"
            >
              <span
                className="w-5 h-5 rounded border border-neutral-400 mb-0.5"
                style={{ backgroundColor: borderColor }}
              />
              <span className="text-[10px]">Color borde</span>
            </button>
            {showBorderColorPicker && (
              <ColorPickerDropdown
                title="Color del borde"
                currentColor={borderColor}
                onSelectColor={(color) => {
                  setBorderColor(color);
                  executeCommand.tableBorderColor(color);
                }}
                onClose={() => setShowBorderColorPicker(false)}
              />
            )}
          </div>
        </div>
        <span className="text-[10px] text-neutral-400 font-medium">Bordes y sombreado</span>
      </div>
      </InstrumentGroup>

      {/* 4. Grupo Alineación de Celda y Autoajuste */}
      <InstrumentGroup id="tbl-alineacion" label="Alineación" icon={AlignVerticalJustifyCenter} expandedWidth={175} priority={4}>
      <div className="flex flex-col justify-between items-center px-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => executeCommand.tableVerticalAlign('top')}
            title="Alinear arriba en la celda"
            className="p-1.5 hover:bg-neutral-100 rounded text-neutral-700"
          >
            <AlignVerticalJustifyStart className="w-4 h-4 looma-icon" />
          </button>
          <button
            onClick={() => executeCommand.tableVerticalAlign('middle')}
            title="Centrar verticalmente en la celda"
            className="p-1.5 hover:bg-neutral-100 rounded text-neutral-700"
          >
            <AlignVerticalJustifyCenter className="w-4 h-4 looma-icon" />
          </button>
          <button
            onClick={() => executeCommand.tableVerticalAlign('bottom')}
            title="Alinear abajo en la celda"
            className="p-1.5 hover:bg-neutral-100 rounded text-neutral-700"
          >
            <AlignVerticalJustifyEnd className="w-4 h-4 looma-icon" />
          </button>

          <span className="w-px h-6 bg-neutral-200 mx-1" />

          <button
            onClick={() => executeCommand.tableAutoFitContent()}
            title="Autoajustar tabla al contenido"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded text-neutral-700 h-14 w-16"
          >
            <Minimize2 className="w-4 h-4 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Ajustar cont.</span>
          </button>
          <button
            onClick={() => executeCommand.tableAutoFitPage()}
            title="Autoajustar tabla al ancho de página"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-100 rounded text-neutral-700 h-14 w-16"
          >
            <Maximize2 className="w-4 h-4 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Ancho pág.</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-400 font-medium">Alineación y tamaño</span>
      </div>
      </InstrumentGroup>
    </div>
  );
};
