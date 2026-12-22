import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { FloppyDisk } from '@/shared/icons';
import { ModalShell } from '@/shared/ui/ModalShell';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { fileManager } from '@/modules/files/services/fileManager';
import { autoSaveService } from '@/modules/files/services/autoSaveService';

const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/**
 * Guardia de cierre (como Word): al intentar cerrar la ventana con la X, Alt+F4 o la barra de tareas,
 * si hay cambios sin guardar pregunta si se guardan. Antes de preguntar deja una copia de recuperación
 * para que ni siquiera un fallo posterior pierda el trabajo.
 */
export const CloseGuard: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const title = useDocumentStore((s) => s.metadata.title);

  const forceClose = useCallback(async () => {
    try {
      if (isTauri()) await invoke('force_close_window');
      else window.close();
    } catch (e) {
      console.warn('No se pudo cerrar la ventana:', e);
    }
  }, []);

  const handleRequest = useCallback(async () => {
    if (isTauri()) {
      try {
        await invoke('ack_close_request');
      } catch {
        // Sin confirmación el núcleo cierra por su cuenta a los 2 s.
      }
    }
    if (!useDocumentStore.getState().metadata.isModified) {
      await forceClose();
      return;
    }
    // Copia de seguridad inmediata antes de preguntar.
    autoSaveService.saveSnapshot(true);
    setOpen(true);
  }, [forceClose]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    if (isTauri()) {
      listen('looma://close-requested', () => void handleRequest()).then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      });
    }
    const manual = () => void handleRequest();
    window.addEventListener('looma:close-requested', manual);
    return () => {
      cancelled = true;
      unlisten?.();
      window.removeEventListener('looma:close-requested', manual);
    };
  }, [handleRequest]);

  if (!open) return null;

  const save = async () => {
    setBusy(true);
    let ok = false;
    try {
      ok = await fileManager.saveDocument();
    } catch {
      ok = false;
    }
    setBusy(false);
    if (ok) {
      autoSaveService.clearRecovery();
      setOpen(false);
      await forceClose();
    }
    // Si se canceló el cuadro «Guardar como» o falló, se queda abierto para decidir de nuevo.
  };

  const discard = async () => {
    autoSaveService.clearRecovery();
    setOpen(false);
    await forceClose();
  };

  return (
    <ModalShell
      title="Looma Docs"
      subtitle="Cambios sin guardar"
      icon={<FloppyDisk weight="bold" />}
      widthClass="max-w-md"
      onClose={() => setOpen(false)}
      footer={
        <>
          <button
            type="button"
            onClick={discard}
            disabled={busy}
            className="h-8 px-3 text-[11px] font-mono uppercase tracking-[0.08em] text-[var(--looma-muted-strong)] hover:text-[#FB7185] border border-[var(--looma-hairline-strong)] hover:border-[#FB7185]/50 transition-colors disabled:opacity-50"
          >
            No guardar
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={busy}
              className="looma-keycap-secondary h-8 px-3 text-[11px]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={save}
              disabled={busy}
              autoFocus
              className="looma-keycap-primary h-8 px-4 text-[11px]"
            >
              {busy ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </>
      }
    >
      <div className="px-5 py-5 text-[13px] leading-relaxed text-[var(--looma-muted-strong)]">
        ¿Quieres guardar los cambios realizados en{' '}
        <strong className="text-[var(--looma-text)] font-semibold">{(title || 'Documento').replace(/ - Looma Docs$/, '')}</strong>?
        <p className="mt-2 text-[11.5px] text-[var(--looma-muted)]">
          Antes de preguntar se hizo una copia de recuperación; «No guardar» la descarta.
        </p>
      </div>
    </ModalShell>
  );
};
