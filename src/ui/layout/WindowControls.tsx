import React, { useEffect, useState } from 'react';
import { Minus, Square, Copy, X } from '@/ui/icons';
import { windowBridge } from '../../services/platform/windowBridge';

interface WindowControlsProps {
  className?: string;
  light?: boolean;
}

export const WindowControls: React.FC<WindowControlsProps> = ({ className = '', light = false }) => {
  const [isMaximized, setIsMaximized] = useState(false);

  const checkMaximized = async () => {
    const max = await windowBridge.isMaximized();
    setIsMaximized(max);
  };

  useEffect(() => {
    checkMaximized();
    window.addEventListener('resize', checkMaximized);
    return () => window.removeEventListener('resize', checkMaximized);
  }, []);

  const handleMinimize = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await windowBridge.minimize();
  };

  const handleToggleMaximize = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await windowBridge.toggleMaximize();
    setTimeout(checkMaximized, 100);
  };

  const handleClose = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await windowBridge.close();
  };

  const divider = light ? 'border-l border-[#111318]/12' : 'border-l border-[#EDEFF5]/10';
  const btnBase =
    'h-11 w-11 rounded-none flex items-center justify-center transition-colors select-none cursor-pointer titlebar-no-drag';
  const normalBtn = light
    ? 'text-[#3F4452] hover:bg-[#111318]/8 hover:text-[#111318] active:bg-[#111318]/14'
    : 'text-[#8A90A2] hover:bg-white/[0.07] hover:text-[#EDEFF5] active:bg-white/[0.12]';
  const closeBtn = light
    ? 'text-[#3F4452] hover:bg-[#E11D48] hover:text-white active:bg-[#BE123C]'
    : 'text-[#8A90A2] hover:bg-[#E11D48] hover:text-white active:bg-[#BE123C]';

  return (
    <div
      className={`flex items-center h-full titlebar-no-drag z-30 ${divider} ${className}`}
      data-tauri-drag-region="false"
    >
      <button
        type="button"
        onClick={handleMinimize}
        title="Minimizar"
        className={`${btnBase} ${normalBtn}`}
        aria-label="Minimizar"
      >
        <Minus weight="bold" className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={handleToggleMaximize}
        title={isMaximized ? 'Restaurar tamaño' : 'Maximizar'}
        className={`${btnBase} ${normalBtn}`}
        aria-label={isMaximized ? 'Restaurar' : 'Maximizar'}
      >
        {isMaximized ? (
          <Copy weight="bold" className="w-3 h-3" />
        ) : (
          <Square weight="bold" className="w-3 h-3" />
        )}
      </button>

      <button
        type="button"
        onClick={handleClose}
        title="Cerrar (Alt+F4)"
        className={`${btnBase} ${closeBtn}`}
        aria-label="Cerrar"
      >
        <X weight="bold" className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
