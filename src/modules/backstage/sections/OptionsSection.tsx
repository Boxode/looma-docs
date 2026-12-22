import React from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { LoomaStar } from '@/shared/brand/LoomaMarks';

interface OptionsSectionProps {
  onClose: () => void;
}

export const OptionsSection: React.FC<OptionsSectionProps> = ({ onClose }) => {
  const {
    showRuler,
    setShowRuler,
    showMarginIndicators,
    setShowMarginIndicators,
    isAutoSaveEnabled,
    setIsAutoSaveEnabled,
    metadata,
  } = useDocumentStore();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Opciones del Estudio</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Preferencias sincronizadas en tiempo real con la mesa de trabajo
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 text-xs shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="font-semibold text-slate-800 text-sm">
              Autoguardado de recuperación cada 10s
            </div>
            <div className="text-slate-500 mt-0.5">
              Protege tu avance localmente ante cierres inesperados
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !isAutoSaveEnabled;
              setIsAutoSaveEnabled(next);
              useToastStore.getState().showToast({
                type: next ? 'success' : 'warning',
                title: next ? 'Autoguardado activado' : 'Autoguardado pausado',
              });
            }}
            className={`px-3.5 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
              isAutoSaveEnabled
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                : 'bg-slate-100 text-slate-600 border border-slate-300'
            }`}
          >
            {isAutoSaveEnabled ? 'Activado' : 'Pausado'}
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="font-semibold text-slate-800 text-sm">
              Mostrar reglas horizontales en el editor
            </div>
            <div className="text-slate-500 mt-0.5">
              Ayuda visual superior para tabulaciones y sangrías
            </div>
          </div>
          <input
            type="checkbox"
            checked={showRuler}
            onChange={(e) => setShowRuler(e.target.checked)}
            className="w-4 h-4 accent-[#2F6BFF] cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="font-semibold text-slate-800 text-sm">
              Marcas de margen en esquinas de hoja
            </div>
            <div className="text-slate-500 mt-0.5">
              Muestra guías sutiles de delimitación de impresión
            </div>
          </div>
          <input
            type="checkbox"
            checked={showMarginIndicators}
            onChange={(e) => setShowMarginIndicators(e.target.checked)}
            className="w-4 h-4 accent-[#2F6BFF] cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="font-semibold text-slate-800 text-sm flex items-center space-x-1.5">
              <span>Idioma predeterminado de corrección</span>
              <LoomaStar size={11} />
            </div>
            <div className="text-slate-500 mt-0.5">
              Diccionario activo: {metadata.currentLanguage}
            </div>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 looma-docs-gradient hover:brightness-110 text-white rounded-xl font-semibold shadow-xs cursor-pointer transition-all"
          >
            Guardar y volver
          </button>
        </div>
      </div>
    </div>
  );
};
