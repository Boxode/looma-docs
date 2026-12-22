import React, { useEffect, useRef, useState } from 'react';

interface SpectrumColorPickerProps {
  color: string;
  effect?: 'solid' | 'rainbow' | 'galaxy' | 'ocean' | 'gold' | 'lava';
  onChange: (hex: string) => void;
  onSelectEffect?: (effect: 'solid' | 'rainbow' | 'galaxy' | 'ocean' | 'gold' | 'lava', fallbackColor: string) => void;
  onClose?: () => void;
}

const QUICK_SWATCHES = [
  '#0F172A', '#334155', '#64748B', '#FFFFFF',
  '#2F6BFF', '#0EA5E9', '#10B981', '#F59E0B',
  '#EF4444', '#EC4899', '#8B5CF6', '#14B8A6',
];

const INK_EFFECTS = [
  {
    id: 'rainbow',
    name: 'Arcoíris',
    color: '#EC4899',
    gradient: 'linear-gradient(135deg, #EF4444, #F59E0B, #10B981, #3B82F6, #8B5CF6)',
  },
  {
    id: 'galaxy',
    name: 'Galaxia',
    color: '#6366F1',
    gradient: 'linear-gradient(135deg, #0F172A, #4F46E5, #A855F7, #EC4899)',
  },
  {
    id: 'ocean',
    name: 'Océano',
    color: '#0284C7',
    gradient: 'linear-gradient(135deg, #0F172A, #0284C7, #22D3EE, #A5F3FC)',
  },
  {
    id: 'gold',
    name: 'Oro metálico',
    color: '#D97706',
    gradient: 'linear-gradient(135deg, #78350F, #D97706, #FDE047, #B45309)',
  },
  {
    id: 'lava',
    name: 'Lava',
    color: '#DC2626',
    gradient: 'linear-gradient(135deg, #450A0A, #DC2626, #F97316, #FACC15)',
  },
];

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { h: 222, s: 0.82, v: 1 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export const SpectrumColorPicker: React.FC<SpectrumColorPickerProps> = ({
  color,
  effect = 'solid',
  onChange,
  onSelectEffect,
  onClose,
}) => {
  const [mode, setMode] = useState<'spectrum' | 'solid' | 'effects'>('spectrum');
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [hexInput, setHexInput] = useState(color.toUpperCase());
  const padRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    setHexInput(color.toUpperCase());
  }, [color]);

  const updateFromPad = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const next = { ...hsv, s, v };
    setHsv(next);
    const hex = hsvToHex(next.h, next.s, next.v);
    setHexInput(hex);
    onChange(hex);
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (draggingRef.current) updateFromPad(e.clientX, e.clientY);
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  const pureHueHex = hsvToHex(hsv.h, 1, 1);

  return (
    <div className="w-64 bg-white border border-slate-200 shadow-2xl rounded-xl p-3 text-xs space-y-2.5 animate-dropdown">
      {/* Selector de modo: Espectro / Sólido / Efectos */}
      <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg">
        {[
          { id: 'spectrum' as const, label: 'Espectro' },
          { id: 'solid' as const, label: 'Sólido' },
          { id: 'effects' as const, label: 'Efectos' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMode(tab.id)}
            className={`py-1 rounded-md text-[11px] font-medium transition-all cursor-pointer ${
              mode === tab.id
                ? 'bg-white text-[#2F6BFF] font-semibold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* MODO 1: ESPECTRO DE COLOR 2D + MATIZ */}
      {mode === 'spectrum' && (
        <div className="space-y-2.5">
          <div
            ref={padRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              updateFromPad(e.clientX, e.clientY);
            }}
            className="relative w-full h-32 rounded-lg overflow-hidden cursor-crosshair border border-slate-200 select-none"
            style={{ backgroundColor: pureHueHex }}
          >
            <div
              className="absolute inset-0"
              style={{ background: 'linear-gradient(to right, #ffffff, transparent)' }}
            />
            <div
              className="absolute inset-0"
              style={{ background: 'linear-gradient(to top, #000000, transparent)' }}
            />
            <div
              className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.6)] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
                backgroundColor: color,
              }}
            />
          </div>

          {/* Barra de matiz (Hue) */}
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>Matiz del espectro</span>
              <span className="font-mono">{Math.round(hsv.h)}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={359}
              value={Math.round(hsv.h)}
              onChange={(e) => {
                const h = Number(e.target.value);
                const next = { ...hsv, h };
                setHsv(next);
                const hex = hsvToHex(next.h, next.s, next.v);
                setHexInput(hex);
                onChange(hex);
              }}
              className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
              style={{
                background:
                  'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
              }}
            />
          </div>
        </div>
      )}

      {/* MODO 2: COLORES SÓLIDOS */}
      {mode === 'solid' && (
        <div className="grid grid-cols-6 gap-1.5 py-1">
          {QUICK_SWATCHES.map((sw) => {
            const active = sw.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={sw}
                type="button"
                onClick={() => {
                  setHsv(hexToHsv(sw));
                  setHexInput(sw);
                  onChange(sw);
                }}
                title={sw}
                className={`w-8 h-8 rounded-lg border transition-transform hover:scale-110 cursor-pointer ${
                  active ? 'ring-2 ring-[#2F6BFF] border-[#2F6BFF]' : 'border-slate-300'
                }`}
                style={{ backgroundColor: sw }}
              />
            );
          })}
        </div>
      )}

      {/* MODO 3: EFECTOS / PATRONES DE TINTA */}
      {mode === 'effects' && (
        <div className="space-y-1.5 py-0.5">
          {INK_EFFECTS.map((ef) => (
            <button
              key={ef.id}
              type="button"
              onClick={() => {
                setHsv(hexToHsv(ef.color));
                setHexInput(ef.color);
                onSelectEffect?.(
                  ef.id as 'rainbow' | 'galaxy' | 'ocean' | 'gold' | 'lava',
                  ef.color
                );
                onClose?.();
              }}
              className={`w-full flex items-center space-x-2.5 p-1.5 rounded-lg border transition-colors cursor-pointer ${
                effect === ef.id
                  ? 'border-[#2F6BFF] bg-[#2F6BFF]/10'
                  : 'border-slate-200 hover:border-[#2F6BFF] hover:bg-slate-50'
              }`}
            >
              <span
                className="w-10 h-5 rounded-md border border-black/10 shrink-0"
                style={{ background: ef.gradient }}
              />
              <span className="text-[11px] font-medium text-slate-700">{ef.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Código HEX + Vista previa */}
      <div className="flex items-center space-x-2 pt-2 border-t border-slate-200">
        <span
          className="w-6 h-6 rounded-md border border-slate-300 shrink-0 shadow-2xs"
          style={{ backgroundColor: color }}
        />
        <span className="text-[10px] font-semibold text-slate-500">HEX</span>
        <input
          type="text"
          value={hexInput}
          onChange={(e) => {
            const val = e.target.value.toUpperCase();
            setHexInput(val);
            if (/^#[0-9A-F]{6}$/.test(val)) {
              setHsv(hexToHsv(val));
              onChange(val);
            }
          }}
          className="flex-1 h-6 px-2 border border-slate-300 rounded-md font-mono text-[11px] uppercase bg-white focus:outline-none focus:border-[#2F6BFF]"
        />
      </div>
    </div>
  );
};
