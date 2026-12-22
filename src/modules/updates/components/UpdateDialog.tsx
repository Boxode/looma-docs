import React from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useUpdateStore } from '../store/useUpdateStore';
import { ModalShell } from '@/shared/ui/ModalShell';
import { ArrowSquareOut } from '@/shared/icons';

/** Aviso de nueva versión: lleva a la web de Looma One para descargarla, o abre Looma One si está instalado. */
export const UpdateDialog: React.FC = () => {
  const { dialogOpen, latest, currentVersion, looma1Installed, download, openLoomaOne, later, skipThisVersion } = useUpdateStore();
  const en = useDocumentStore((s) => s.uiLanguage) === 'en';
  if (!dialogOpen || !latest) return null;
  const t = (es: string, enText: string) => (en ? enText : es);
  const date = latest.publishedAt ? new Date(latest.publishedAt).toLocaleDateString(en ? 'en-US' : 'es-MX', { year: 'numeric', month: 'long', day: 'numeric' }) : null;

  return (
    <ModalShell
      title={t('Nueva versión disponible', 'New version available')}
      subtitle={`Looma Docs ${latest.version}`}
      widthClass="max-w-md"
      onClose={later}
      footer={
        <>
          <button type="button" onClick={skipThisVersion} className="text-[11px] text-slate-500 hover:text-slate-800 hover:underline cursor-pointer">
            {t('Omitir esta versión', 'Skip this version')}
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={later} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:border-[#2F6BFF] cursor-pointer">
              {t('Más tarde', 'Later')}
            </button>
            <button type="button" onClick={() => void download()} className="px-4 py-1.5 looma-docs-gradient text-white rounded-lg hover:brightness-110 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
              {t('Descargar', 'Download')} <ArrowSquareOut weight="bold" className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      }
    >
      <div className="p-5 space-y-4 text-xs text-slate-700">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] text-slate-500">{t('Tu versión', 'Your version')}</div>
            <div className="font-mono text-lg font-bold text-slate-900">{currentVersion}</div>
          </div>
          <div className="rounded-xl border border-[#2F6BFF]/40 bg-sky-50/60 p-3">
            <div className="text-[11px] text-slate-500">{t('Nueva versión', 'New version')}</div>
            <div className="font-mono text-lg font-bold text-[#2F6BFF]">{latest.version}</div>
          </div>
        </div>
        {date && <div className="text-[11px] text-slate-500">{t('Publicada el', 'Released on')} {date}</div>}
        <p className="leading-relaxed">
          {t(
            'Pulsa «Descargar» para abrir la página de Looma Docs en getlooma.one y bajar el instalador de la nueva versión. Tus documentos y ajustes no se tocan.',
            'Press “Download” to open the Looma Docs page at getlooma.one and get the new installer. Your documents and settings are not touched.'
          )}
        </p>
        {looma1Installed && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-3">
            <div className="leading-snug">
              <div className="font-semibold text-slate-800">{t('Tienes Looma One instalado', 'You have Looma One installed')}</div>
              <div className="text-[11px] text-slate-500">{t('Puedes actualizar Looma Docs desde ahí.', 'You can update Looma Docs from there.')}</div>
            </div>
            <button type="button" onClick={() => void openLoomaOne()} className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:border-[#2F6BFF] cursor-pointer">
              {t('Ir a Looma One', 'Go to Looma One')}
            </button>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
