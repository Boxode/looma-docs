import React, { useState } from 'react';

interface TableGridPickerProps {
  onSelect: (rows: number, cols: number) => void;
  onClose: () => void;
}

export const TableGridPicker: React.FC<TableGridPickerProps> = ({ onSelect, onClose }) => {
  const [hovered, setHovered] = useState<{ rows: number; cols: number }>({ rows: 0, cols: 0 });
  const [showCustom, setShowCustom] = useState(false);
  const [customCols, setCustomCols] = useState(4);
  const [customRows, setCustomRows] = useState(3);
  const maxRows = 8;
  const maxCols = 10;

  return (
    <div className="absolute top-full left-0 mt-1.5 w-max min-w-[248px] bg-white border border-slate-200 shadow-2xl rounded-xl p-3 z-50 select-none animate-dropdown">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-slate-800 whitespace-nowrap">
          {hovered.rows > 0 && hovered.cols > 0
            ? `Tabla de ${hovered.cols} × ${hovered.rows}`
            : 'Insertar tabla'}
        </span>
        {hovered.rows > 0 && hovered.cols > 0 && (
          <span className="text-[10px] font-semibold text-[#2F6BFF] bg-[#2F6BFF]/10 px-1.5 py-0.5 rounded-md tabular-nums">
            {hovered.cols}×{hovered.rows}
          </span>
        )}
      </div>

      <div
        className="grid gap-1 bg-slate-100/90 p-1.5 rounded-lg border border-slate-200 w-max"
        style={{ gridTemplateColumns: `repeat(${maxCols}, 18px)` }}
        onMouseLeave={() => setHovered({ rows: 0, cols: 0 })}
      >
        {Array.from({ length: maxRows }).map((_, rIdx) =>
          Array.from({ length: maxCols }).map((_, cIdx) => {
            const isHovered = rIdx < hovered.rows && cIdx < hovered.cols;
            return (
              <div
                key={`${rIdx}-${cIdx}`}
                className={`w-[18px] h-[18px] border transition-colors cursor-pointer rounded-[3px] ${
                  isHovered
                    ? 'bg-[#2F6BFF]/25 border-[#2F6BFF] shadow-[inset_0_0_0_1px_rgba(47,107,255,0.35)]'
                    : 'bg-white border-slate-300 hover:border-[#2F6BFF]/60'
                }`}
                onMouseEnter={() => setHovered({ rows: rIdx + 1, cols: cIdx + 1 })}
                onClick={() => {
                  onSelect(rIdx + 1, cIdx + 1);
                  onClose();
                }}
              />
            );
          })
        )}
      </div>

      {showCustom && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center space-x-1.5">
            <label className="text-slate-600">Col:</label>
            <input
              type="number"
              min={1}
              max={20}
              value={customCols}
              onChange={(e) => setCustomCols(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              className="w-12 h-6 px-1.5 border border-slate-300 rounded-md text-center bg-white focus:outline-none focus:border-[#2F6BFF]"
            />
            <label className="text-slate-600">Fil:</label>
            <input
              type="number"
              min={1}
              max={50}
              value={customRows}
              onChange={(e) => setCustomRows(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
              className="w-12 h-6 px-1.5 border border-slate-300 rounded-md text-center bg-white focus:outline-none focus:border-[#2F6BFF]"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onSelect(customRows, customCols);
              onClose();
            }}
            className="px-2.5 py-1 looma-docs-gradient text-white rounded-md font-medium hover:brightness-110 transition-all cursor-pointer"
          >
            Insertar
          </button>
        </div>
      )}

      <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center justify-between gap-4 text-[11px] whitespace-nowrap">
        <button
          type="button"
          onClick={() => setShowCustom((v) => !v)}
          className="text-[#2F6BFF] hover:underline font-medium cursor-pointer"
        >
          {showCustom ? 'Ocultar tamaño manual' : 'Tamaño personalizado...'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
};
