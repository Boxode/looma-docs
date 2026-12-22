import React, { useState, useMemo } from 'react';
import { ModalShell } from '@/shared/ui/ModalShell';
import { Pi, MagnifyingGlass } from '@/shared/icons';

interface SymbolPickerModalProps {
  onSelect: (symbol: string) => void;
  onClose: () => void;
}

const SYMBOLS_GROUPS = [
  {
    id: 'math',
    category: 'Matemáticos',
    items: ['±', '×', '÷', '≠', '≈', '≤', '≥', '∞', '∑', '∏', '√', '∫', '∂', '∆', 'π', '°', '‰', '¼', '½', '¾'],
  },
  {
    id: 'currency',
    category: 'Monedas y Legal',
    items: ['$', '€', '£', '¥', '¢', '©', '®', '™', '§', '¶', '№', '@', '&', '%'],
  },
  {
    id: 'arrows',
    category: 'Flechas y Tipografía',
    items: ['←', '↑', '→', '↓', '↔', '⇒', '⇔', '•', '◦', '▪', '«', '»', '—', '–', '…', '✓', '✗', '★', '☆'],
  },
  {
    id: 'greek',
    category: 'Letras Griegas',
    items: ['α', 'β', 'γ', 'δ', 'ε', 'θ', 'λ', 'μ', 'π', 'ρ', 'σ', 'τ', 'φ', 'ψ', 'ω', 'Δ', 'Σ', 'Φ', 'Ψ', 'Ω'],
  },
];

export const SymbolPickerModal: React.FC<SymbolPickerModalProps> = ({ onSelect, onClose }) => {
  const [activeGroup, setActiveGroup] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [hovered, setHovered] = useState<string>('π');

  const visibleGroups = useMemo(() => {
    return SYMBOLS_GROUPS.filter((g) => activeGroup === 'all' || g.id === activeGroup)
      .map((g) => ({
        ...g,
        items: query.trim()
          ? g.items.filter(
              (s) =>
                s.includes(query.trim()) ||
                g.category.toLowerCase().includes(query.trim().toLowerCase())
            )
          : g.items,
      }))
      .filter((g) => g.items.length > 0);
  }, [activeGroup, query]);

  const unicodeHex = hovered
    ? `U+${hovered.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')}`
    : '';

  return (
    <ModalShell
      title="Insertar Símbolo o Carácter Especial"
      subtitle="Selecciona un glifo para insertarlo en la posición del cursor"
      icon={<Pi weight="duotone" className="w-4 h-4" />}
      widthClass="max-w-lg"
      onClose={onClose}
      footer={
        <>
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center text-lg font-semibold text-slate-900">
              {hovered}
            </div>
            <div className="text-[11px] leading-tight">
              <div className="font-semibold text-slate-700">Vista previa</div>
              <div className="font-mono text-[10px] text-slate-500">{unicodeHex}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-medium transition-colors cursor-pointer"
          >
            Cancelar
          </button>
        </>
      }
    >
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <MagnifyingGlass className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar categoría o pegar símbolo..."
              className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
            />
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {[{ id: 'all', category: 'Todos' }, ...SYMBOLS_GROUPS].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGroup(g.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  activeGroup === g.id
                    ? 'looma-docs-gradient text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {g.category}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
          {visibleGroups.map((group) => (
            <div key={group.id}>
              <div className="text-[10px] font-mono uppercase tracking-wider font-semibold text-slate-500 mb-1.5">
                {group.category}
              </div>
              <div className="grid grid-cols-10 gap-1.5">
                {group.items.map((sym) => (
                  <button
                    key={`${group.id}-${sym}`}
                    type="button"
                    onMouseEnter={() => setHovered(sym)}
                    onFocus={() => setHovered(sym)}
                    onClick={() => {
                      onSelect(sym);
                      onClose();
                    }}
                    className="h-9 border border-slate-200 hover:border-[#2F6BFF] hover:bg-sky-50 hover:scale-105 rounded-lg flex items-center justify-center text-base font-medium text-slate-800 transition-all cursor-pointer"
                    title={`Insertar ${sym}`}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
};
