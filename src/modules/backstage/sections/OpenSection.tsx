import React from 'react';
import { Desktop, FolderOpen } from '@/shared/icons';
import { RecentDocumentEntry } from '@/modules/files/services/recentDocsService';
import { LoomaAppOrb } from '@/shared/brand/LoomaMarks';

interface OpenSectionProps {
  recentDocs: RecentDocumentEntry[];
  onOpenDialog: () => Promise<void>;
  onOpenRecent: (filePath: string) => Promise<void>;
}

export const OpenSection: React.FC<OpenSectionProps> = ({
  recentDocs,
  onOpenDialog,
  onOpenRecent,
}) => {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Abrir documento</h1>
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-4 space-y-2.5 border-r border-slate-200 pr-6">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Ubicaciones de almacenamiento
          </div>
          <button
            onClick={onOpenDialog}
            className="w-full flex items-center space-x-3 p-3.5 rounded-xl bg-[#2F6BFF]/8 border border-[#2F6BFF]/60 text-[#2F6BFF] text-left shadow-2xs cursor-pointer hover:bg-[#2F6BFF]/12 transition-colors"
          >
            <Desktop weight="duotone" className="w-6 h-6 shrink-0" />
            <div>
              <div className="text-xs font-bold">Este Equipo</div>
              <div className="text-[10px] text-slate-600">
                Explorador de archivos del sistema operativo
              </div>
            </div>
          </button>
          <button
            onClick={onOpenDialog}
            className="w-full flex items-center space-x-3 p-3.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-left transition-colors cursor-pointer"
          >
            <FolderOpen weight="duotone" className="w-6 h-6 text-amber-500 shrink-0" />
            <div>
              <div className="text-xs font-semibold">Examinar carpetas...</div>
              <div className="text-[10px] text-slate-500">
                Compatible con .docx, .looma y .txt
              </div>
            </div>
          </button>
        </div>

        <div className="col-span-8 space-y-3">
          <div className="text-xs font-semibold text-slate-700 border-b border-slate-200 pb-2">
            Archivos abiertos recientemente
          </div>
          {recentDocs.length === 0 ? (
            <div className="py-12 text-center bg-white rounded-2xl border border-slate-200 p-6">
              <p className="text-xs text-slate-500 mb-3">
                No hay documentos recientes registrados todavía.
              </p>
              <button
                onClick={onOpenDialog}
                className="px-4 py-2 looma-docs-gradient text-white rounded-xl text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
              >
                Seleccionar archivo del disco...
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              {recentDocs.map((doc, idx) => (
                <div
                  key={`${doc.filePath}-${idx}`}
                  onClick={() => onOpenRecent(doc.filePath)}
                  className="flex items-center justify-between py-3 px-4 hover:bg-sky-50/50 cursor-pointer group transition-colors"
                >
                  <div className="flex items-center space-x-3 truncate">
                    <LoomaAppOrb app="docs" size={30} className="shrink-0" />
                    <div className="truncate">
                      <div className="text-xs font-semibold text-slate-800 group-hover:text-[#2F6BFF] truncate">
                        {doc.title}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{doc.filePath}</div>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-500 shrink-0 ml-2">{doc.updatedAt}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
