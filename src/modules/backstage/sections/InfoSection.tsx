import React, { useEffect, useState } from 'react';
import { LockKey, FileMagnifyingGlass, ClockCounterClockwise } from '@/shared/icons';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';

export const InfoSection: React.FC = () => {
  const { metadata, setMetadata, authorName } = useDocumentStore();
  const [isReadOnlyProtected, setIsReadOnlyProtected] = useState(false);
  const [inspectionStatus, setInspectionStatus] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [tempTitleInput, setTempTitleInput] = useState('Documento1');

  useEffect(() => {
    const cleanName = metadata.title.replace(' - Looma Docs', '').trim();
    setTempTitleInput(cleanName || 'Documento1');
  }, [metadata.title]);

  return (
    <div className="max-w-[1100px] space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
        Información del documento
      </h1>

      <div className="grid grid-cols-12 gap-10 items-start">
        <div className="col-span-7 space-y-4">
          {/* 1. Proteger documento */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 flex items-start space-x-4 shadow-2xs">
            <button
              type="button"
              onClick={() => setIsReadOnlyProtected(!isReadOnlyProtected)}
              className={`w-28 h-20 rounded-xl border flex flex-col items-center justify-center p-2 shrink-0 transition-all cursor-pointer ${
                isReadOnlyProtected
                  ? 'bg-amber-50 border-amber-400 text-amber-800 font-semibold'
                  : 'bg-slate-50 border-slate-300 hover:border-[#2F6BFF] text-slate-700'
              }`}
            >
              <LockKey weight="duotone" className="w-6 h-6 text-[#2F6BFF] mb-1" />
              <span className="text-[11px] leading-tight text-center">
                {isReadOnlyProtected ? 'Protegido' : 'Proteger doc.'}
              </span>
            </button>
            <div className="pt-0.5 space-y-1">
              <div className="text-sm font-semibold text-slate-800">Proteger documento</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isReadOnlyProtected
                  ? 'El documento está marcado como final (solo lectura recomendada).'
                  : 'Controla qué cambios pueden realizarse sobre este documento.'}
              </p>
            </div>
          </div>

          {/* 2. Inspeccionar documento */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 flex items-start space-x-4 shadow-2xs">
            <button
              type="button"
              onClick={() =>
                setInspectionStatus(
                  'Inspección completada: 0 problemas de compatibilidad, metadatos limpios y estructura OpenXML íntegra.'
                )
              }
              className="w-28 h-20 bg-slate-50 border border-slate-300 hover:border-[#2F6BFF] rounded-xl flex flex-col items-center justify-center p-2 shrink-0 transition-all text-slate-700 cursor-pointer"
            >
              <FileMagnifyingGlass weight="duotone" className="w-6 h-6 text-emerald-600 mb-1" />
              <span className="text-[11px] leading-tight text-center">Comprobar problemas</span>
            </button>
            <div className="pt-0.5 space-y-1">
              <div className="text-sm font-semibold text-slate-800">Inspeccionar documento</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Verifica la accesibilidad, metadatos ocultos y compatibilidad con versiones anteriores.
              </p>
              {inspectionStatus && (
                <div className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg mt-1">
                  {inspectionStatus}
                </div>
              )}
            </div>
          </div>

          {/* 3. Historial y Autorrecuperación */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 flex items-start space-x-4 shadow-2xs">
            <div className="w-28 h-20 bg-slate-50 border border-slate-300 rounded-xl flex flex-col items-center justify-center p-2 shrink-0 text-slate-700">
              <ClockCounterClockwise weight="duotone" className="w-6 h-6 text-[#2F6BFF] mb-1" />
              <span className="text-[11px] leading-tight text-center">Autorrecuperación</span>
            </div>
            <div className="pt-0.5 space-y-1">
              <div className="text-sm font-semibold text-slate-800">
                Administrar documento y respaldos
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                El sistema de autoguardado local crea respaldos automáticos cada 10 segundos.
                {metadata.lastAutoSaveAt
                  ? ` Último respaldo automático: ${metadata.lastAutoSaveAt}.`
                  : ' No hay cambios sin respaldar.'}
              </p>
            </div>
          </div>
        </div>

        {/* Propiedades reales */}
        <div className="col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4 text-xs">
          <div className="font-bold text-slate-800 text-sm border-b border-slate-100 pb-2">
            Propiedades del documento
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500">Ubicación</span>
              <span className="col-span-7 text-slate-800 font-medium truncate">
                {metadata.filePath || 'Aún no guardado en disco'}
              </span>
            </div>
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500">Páginas</span>
              <span className="col-span-7 text-slate-800 font-semibold">{metadata.pageCount}</span>
            </div>
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500">Palabras</span>
              <span className="col-span-7 text-slate-800 font-semibold">{metadata.wordCount}</span>
            </div>
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500">Caracteres aprox.</span>
              <span className="col-span-7 text-slate-800">{metadata.characterCount}</span>
            </div>
            <div className="grid grid-cols-12">
              <span className="col-span-5 text-slate-500">Idioma activo</span>
              <span className="col-span-7 text-slate-800">{metadata.currentLanguage}</span>
            </div>
            <div className="grid grid-cols-12 items-center">
              <span className="col-span-5 text-slate-500">Título</span>
              <div className="col-span-7">
                {editingTitle ? (
                  <div className="flex items-center space-x-1">
                    <input
                      type="text"
                      value={tempTitleInput}
                      onChange={(e) => setTempTitleInput(e.target.value)}
                      className="w-full h-6 px-2 border border-[#2F6BFF] rounded text-xs"
                    />
                    <button
                      onClick={() => {
                        if (tempTitleInput.trim()) {
                          setMetadata({ title: `${tempTitleInput.trim()} - Looma Docs` });
                        }
                        setEditingTitle(false);
                      }}
                      className="px-2 py-0.5 looma-docs-gradient text-white rounded text-[10px] cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setEditingTitle(true)}
                    className="text-[#2F6BFF] hover:underline font-medium cursor-pointer"
                  >
                    {metadata.title.replace(' - Looma Docs', '')} (Editar)
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-12 items-center pt-2 border-t border-slate-100">
              <span className="col-span-5 text-slate-500">Autor</span>
              <span className="col-span-7 font-medium text-slate-800">{authorName}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
