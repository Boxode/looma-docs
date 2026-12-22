import React from 'react';
import { useToastStore } from './useToastStore';
import { LoomaStar } from '@/shared/brand/LoomaMarks';
import { X, Warning, WarningCircle, Info } from '@/shared/icons';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-10 right-4 z-[80] flex flex-col gap-2 pointer-events-none max-w-sm">
      {toasts.map((toast) => {
        const leftRail =
          toast.type === 'success'
            ? 'border-l-[#22D3EE]'
            : toast.type === 'error'
            ? 'border-l-[#F43F5E]'
            : toast.type === 'warning'
            ? 'border-l-[#F97316]'
            : 'border-l-[#2F6BFF]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto relative overflow-hidden rounded-none bg-[#0A0C12] border border-[#EDEFF5]/18 border-l-2 ${leftRail} px-3.5 py-2.5 text-xs text-[#EDEFF5] shadow-[0_22px_54px_-14px_rgba(0,0,0,0.92)] flex items-start gap-2.5 animate-toast`}
          >
            <div className="mt-0.5 shrink-0">
              {toast.type === 'success' && <LoomaStar size={14} glow />}
              {toast.type === 'info' && <Info weight="duotone" className="w-4 h-4 text-[#22D3EE]" />}
              {toast.type === 'warning' && (
                <Warning weight="duotone" className="w-4 h-4 text-[#FB923C]" />
              )}
              {toast.type === 'error' && (
                <WarningCircle weight="duotone" className="w-4 h-4 text-[#F43F5E]" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#EDEFF5] leading-snug">
                {toast.title}
              </div>
              {toast.description && (
                <div className="text-[11px] text-[#8A90A2] mt-0.5 leading-snug">
                  {toast.description}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-0.5 text-[#8A90A2] hover:text-[#EDEFF5] rounded-none transition-colors cursor-pointer"
              aria-label="Cerrar notificación"
            >
              <X weight="bold" className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
