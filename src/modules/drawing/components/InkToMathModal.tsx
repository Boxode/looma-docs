import React, { useRef, useState } from 'react';
import { ModalShell } from '@/shared/ui/ModalShell';
import { InkToMathIcon, Eraser, Trash } from '@/shared/icons';

interface InkToMathModalProps {
  onInsert: (equation: string) => void;
  onClose: () => void;
}

const MATH_SYMBOLS = [
  '√', 'π', '∑', '∫', '∞', '±', '≤', '≥',
  '≠', '÷', '×', '²', '³', 'α', 'β', 'θ',
];

const QUICK_FORMULAS = [
  { label: 'Cuadrática', expr: 'x = (-b ± √(b² - 4ac)) / 2a' },
  { label: 'Pitágoras', expr: 'a² + b² = c²' },
  { label: 'Integral', expr: '∫ₐᵇ f(x) dx = F(b) - F(a)' },
  { label: 'Sumatoria', expr: '∑ᵢ₌₁ⁿ xᵢ / n' },
  { label: 'Euler', expr: 'e^(iπ) + 1 = 0' },
];

export const InkToMathModal: React.FC<InkToMathModalProps> = ({ onInsert, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasStrokes, setHasStrokes] = useState(false);
  const [equation, setEquation] = useState('a² + b² = c²');

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2F6BFF';
    setHasStrokes(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
  };

  return (
    <ModalShell
      title="Entrada de lápiz a matemáticas"
      subtitle="Traza o compone tu fórmula matemática e insértala directamente en el documento"
      icon={<InkToMathIcon className="w-4 h-4" />}
      widthClass="max-w-xl"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={handleClearCanvas}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer transition-colors"
          >
            <Trash className="w-3.5 h-3.5 looma-icon" />
            <span>Limpiar pizarra</span>
          </button>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                if (equation.trim()) {
                  onInsert(equation.trim());
                  onClose();
                }
              }}
              className="px-4 py-1.5 rounded-lg looma-docs-gradient hover:brightness-110 text-white font-semibold shadow-sm cursor-pointer transition-all"
            >
              Insertar ecuación
            </button>
          </div>
        </>
      }
    >
      <div className="p-5 space-y-4">
        {/* Vista previa matemática */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">
            Vista previa de la fórmula
          </div>
          <div className="font-serif italic text-xl text-slate-900 min-h-[28px] tracking-wide">
            {equation || 'Escribe o traza una ecuación...'}
          </div>
        </div>

        {/* Pizarra interactiva de trazo */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-600">
            <span className="font-medium">Área de escritura a mano</span>
            {hasStrokes && (
              <button
                type="button"
                onClick={handleClearCanvas}
                className="flex items-center space-x-1 text-[#2F6BFF] hover:underline cursor-pointer"
              >
                <Eraser className="w-3 h-3" />
                <span>Borrar trazo</span>
              </button>
            )}
          </div>
          <canvas
            ref={canvasRef}
            width={520}
            height={140}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="looma-paper-preview w-full h-36 rounded-xl border-2 border-dashed border-slate-300 bg-white cursor-crosshair touch-none"
          />
        </div>

        {/* Editor de fórmula + teclado de símbolos */}
        <div className="space-y-2">
          <input
            type="text"
            value={equation}
            onChange={(e) => setEquation(e.target.value)}
            placeholder="Edita o escribe la expresión matemática..."
            className="w-full h-8 px-3 border border-slate-300 rounded-lg bg-white text-xs font-mono focus:outline-none focus:border-[#2F6BFF]"
          />

          <div className="flex flex-wrap gap-1">
            {MATH_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setEquation((prev) => `${prev}${sym}`)}
                className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:border-[#2F6BFF] hover:text-[#2F6BFF] font-medium text-xs transition-colors cursor-pointer"
              >
                {sym}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {QUICK_FORMULAS.map((f) => (
              <button
                key={f.label}
                type="button"
                onClick={() => setEquation(f.expr)}
                className="px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 hover:border-[#2F6BFF] hover:text-[#2F6BFF] text-[11px] font-medium transition-colors cursor-pointer"
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
