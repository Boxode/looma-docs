import React, { useRef, useState } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '../core/editorInstance';

const PX_PER_CM = 96 / 2.54; // 37.7952756 px = 1 cm a 96 DPI

/**
 * Regla horizontal graduada en centímetros con tiradores arrastrables de margen izquierdo y derecho,
 * sincronizada 1:1 con el ancho de página, márgenes y zoom activo (estilo Word / WordCraft).
 */
export const DocumentRuler: React.FC = () => {
  const { pageSetup, setPageSetup, metadata, appTheme, showRuler } = useDocumentStore();
  const [dragging, setDragging] = useState<'left' | 'right' | null>(null);
  const [dragCm, setDragCm] = useState<number | null>(null);
  const rulerRef = useRef<HTMLDivElement>(null);

  if (!showRuler) return null;

  const scale = Math.max(0.5, Math.min(2, (metadata.zoom || 100) / 100));
  const pageW = pageSetup.width || 816;
  const scaledW = Math.round(pageW * scale);
  const leftMarginPx = pageSetup.margins.left ?? 96;
  const rightMarginPx = pageSetup.margins.right ?? 96;
  const scaledLeft = leftMarginPx * scale;
  const scaledRight = rightMarginPx * scale;
  const printableW = Math.max(40, scaledW - scaledLeft - scaledRight);

  const isLight = appTheme === 'ivory';
  const cmPerPx = 1 / (PX_PER_CM * scale);

  // Construir marcas cada 0.25 cm desde el margen izquierdo hacia ambos lados
  const totalCmRight = Math.ceil((pageW - leftMarginPx) / PX_PER_CM);
  const totalCmLeft = Math.ceil(leftMarginPx / PX_PER_CM);

  const ticks: Array<{ x: number; kind: 'major' | 'half' | 'quarter'; label?: string }> = [];

  for (let i = 1; i <= totalCmLeft * 4; i++) {
    const cm = i / 4;
    const x = scaledLeft - cm * PX_PER_CM * scale;
    if (x < 2) break;
    ticks.push({
      x,
      kind: i % 4 === 0 ? 'major' : i % 2 === 0 ? 'half' : 'quarter',
      label: i % 4 === 0 ? String(Math.round(cm)) : undefined,
    });
  }

  for (let i = 0; i <= totalCmRight * 4; i++) {
    const cm = i / 4;
    const x = scaledLeft + cm * PX_PER_CM * scale;
    if (x > scaledW - 2) break;
    ticks.push({
      x,
      kind: i % 4 === 0 ? 'major' : i % 2 === 0 ? 'half' : 'quarter',
      label: i % 4 === 0 && i > 0 ? String(Math.round(cm)) : undefined,
    });
  }

  const startDrag = (side: 'left' | 'right') => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(side);

    const onMove = (ev: MouseEvent) => {
      const rect = rulerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const relX = ev.clientX - rect.left;
      const minMargin = 24;
      const maxMargin = Math.max(minMargin + 20, pageW * 0.42);

      if (side === 'left') {
        const nextLeft = Math.round(Math.max(minMargin, Math.min(maxMargin, relX / scale)));
        setDragCm(Number((nextLeft / PX_PER_CM).toFixed(2)));
        const m = useDocumentStore.getState().pageSetup.margins;
        setPageSetup({ margins: { ...m, left: nextLeft } });
        executeCommand.setMargins(m.top, m.right, m.bottom, nextLeft);
      } else {
        const nextRight = Math.round(
          Math.max(minMargin, Math.min(maxMargin, (scaledW - relX) / scale))
        );
        setDragCm(Number((nextRight / PX_PER_CM).toFixed(2)));
        const m = useDocumentStore.getState().pageSetup.margins;
        setPageSetup({ margins: { ...m, right: nextRight } });
        executeCommand.setMargins(m.top, nextRight, m.bottom, m.left);
      }
    };

    const onUp = () => {
      setDragging(null);
      setDragCm(null);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      editor-component="menu"
      className={`w-full flex justify-center shrink-0 select-none border-b z-10 ${
        isLight
          ? 'bg-[#EAE7DF] border-[#111318]/12'
          : 'bg-[#0E1117] border-white/10'
      }`}
    >
      <div
        ref={rulerRef}
        style={{ width: `${scaledW}px` }}
        className="relative h-6 overflow-visible"
        title={`Ancho de página: ${(pageW / PX_PER_CM).toFixed(1)} cm · Arrastra los bordes de margen para ajustar`}
      >
        {/* Zona de margen izquierdo (sombreada) */}
        <div
          style={{ left: 0, width: `${scaledLeft}px` }}
          className={`absolute top-0 bottom-0 ${
            isLight ? 'bg-[#DCD8CE]' : 'bg-[#171B24]'
          }`}
        />

        {/* Zona imprimible activa */}
        <div
          style={{ left: `${scaledLeft}px`, width: `${printableW}px` }}
          className={`absolute top-0.5 bottom-0.5 border-x ${
            isLight
              ? 'bg-white border-[#111318]/20'
              : 'bg-[#1F2633] border-white/20'
          }`}
        />

        {/* Zona de margen derecho (sombreada) */}
        <div
          style={{ right: 0, width: `${scaledRight}px` }}
          className={`absolute top-0 bottom-0 ${
            isLight ? 'bg-[#DCD8CE]' : 'bg-[#171B24]'
          }`}
        />

        {/* Marcas y números en cm */}
        {ticks.map((tk, idx) => (
          <React.Fragment key={idx}>
            {tk.label ? (
              <span
                style={{ left: `${tk.x}px` }}
                className={`absolute top-1 -translate-x-1/2 font-mono text-[9px] leading-none pointer-events-none ${
                  isLight ? 'text-[#3F4452]' : 'text-[#9BA3B8]'
                }`}
              >
                {tk.label}
              </span>
            ) : (
              <span
                style={{ left: `${tk.x}px` }}
                className={`absolute bottom-1 w-px pointer-events-none ${
                  tk.kind === 'half' ? 'h-2' : 'h-1'
                } ${isLight ? 'bg-[#3F4452]/50' : 'bg-[#9BA3B8]/45'}`}
              />
            )}
          </React.Fragment>
        ))}

        {/* Tirador arrastrable de margen izquierdo */}
        <div
          onMouseDown={startDrag('left')}
          style={{ left: `${scaledLeft - 4}px` }}
          title={`Margen izquierdo: ${(leftMarginPx * scale * cmPerPx).toFixed(2)} cm (arrastra para ajustar)`}
          className="absolute top-0 bottom-0 w-2 cursor-ew-resize group z-20 flex items-center justify-center"
        >
          <div className="w-[3px] h-3.5 bg-[#2F6BFF]/70 group-hover:bg-[#2F6BFF] rounded-full transition-colors" />
          {dragging === 'left' && dragCm !== null && (
            <div className="absolute top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-[#111318] text-white font-mono text-[9px] whitespace-nowrap shadow-md">
              Izq: {dragCm} cm
            </div>
          )}
        </div>

        {/* Tirador arrastrable de margen derecho */}
        <div
          onMouseDown={startDrag('right')}
          style={{ right: `${scaledRight - 4}px` }}
          title={`Margen derecho: ${(rightMarginPx * scale * cmPerPx).toFixed(2)} cm (arrastra para ajustar)`}
          className="absolute top-0 bottom-0 w-2 cursor-ew-resize group z-20 flex items-center justify-center"
        >
          <div className="w-[3px] h-3.5 bg-[#2F6BFF]/70 group-hover:bg-[#2F6BFF] rounded-full transition-colors" />
          {dragging === 'right' && dragCm !== null && (
            <div className="absolute top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-[#111318] text-white font-mono text-[9px] whitespace-nowrap shadow-md">
              Der: {dragCm} cm
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Regla vertical graduada en centímetros a la izquierda de la página con tiradores arrastrables
 * para margen superior e inferior (estilo Word / WordCraft).
 */
export const VerticalDocumentRuler: React.FC = () => {
  const { pageSetup, setPageSetup, metadata, appTheme, showRuler } = useDocumentStore();
  const [dragging, setDragging] = useState<'top' | 'bottom' | null>(null);
  const [dragCm, setDragCm] = useState<number | null>(null);
  const vRulerRef = useRef<HTMLDivElement>(null);

  if (!showRuler) return null;

  const scale = Math.max(0.5, Math.min(2, (metadata.zoom || 100) / 100));
  const pageH = pageSetup.height || 1056;
  const scaledH = Math.round(pageH * scale);
  const topMarginPx = pageSetup.margins.top ?? 96;
  const bottomMarginPx = pageSetup.margins.bottom ?? 96;
  const scaledTop = topMarginPx * scale;
  const scaledBottom = bottomMarginPx * scale;
  const printableH = Math.max(40, scaledH - scaledTop - scaledBottom);

  const isLight = appTheme === 'ivory';

  const totalCmDown = Math.ceil((pageH - topMarginPx) / PX_PER_CM);
  const totalCmUp = Math.ceil(topMarginPx / PX_PER_CM);

  const ticks: Array<{ y: number; kind: 'major' | 'half'; label?: string }> = [];
  for (let i = 1; i <= totalCmUp * 2; i++) {
    const cm = i / 2;
    const y = scaledTop - cm * PX_PER_CM * scale;
    if (y < 4) break;
    ticks.push({
      y,
      kind: i % 2 === 0 ? 'major' : 'half',
      label: i % 2 === 0 ? String(Math.round(cm)) : undefined,
    });
  }
  for (let i = 0; i <= totalCmDown * 2; i++) {
    const cm = i / 2;
    const y = scaledTop + cm * PX_PER_CM * scale;
    if (y > scaledH - 4) break;
    ticks.push({
      y,
      kind: i % 2 === 0 ? 'major' : 'half',
      label: i % 2 === 0 && i > 0 ? String(Math.round(cm)) : undefined,
    });
  }

  const startDrag = (side: 'top' | 'bottom') => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(side);

    const onMove = (ev: MouseEvent) => {
      const rect = vRulerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const relY = ev.clientY - rect.top;
      const minMargin = 24;
      const maxMargin = Math.max(minMargin + 20, pageH * 0.38);

      if (side === 'top') {
        const nextTop = Math.round(Math.max(minMargin, Math.min(maxMargin, relY / scale)));
        setDragCm(Number((nextTop / PX_PER_CM).toFixed(2)));
        const m = useDocumentStore.getState().pageSetup.margins;
        setPageSetup({ margins: { ...m, top: nextTop } });
        executeCommand.setMargins(nextTop, m.right, m.bottom, m.left);
      } else {
        const nextBottom = Math.round(
          Math.max(minMargin, Math.min(maxMargin, (scaledH - relY) / scale))
        );
        setDragCm(Number((nextBottom / PX_PER_CM).toFixed(2)));
        const m = useDocumentStore.getState().pageSetup.margins;
        setPageSetup({ margins: { ...m, bottom: nextBottom } });
        executeCommand.setMargins(m.top, m.right, nextBottom, m.left);
      }
    };

    const onUp = () => {
      setDragging(null);
      setDragCm(null);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      ref={vRulerRef}
      editor-component="menu"
      style={{ height: `${scaledH}px` }}
      className={`relative w-6 shrink-0 select-none border-r mr-2 ${
        isLight
          ? 'bg-[#EAE7DF] border-[#111318]/12'
          : 'bg-[#0E1117] border-white/10'
      }`}
      title={`Alto de página: ${(pageH / PX_PER_CM).toFixed(1)} cm · Arrastra los márgenes superior e inferior`}
    >
      {/* Margen superior */}
      <div
        style={{ top: 0, height: `${scaledTop}px` }}
        className={`absolute left-0 right-0 ${isLight ? 'bg-[#DCD8CE]' : 'bg-[#171B24]'}`}
      />
      {/* Zona imprimible vertical */}
      <div
        style={{ top: `${scaledTop}px`, height: `${printableH}px` }}
        className={`absolute left-0.5 right-0.5 border-y ${
          isLight ? 'bg-white border-[#111318]/20' : 'bg-[#1F2633] border-white/20'
        }`}
      />
      {/* Margen inferior */}
      <div
        style={{ bottom: 0, height: `${scaledBottom}px` }}
        className={`absolute left-0 right-0 ${isLight ? 'bg-[#DCD8CE]' : 'bg-[#171B24]'}`}
      />

      {ticks.map((tk, idx) => (
        <React.Fragment key={idx}>
          {tk.label ? (
            <span
              style={{ top: `${tk.y}px` }}
              className={`absolute left-1 -translate-y-1/2 font-mono text-[8.5px] leading-none pointer-events-none ${
                isLight ? 'text-[#3F4452]' : 'text-[#9BA3B8]'
              }`}
            >
              {tk.label}
            </span>
          ) : (
            <span
              style={{ top: `${tk.y}px` }}
              className={`absolute right-1 h-px w-1.5 pointer-events-none ${
                isLight ? 'bg-[#3F4452]/50' : 'bg-[#9BA3B8]/45'
              }`}
            />
          )}
        </React.Fragment>
      ))}

      {/* Tirador margen superior */}
      <div
        onMouseDown={startDrag('top')}
        style={{ top: `${scaledTop - 4}px` }}
        title={`Margen superior: ${(topMarginPx / PX_PER_CM).toFixed(2)} cm`}
        className="absolute left-0 right-0 h-2 cursor-ns-resize group z-20 flex items-center justify-center"
      >
        <div className="h-[3px] w-3.5 bg-[#2F6BFF]/70 group-hover:bg-[#2F6BFF] rounded-full transition-colors" />
        {dragging === 'top' && dragCm !== null && (
          <div className="absolute left-7 top-1/2 -translate-y-1/2 px-1.5 py-0.5 bg-[#111318] text-white font-mono text-[9px] whitespace-nowrap shadow-md">
            Sup: {dragCm} cm
          </div>
        )}
      </div>

      {/* Tirador margen inferior */}
      <div
        onMouseDown={startDrag('bottom')}
        style={{ bottom: `${scaledBottom - 4}px` }}
        title={`Margen inferior: ${(bottomMarginPx / PX_PER_CM).toFixed(2)} cm`}
        className="absolute left-0 right-0 h-2 cursor-ns-resize group z-20 flex items-center justify-center"
      >
        <div className="h-[3px] w-3.5 bg-[#2F6BFF]/70 group-hover:bg-[#2F6BFF] rounded-full transition-colors" />
        {dragging === 'bottom' && dragCm !== null && (
          <div className="absolute left-7 top-1/2 -translate-y-1/2 px-1.5 py-0.5 bg-[#111318] text-white font-mono text-[9px] whitespace-nowrap shadow-md">
            Inf: {dragCm} cm
          </div>
        )}
      </div>
    </div>
  );
};
