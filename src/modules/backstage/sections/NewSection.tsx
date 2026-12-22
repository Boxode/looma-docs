import React, { useState } from 'react';
import { MagnifyingGlass } from '@/shared/icons';
import { DOCUMENT_TEMPLATES } from '@/modules/templates/components/TemplateCards';

interface NewSectionProps {
  onNewDocument: (templateId: string) => Promise<void>;
}

export const NewSection: React.FC<NewSectionProps> = ({ onNewDocument }) => {
  const [templateSearch, setTemplateSearch] = useState('');

  const filteredTemplates = DOCUMENT_TEMPLATES.filter(
    (t) =>
      `${t.title} ${t.category} ${t.keywords} ${t.description}`
        .toLowerCase()
        .includes(templateSearch.toLowerCase())
  );

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Nuevo documento
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Elige una plantilla prediseñada por Looma Docs Studio para iniciar al instante
          </p>
        </div>

        <div className="relative w-80">
          <MagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={templateSearch}
            onChange={(e) => setTemplateSearch(e.target.value)}
            placeholder="Buscar plantillas (informe, CV, APA, factura, API)..."
            className="w-full h-9 pl-9 pr-4 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-[#2F6BFF] shadow-2xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5 pt-2">
        {filteredTemplates.map((tmpl) => (
          <button
            key={tmpl.id}
            onClick={() => onNewDocument(tmpl.id)}
            className="bg-white border border-slate-200 hover:border-[#2F6BFF] rounded-2xl p-4 flex flex-col items-center group transition-all hover:shadow-md cursor-pointer"
          >
            {tmpl.renderPreview()}
            <span className="text-xs font-semibold text-slate-800 group-hover:text-[#2F6BFF] mt-3 text-center leading-tight">
              {tmpl.title}
            </span>
            <span className="text-[10px] text-slate-400 mt-1">{tmpl.category}</span>
            <span className="text-[10px] text-slate-500 mt-1.5 text-center leading-snug line-clamp-2">{tmpl.description}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
