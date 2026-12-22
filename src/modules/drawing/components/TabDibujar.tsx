import React, { useState, useRef, useEffect } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { SHAPE_PRESETS, buildShapeDataUrl } from '../services/insertVisuals';
import { SpectrumColorPicker } from '@/shared/ui/SpectrumColorPicker';
import { InkToMathModal } from './InkToMathModal';
import { InstrumentGroup } from '@/modules/ribbon/components/ResponsiveInstrumentDeck';
import {
  Cursor,
  LassoIcon,
  Eraser,
  PenNib,
  PencilDrawIcon,
  HighlighterCircle,
  Plus,
  Palette,
  CaretDown,
  InkToShapeIcon,
  InkToMathIcon,
  DrawingCanvasIcon,
  Ruler,
  Trash,
  X,
} from '@/shared/icons';

interface CustomPen {
  id: string;
  name: string;
  kind: 'pen' | 'pencil' | 'highlighter';
  color: string;
  size: number;
}

const STROKE_SIZES = [0.5, 1, 2, 3.5, 6, 10];
const STORAGE_KEY = 'looma_custom_draw_pens';

const loadCustomPens = (): CustomPen[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const TabDibujar: React.FC = () => {
  const {
    drawTool,
    drawColor,
    drawEffect,
    drawSize,
    setDrawColor,
    setDrawEffect,
    setDrawSize,
    inkToShapeEnabled,
    setInkToShapeEnabled,
    showRuler,
    setShowRuler,
  } = useDocumentStore();

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [customPens, setCustomPens] = useState<CustomPen[]>(loadCustomPens);
  const [activeCustomPenId, setActiveCustomPenId] = useState<string | null>(null);
  const [showInkMathModal, setShowInkMathModal] = useState(false);

  // Estado del formulario "Agregar pluma"
  const [newPenKind, setNewPenKind] = useState<'pen' | 'pencil' | 'highlighter'>('pen');
  const [newPenName, setNewPenName] = useState('');
  const [newPenColor, setNewPenColor] = useState('#2F6BFF');
  const [newPenSize, setNewPenSize] = useState(2);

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

  const persistCustomPens = (next: CustomPen[]) => {
    setCustomPens(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const toggleMenu = (name: string) => {
    setOpenMenu((prev) => (prev === name ? null : name));
  };

  const selectTool = (
    tool: 'select' | 'lasso' | 'pen' | 'pencil' | 'highlighter' | 'eraser',
    color?: string,
    size?: number
  ) => {
    const c = color || drawColor;
    const s = size ?? drawSize;
    executeCommand.setDrawMode(tool, c, s);
    if (tool === 'lasso') {
      useToastStore.getState().showToast({
        type: 'info',
        title: 'Selección de lazo activa',
        description: 'Selecciona texto o elementos trazados para moverlos o editarlos.',
      });
    }
  };

  const handleAddCustomPen = () => {
    const kindLabel =
      newPenKind === 'pen' ? 'Pluma' : newPenKind === 'pencil' ? 'Lápiz' : 'Resaltador';
    const created: CustomPen = {
      id: `pen_${Date.now()}`,
      name: newPenName.trim() || `${kindLabel} ${customPens.length + 1}`,
      kind: newPenKind,
      color: newPenColor,
      size: newPenSize,
    };
    const next = [...customPens, created];
    persistCustomPens(next);
    setActiveCustomPenId(created.id);
    selectTool(created.kind, created.color, created.size);
    setNewPenName('');
    setOpenMenu(null);
  };

  const handleRemoveCustomPen = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    persistCustomPens(customPens.filter((p) => p.id !== id));
    if (activeCustomPenId === id) setActiveCustomPenId(null);
  };

  const bigBtnCls = (active = false) =>
    `flex flex-col items-center justify-center px-1.5 py-1 rounded-lg h-16 min-w-[54px] transition-all cursor-pointer ${
      active
        ? 'bg-[#2F6BFF]/15 text-[#2F6BFF] font-semibold border border-[#2F6BFF]/55 shadow-2xs ring-1 ring-[#2F6BFF]/25'
        : 'hover:bg-neutral-200/70 text-neutral-800 border border-transparent'
    }`;

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs text-neutral-800"
    >
      {/* 1. HERRAMIENTAS (Seleccionar, Lazo, Borrador) */}
      <InstrumentGroup id="dib-herramientas" label="Herram." icon={Cursor} expandedWidth={205} priority={2}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 pr-2">
        <div className="flex items-center space-x-1 h-16">
          <button
            type="button"
            onClick={() => {
              setActiveCustomPenId(null);
              selectTool('select');
            }}
            title="Seleccionar y volver a edición de texto"
            className={bigBtnCls(drawTool === 'select')}
          >
            <Cursor className={`w-5 h-5 mb-0.5 ${drawTool === 'select' ? 'looma-icon-active' : 'looma-icon'}`} />
            <span className="text-[10px] leading-tight text-center">Seleccionar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCustomPenId(null);
              selectTool('lasso');
            }}
            title="Selección de lazo para trazos y objetos"
            className={bigBtnCls(drawTool === 'lasso')}
          >
            <LassoIcon className={`w-5 h-5 mb-0.5 ${drawTool === 'lasso' ? 'looma-icon-active' : 'looma-icon'}`} />
            <span className="text-[10px] leading-tight text-center">
              Selección<br />de lazo
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCustomPenId(null);
              selectTool('eraser');
            }}
            title="Borrador de trazos"
            className={bigBtnCls(drawTool === 'eraser')}
          >
            <Eraser className={`w-5 h-5 mb-0.5 ${drawTool === 'eraser' ? 'looma-icon-active' : 'looma-icon'}`} />
            <span className="text-[10px] leading-tight text-center">Borrador</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Herramientas</span>
      </div>
      </InstrumentGroup>

      {/* 2. LÁPICES (Pluma, Lápiz, Resaltador + Personalizados + Agregar pluma) */}
      <InstrumentGroup id="dib-lapices" label="Lápices" icon={PenNib} expandedWidth={270} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2">
        <div className="flex items-center space-x-1 h-16">
          <button
            type="button"
            onClick={() => {
              setActiveCustomPenId(null);
              selectTool('pen');
            }}
            title="Pluma de trazo limpio"
            className={bigBtnCls(drawTool === 'pen' && !activeCustomPenId)}
          >
            <PenNib className={`w-5 h-5 mb-0.5 ${drawTool === 'pen' && !activeCustomPenId ? 'looma-icon-active' : 'looma-icon'}`} />
            <span className="text-[10px] leading-tight text-center">Pluma</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCustomPenId(null);
              selectTool('pencil');
            }}
            title="Lápiz de grafito suave"
            className={bigBtnCls(drawTool === 'pencil' && !activeCustomPenId)}
          >
            <PencilDrawIcon className={`w-5 h-5 mb-0.5 ${drawTool === 'pencil' && !activeCustomPenId ? 'looma-icon-active' : 'looma-icon'}`} />
            <span className="text-[10px] leading-tight text-center">Lápiz</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCustomPenId(null);
              selectTool('highlighter');
            }}
            title="Resaltador con tinta translúcida"
            className={bigBtnCls(drawTool === 'highlighter' && !activeCustomPenId)}
          >
            <HighlighterCircle className={`w-5 h-5 mb-0.5 ${drawTool === 'highlighter' && !activeCustomPenId ? 'looma-icon-active' : 'looma-icon'}`} />
            <span className="text-[10px] leading-tight text-center">Resaltador</span>
          </button>

          {/* Plumas personalizadas agregadas por el usuario */}
          {customPens.map((pen) => {
            const isSelected = activeCustomPenId === pen.id && drawTool === pen.kind;
            return (
              <div key={pen.id} className="relative group">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCustomPenId(pen.id);
                    selectTool(pen.kind, pen.color, pen.size);
                  }}
                  title={`${pen.name} (${pen.size}px)`}
                  className={bigBtnCls(isSelected)}
                >
                  {pen.kind === 'pen' && <PenNib className="w-5 h-5 looma-icon" />}
                  {pen.kind === 'pencil' && <PencilDrawIcon className="w-5 h-5 looma-icon" />}
                  {pen.kind === 'highlighter' && (
                    <HighlighterCircle className="w-5 h-5 looma-icon" />
                  )}
                  <span
                    className="w-5 h-1 rounded-full my-0.5"
                    style={{ backgroundColor: pen.color }}
                  />
                  <span className="text-[9px] leading-tight max-w-[52px] truncate">
                    {pen.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => handleRemoveCustomPen(pen.id, e)}
                  title="Eliminar esta pluma"
                  className="hidden group-hover:flex absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-800 text-white items-center justify-center shadow cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })}

          {/* Botón Agregar nueva pluma */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('addPen')}
              title="Agregar una nueva pluma, lápiz o resaltador personalizado"
              className={bigBtnCls(openMenu === 'addPen')}
            >
              <Plus className="w-5 h-5 mb-0.5 looma-icon" />
              <span className="text-[10px] leading-tight text-center">
                Agregar<br />pluma
              </span>
            </button>

            {openMenu === 'addPen' && (
              <div className="absolute top-full left-0 mt-1.5 bg-white border border-slate-200 shadow-2xl rounded-xl p-3 z-50 w-64 text-xs space-y-2.5 animate-dropdown">
                <div className="font-semibold text-slate-800 border-b border-slate-200 pb-1">
                  Agregar herramienta personalizada
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'pen' as const, label: 'Pluma' },
                    { id: 'pencil' as const, label: 'Lápiz' },
                    { id: 'highlighter' as const, label: 'Resaltador' },
                  ].map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => setNewPenKind(k.id)}
                      className={`py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                        newPenKind === k.id
                          ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Nombre:</label>
                  <input
                    type="text"
                    value={newPenName}
                    onChange={(e) => setNewPenName(e.target.value)}
                    placeholder="Ej. Firma azul, Subrayado..."
                    className="w-full h-7 px-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] text-slate-500">Color:</span>
                    <input
                      type="color"
                      value={newPenColor}
                      onChange={(e) => setNewPenColor(e.target.value)}
                      className="w-7 h-7 rounded border border-slate-300 cursor-pointer bg-transparent"
                    />
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] text-slate-500">Grosor:</span>
                    <select
                      value={newPenSize}
                      onChange={(e) => setNewPenSize(Number(e.target.value))}
                      className="h-7 px-1.5 border border-slate-300 rounded-lg bg-white text-xs"
                    >
                      {STROKE_SIZES.map((s) => (
                        <option key={s} value={s}>
                          {s} px
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end space-x-1.5 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    className="px-2.5 py-1 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCustomPen}
                    className="px-3 py-1 looma-docs-gradient text-white rounded-lg font-medium hover:brightness-110 cursor-pointer"
                  >
                    Agregar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Lápices</span>
      </div>
      </InstrumentGroup>

      {/* 3. COLOR Y GROSOR (Espectro de color + Sólido + Efectos + Grosor fluido) */}
      <InstrumentGroup id="dib-color" label="Color" icon={Palette} expandedWidth={240} priority={3}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2">
        <div className="flex items-center space-x-1 h-16">
          {/* Selector de Color / Espectro */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('color')}
              title="Seleccionar color sólido, espectro o efecto de tinta"
              className={bigBtnCls(openMenu === 'color')}
            >
              <Palette className="w-5 h-5 looma-icon" />
              <span
                className="w-6 h-1.5 rounded-full mt-1 border border-black/15"
                style={{ backgroundColor: drawColor }}
              />
              <div className="flex items-center text-[10px] leading-tight mt-0.5">
                <span>Color</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'color' && (
              <div className="absolute top-full left-0 mt-1.5 z-50">
                <SpectrumColorPicker
                  color={drawColor}
                  effect={drawEffect}
                  onChange={(hex) => {
                    setDrawEffect('solid');
                    setDrawColor(hex);
                    const targetTool =
                      drawTool === 'select' || drawTool === 'lasso' || drawTool === 'eraser'
                        ? 'pen'
                        : drawTool;
                    executeCommand.setDrawMode(targetTool, hex, drawSize);
                  }}
                  onSelectEffect={(eff, fallbackColor) => {
                    setDrawEffect(eff);
                    setDrawColor(fallbackColor);
                    const targetTool =
                      drawTool === 'select' || drawTool === 'lasso' || drawTool === 'eraser'
                        ? 'pen'
                        : drawTool;
                    executeCommand.setDrawMode(targetTool, fallbackColor, drawSize);
                  }}
                  onClose={() => setOpenMenu(null)}
                />
              </div>
            )}
          </div>

          {/* Selector de Grosor */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('size')}
              title="Ajustar grosor del trazo"
              className={bigBtnCls(openMenu === 'size')}
            >
              <div className="flex items-center justify-center w-7 h-5">
                <div
                  className="w-6 rounded-full bg-current"
                  style={{ height: `${Math.min(12, Math.max(1.5, drawSize * 1.4))}px` }}
                />
              </div>
              <div className="flex items-center mt-1 text-[10px] leading-tight">
                <span>Grosor</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'size' && (
              <div className="absolute top-full left-0 mt-1.5 bg-white border border-slate-200 shadow-2xl rounded-xl p-3 z-50 w-52 text-xs space-y-2.5 animate-dropdown">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 text-[11px]">Grosor del trazo</span>
                  <span className="text-[11px] font-bold text-[#2F6BFF] tabular-nums">
                    {drawSize} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={16}
                  step={0.5}
                  value={drawSize}
                  onChange={(e) => {
                    const sz = Number(e.target.value);
                    setDrawSize(sz);
                    if (drawTool === 'pen' || drawTool === 'pencil' || drawTool === 'highlighter') {
                      executeCommand.setDrawMode(drawTool, drawColor, sz);
                    }
                  }}
                  className="w-full accent-[#2F6BFF]"
                />
                <div className="space-y-1 pt-1 border-t border-slate-100">
                  {STROKE_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setDrawSize(sz);
                        if (
                          drawTool === 'pen' ||
                          drawTool === 'pencil' ||
                          drawTool === 'highlighter'
                        ) {
                          executeCommand.setDrawMode(drawTool, drawColor, sz);
                        }
                        setOpenMenu(null);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between hover:bg-[#2F6BFF]/10 cursor-pointer ${
                        drawSize === sz
                          ? 'font-bold text-[#2F6BFF] bg-[#2F6BFF]/10'
                          : 'text-slate-700'
                      }`}
                    >
                      <span className="tabular-nums">{sz} px</span>
                      <div
                        className="w-16 rounded-full bg-slate-800"
                        style={{ height: `${Math.min(10, Math.max(1.5, sz * 1.2))}px` }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Color y grosor</span>
      </div>
      </InstrumentGroup>

      {/* 4. CONVERTIR (Tinta a forma y Tinta a fórmula) */}
      <InstrumentGroup id="dib-convertir" label="Convertir" icon={InkToShapeIcon} expandedWidth={165} priority={5}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2">
        <div className="flex items-center space-x-1 h-16">
          {/* Tinta a forma */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('inkToShape')}
              title="Convertir trazos a formas geométricas limpias"
              className={bigBtnCls(inkToShapeEnabled || openMenu === 'inkToShape')}
            >
              <InkToShapeIcon className="w-5 h-5 mb-0.5 looma-icon" />
              <div className="flex items-center text-[10px] leading-tight text-center">
                <span>Tinta a<br />forma</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500 self-end mb-0.5" />
              </div>
            </button>
            {openMenu === 'inkToShape' && (
              <div className="absolute top-full left-0 mt-1.5 bg-white border border-slate-200 shadow-2xl rounded-xl p-2.5 z-50 w-56 text-xs space-y-2 animate-dropdown">
                <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <span className="font-medium text-slate-700 text-[11px]">
                    Ajuste automático
                  </span>
                  <input
                    type="checkbox"
                    checked={inkToShapeEnabled}
                    onChange={(e) => setInkToShapeEnabled(e.target.checked)}
                    className="accent-[#2F6BFF]"
                  />
                </label>
                <div className="text-[10px] font-semibold text-slate-500 px-1">
                  Convertir a forma geométrica:
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {SHAPE_PRESETS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        executeCommand.insertImage(buildShapeDataUrl(s), s.width, s.height);
                        setOpenMenu(null);
                      }}
                      title={s.name}
                      className="h-8 flex items-center justify-center rounded-lg hover:bg-[#2F6BFF]/10 hover:text-[#2F6BFF] text-base cursor-pointer transition-colors"
                    >
                      {s.preview}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Tinta a fórmula / matemáticas */}
          <button
            type="button"
            onClick={() => setShowInkMathModal(true)}
            title="Convertir entrada de lápiz a ecuación matemática"
            className={bigBtnCls(false)}
          >
            <InkToMathIcon className="w-5 h-5 mb-0.5 looma-icon" />
            <span className="text-[10px] leading-tight text-center">
              Tinta a<br />fórmula
            </span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Convertir</span>
      </div>
      </InstrumentGroup>

      {/* 5. LIENZO (Lienzo de dibujo, Regla, Borrar todo) */}
      <InstrumentGroup id="dib-lienzo" label="Lienzo" icon={DrawingCanvasIcon} expandedWidth={205} priority={4}>
      <div className="flex flex-col justify-between items-center pl-2">
        <div className="flex items-center space-x-1 h-16">
          <button
            type="button"
            onClick={() => {
              executeCommand.insertTextBox('Área de lienzo de dibujo — usa Pluma, Lápiz o Resaltador sobre este bloque.');
              selectTool('pen');
            }}
            title="Insertar un lienzo de dibujo delimitado"
            className={bigBtnCls(false)}
          >
            <DrawingCanvasIcon className="w-5 h-5 mb-0.5 looma-icon" />
            <span className="text-[10px] leading-tight text-center">
              Lienzo de<br />dibujo
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowRuler(!showRuler);
              executeCommand.toggleRuler();
            }}
            title="Mostrar u ocultar regla de trazado"
            className={bigBtnCls(showRuler)}
          >
            <Ruler className="w-5 h-5 mb-0.5 looma-icon" />
            <span className="text-[10px] leading-tight text-center">Regla</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('clearConfirm')}
              title="Borrar todos los trazos del documento"
              className={bigBtnCls(openMenu === 'clearConfirm')}
            >
              <Trash className="w-5 h-5 mb-0.5 looma-icon" />
              <span className="text-[10px] leading-tight text-center">
                Borrar<br />todo
              </span>
            </button>
            {openMenu === 'clearConfirm' && (
              <div className="absolute top-full right-0 mt-1.5 bg-white border border-slate-200 shadow-2xl rounded-xl p-3 z-50 w-56 text-xs space-y-2 animate-dropdown">
                <div className="font-semibold text-slate-800">¿Borrar todos los trazos?</div>
                <p className="text-[11px] text-slate-500">
                  Se eliminarán todas las anotaciones a mano alzada del documento.
                </p>
                <div className="flex justify-end space-x-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    className="px-2.5 py-1 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.clearGraffiti();
                      setOpenMenu(null);
                    }}
                    className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-medium cursor-pointer"
                  >
                    Borrar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Lienzo</span>
      </div>
      </InstrumentGroup>

      {showInkMathModal && (
        <InkToMathModal
          onInsert={(eq) => executeCommand.insertEquation(eq)}
          onClose={() => setShowInkMathModal(false)}
        />
      )}
    </div>
  );
};
