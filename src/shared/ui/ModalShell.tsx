import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from '@/shared/icons';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  widthClass?: string;
  onClose: () => void;
  footer?: React.ReactNode;
  tabs?: React.ReactNode;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  icon,
  widthClass = 'max-w-lg',
  onClose: onCloseProp,
  footer,
  tabs,
  children,
}) => {
  // Fundido de salida (como Word): se anima 130 ms y luego se desmonta.
  const [closing, setClosing] = useState(false);
  const timer = useRef<number | null>(null);
  const onClose = useCallback(() => {
    if (timer.current !== null) return;
    setClosing(true);
    timer.current = window.setTimeout(onCloseProp, 130);
  }, [onCloseProp]);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return createPortal(
    <div
      editor-component="menu"
      role="dialog"
      aria-modal="true"
      className={`fixed inset-0 bg-[var(--looma-bg)]/72 backdrop-blur-[3px] z-[9999] flex items-center justify-center p-4 select-none ${closing ? 'animate-backdrop-out' : 'animate-backdrop'}`}
      onClick={onClose}
    >
      <div
        className={`looma-theme-surface looma-dialog relative bg-[var(--looma-rail)] text-[var(--looma-text)] border border-[var(--looma-hairline-strong)] shadow-[0_32px_84px_-20px_rgba(0,0,0,0.85)] w-full ${widthClass} max-h-[88vh] flex flex-col overflow-hidden text-xs ${closing ? 'animate-modal-out' : 'animate-modal'} my-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera técnica: marcador cuadrado + rótulo monoespaciado */}
        <div className="relative h-11 bg-[var(--looma-chrome)] text-[var(--looma-text)] px-4 flex items-center justify-between shrink-0 border-b border-[var(--looma-hairline)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-[var(--looma-docs-start)] via-[var(--looma-docs-end)] to-transparent opacity-70"
          />
          <div className="flex items-center gap-3 min-w-0">
            {icon ? (
              <div className="w-7 h-7 border border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] flex items-center justify-center text-[var(--looma-accent)] shrink-0 [&_svg]:w-3.5 [&_svg]:h-3.5">
                {icon}
              </div>
            ) : (
              <span aria-hidden="true" className="w-1.5 h-1.5 bg-[var(--looma-accent)] shrink-0" />
            )}
            <div className="min-w-0">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--looma-text)] truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-[var(--looma-muted)] truncate mt-px">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diálogo"
            className="h-6 w-6 rounded-[2px] flex items-center justify-center text-[var(--looma-muted)] hover:text-[var(--looma-text)] hover:bg-[var(--looma-surface-hover)] transition-colors cursor-pointer shrink-0"
          >
            <X weight="bold" className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Pestañas opcionales */}
        {tabs && <div className="shrink-0 border-b border-[var(--looma-hairline)]">{tabs}</div>}

        {/* Contenido desplazable */}
        <div className="flex-1 overflow-y-auto">{children}</div>

        {/* Pie del diálogo */}
        {footer && (
          <div className="bg-[var(--looma-chrome)] px-4 py-2.5 border-t border-[var(--looma-hairline)] flex items-center justify-between shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
