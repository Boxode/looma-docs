import React from 'react';
import { RecoverySnapshot } from '../services/autoSaveService';
import { ClockCounterClockwise } from '@/shared/icons';

interface RecoveryBannerProps {
  pendingRecovery: RecoverySnapshot | null;
  onRestore: () => void;
  onDiscard: () => void;
}

export const RecoveryBanner: React.FC<RecoveryBannerProps> = ({
  pendingRecovery,
  onRestore,
  onDiscard,
}) => {
  if (!pendingRecovery) return null;

  return (
    <div className="bg-[var(--looma-chrome)] border-b border-[#F97316]/35 border-l-2 border-l-[#F97316] px-3.5 py-1.5 flex items-center justify-between gap-4 text-xs text-[var(--looma-text)] select-none z-20">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-[2px] border border-[#F97316]/40 bg-[#F97316]/12 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#FB923C] shrink-0">
          <ClockCounterClockwise weight="bold" className="w-3 h-3" />
          <span>RECUPERACIÓN</span>
        </span>
        <span className="truncate text-[11.5px] text-[var(--looma-muted-strong)]">
          Borrador autoguardado a las{' '}
          <strong className="font-mono text-[var(--looma-text)]">
            {pendingRecovery.savedAt}
          </strong>{' '}
          <span className="font-mono text-[10.5px] text-[var(--looma-muted)]">
            ({pendingRecovery.metadata.title})
          </span>
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onRestore}
          className="looma-keycap-primary h-6 px-3 text-[10px]"
        >
          Restaurar
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="looma-keycap-secondary h-6 px-2.5 text-[10px]"
        >
          Descartar
        </button>
      </div>
    </div>
  );
};
