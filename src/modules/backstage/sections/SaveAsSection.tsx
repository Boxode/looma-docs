import React, { useState } from 'react';
import {
  Desktop,
  CloudCheck,
  Clock,
  FolderOpen,
  Folder,
  CaretDown,
  Check,
  FloppyDisk,
  Plus,
} from '@/shared/icons';
import { SAVE_FORMATS } from '../constants';

interface SaveAsSectionProps {
  defaultFileName: string;
  onSaveAs: () => Promise<void>;
  onExportPdf: () => Promise<void>;
}

export const SaveAsSection: React.FC<SaveAsSectionProps> = ({
  defaultFileName,
  onSaveAs,
  onExportPdf,
}) => {
  const [saveLocation, setSaveLocation] = useState<'este-pc' | 'looma-space' | 'recientes'>('este-pc');
  const [saveFileName, setSaveFileName] = useState(defaultFileName);
  const [selectedFormat, setSelectedFormat] = useState(SAVE_FORMATS[0]);
  const [showFormatDropdown, setShowFormatDropdown] = useState(false);
  const [customFolders, setCustomFolders] = useState([
    { name: 'Documentos Corporativos', date: 'Hoy' },
    { name: 'Borradores Looma Docs', date: 'Carpeta local' },
  ]);

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Guardar como</h1>

      <div className="grid grid-cols-12 gap-8 items-start">
        <div className="col-span-4 space-y-1.5 border-r border-slate-200 pr-5 text-xs">
          <button
            onClick={() => setSaveLocation('este-pc')}
            className={`w-full flex items-center space-x-3 p-3 rounded-xl text-left transition-all cursor-pointer ${
              saveLocation === 'este-pc'
                ? 'looma-docs-gradient text-white font-semibold shadow-xs'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            <Desktop weight="duotone" className="w-5 h-5 shrink-0" />
            <div>
              <div>Este PC (Almacenamiento Local)</div>
              <div
                className={`text-[10px] ${
                  saveLocation === 'este-pc' ? 'text-sky-100' : 'text-slate-400'
                }`}
              >
                Guardar directamente en carpetas de tu equipo
              </div>
            </div>
          </button>

          <button
            onClick={() => setSaveLocation('looma-space')}
            className={`w-full flex items-center space-x-3 p-3 rounded-xl text-left transition-all cursor-pointer ${
              saveLocation === 'looma-space'
                ? 'looma-docs-gradient text-white font-semibold shadow-xs'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            <CloudCheck weight="duotone" className="w-5 h-5 shrink-0" />
            <div className="truncate">
              <div className="truncate">Espacio Looma Docs</div>
              <div
                className={`text-[10px] truncate ${
                  saveLocation === 'looma-space' ? 'text-sky-100' : 'text-slate-400'
                }`}
              >
                Biblioteca personal sincronizada
              </div>
            </div>
          </button>

          <button
            onClick={() => setSaveLocation('recientes')}
            className={`w-full flex items-center space-x-3 p-3 rounded-xl text-left transition-all cursor-pointer ${
              saveLocation === 'recientes'
                ? 'looma-docs-gradient text-white font-semibold shadow-xs'
                : 'text-slate-700 hover:bg-slate-200/60'
            }`}
          >
            <Clock weight="duotone" className="w-5 h-5 shrink-0" />
            <span>Carpetas recientes</span>
          </button>

          <div className="my-3 border-t border-slate-200" />

          <button
            onClick={onSaveAs}
            className="w-full flex items-center space-x-3 p-3 rounded-xl bg-white border border-slate-300 hover:border-[#2F6BFF] text-slate-800 font-semibold text-left transition-colors shadow-2xs cursor-pointer"
          >
            <FolderOpen weight="duotone" className="w-5 h-5 text-amber-500 shrink-0" />
            <span>Examinar ubicación en disco...</span>
          </button>
        </div>

        <div className="col-span-8 space-y-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center space-x-2 text-xs text-slate-700">
            <Folder weight="duotone" className="w-4 h-4 text-[#2F6BFF]" />
            <span className="font-semibold text-slate-800">
              {saveLocation === 'este-pc'
                ? 'Este PC ▸ Documentos'
                : saveLocation === 'looma-space'
                ? 'Espacio Looma Docs ▸ Mis Documentos'
                : 'Ubicaciones Recientes'}
            </span>
          </div>

          <div className="flex items-start space-x-3">
            <div className="flex-1 space-y-2">
              <input
                type="text"
                value={saveFileName}
                onChange={(e) => setSaveFileName(e.target.value)}
                placeholder="Nombre del documento"
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 font-medium focus:outline-none focus:border-[#2F6BFF]"
              />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowFormatDropdown(!showFormatDropdown)}
                  className="w-full h-9 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-lg text-xs text-slate-800 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="truncate">{selectedFormat.label}</span>
                  <CaretDown className="w-3.5 h-3.5 text-slate-500 shrink-0 ml-1" />
                </button>

                {showFormatDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-300 shadow-2xl rounded-xl py-1 z-50 max-h-64 overflow-y-auto text-xs animate-dropdown">
                    {SAVE_FORMATS.map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => {
                          setSelectedFormat(fmt);
                          setShowFormatDropdown(false);
                        }}
                        className={`w-full text-left px-3 py-2 hover:bg-sky-50 flex items-center justify-between transition-colors cursor-pointer ${
                          selectedFormat.id === fmt.id
                            ? 'bg-sky-50/90 font-semibold text-[#2F6BFF]'
                            : 'text-slate-700'
                        }`}
                      >
                        <span>{fmt.label}</span>
                        {selectedFormat.id === fmt.id && (
                          <Check weight="bold" className="w-3.5 h-3.5 text-[#2F6BFF]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={async () => {
                if (selectedFormat.id === 'pdf') {
                  await onExportPdf();
                } else {
                  await onSaveAs();
                }
              }}
              className="h-20 px-6 looma-docs-gradient hover:brightness-110 text-white rounded-xl flex flex-col items-center justify-center space-y-1 text-xs font-semibold transition-all shadow-sm cursor-pointer"
            >
              <FloppyDisk weight="duotone" className="w-5 h-5" />
              <span>Guardar</span>
            </button>
          </div>

          <div className="pt-3">
            <div className="flex items-center justify-between text-[11px] text-slate-500 pb-2 border-b border-slate-200">
              <span className="font-semibold">Carpetas disponibles</span>
              <button
                onClick={() => {
                  const folderName = `Nueva Carpeta ${customFolders.length + 1}`;
                  setCustomFolders([
                    { name: folderName, date: 'Creada hace un momento' },
                    ...customFolders,
                  ]);
                }}
                className="text-[#2F6BFF] hover:underline font-medium flex items-center space-x-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Nueva carpeta</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100 mt-1">
              {customFolders.map((folder, i) => (
                <div
                  key={i}
                  onClick={onSaveAs}
                  className="flex items-center justify-between py-2.5 px-2 hover:bg-sky-50/40 rounded-lg cursor-pointer group transition-colors"
                >
                  <div className="flex items-center space-x-2.5">
                    <Folder weight="duotone" className="w-4 h-4 text-amber-500" />
                    <span className="text-xs font-medium text-slate-800 group-hover:text-[#2F6BFF]">
                      {folder.name}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">{folder.date}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
