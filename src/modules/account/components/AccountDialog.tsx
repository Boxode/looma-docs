import React from 'react';
import { useAccountStore } from '../store/useAccountStore';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { ModalShell } from '@/shared/ui/ModalShell';
import { LoomaAccountCard } from './LoomaAccountCard';

export const AccountDialog: React.FC = () => {
  const open = useAccountStore((s) => s.dialogOpen);
  const setOpen = useAccountStore((s) => s.setDialogOpen);
  const en = useDocumentStore((s) => s.uiLanguage) === 'en';
  if (!open) return null;
  const close = () => setOpen(false);
  return (
    <ModalShell
      title={en ? 'Looma account' : 'Cuenta de Looma'}
      subtitle={en ? 'Link Looma Docs to your getlooma.one account' : 'Vincula Looma Docs con tu cuenta de getlooma.one'}
      widthClass="max-w-md"
      onClose={close}
      footer={
        <button type="button" onClick={close} className="px-4 py-1.5 looma-docs-gradient text-white rounded-lg hover:brightness-110 text-xs font-semibold cursor-pointer">
          {en ? 'Close' : 'Cerrar'}
        </button>
      }
    >
      <div className="p-5">
        <LoomaAccountCard onSignedIn={close} />
      </div>
    </ModalShell>
  );
};
