import React from 'react';
import { FileDoc, FilePdf } from '@/shared/icons';

interface ShareExportSectionProps {
  mode: 'compartir' | 'exportar';
  onSaveAsDocx: () => Promise<void>;
  onExportPdf: () => Promise<void>;
}

export const ShareExportSection: React.FC<ShareExportSectionProps> = ({
  mode,
  onSaveAsDocx,
  onExportPdf,
}) => {
  return (
    <div className="max-w-[880px] space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {mode === 'compartir' ? 'Compartir documento' : 'Exportar documento'}
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Empaqueta tu documento con alta fidelidad OpenXML o renderizado PDF vectorial
        </p>
      </div>
      <div className="grid grid-cols-2 gap-5">
        <button
          onClick={onSaveAsDocx}
          className="p-5 bg-white border border-slate-200 hover:border-[#2F6BFF] rounded-2xl flex items-center space-x-4 text-left shadow-2xs transition-all group cursor-pointer"
        >
          <FileDoc weight="duotone" className="w-10 h-10 text-[#2F6BFF] shrink-0" />
          <div>
            <div className="text-sm font-semibold text-slate-800 group-hover:text-[#2F6BFF]">
              Guardar copia como .DOCX estándar
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Conserva estilos, tablas, imágenes y configuración de página.
            </div>
          </div>
        </button>
        <button
          onClick={onExportPdf}
          className="p-5 bg-white border border-slate-200 hover:border-rose-500 rounded-2xl flex items-center space-x-4 text-left shadow-2xs transition-all group cursor-pointer"
        >
          <FilePdf weight="duotone" className="w-10 h-10 text-rose-600 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-slate-800 group-hover:text-rose-600">
              Exportar como documento PDF
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Genera un archivo listo para distribución e impresión vectorial.
            </div>
          </div>
        </button>
      </div>
    </div>
  );
};
