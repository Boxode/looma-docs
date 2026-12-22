import React, { useState } from 'react';
import {
  FolderOpen,
  CaretDown,
  CaretRight,
  ArrowRight,
  MagnifyingGlass,
  Trash,
  Star,
} from '@/shared/icons';
import { RecentDocumentEntry } from '@/modules/files/services/recentDocsService';
import { LoomaAppOrb, LoomaStar } from '@/shared/brand/LoomaMarks';
import { DOCUMENT_TEMPLATES } from '@/modules/templates/components/TemplateCards';
import { BackstageSection, RecentFilterTab } from '../types';

interface HomeSectionProps {
  greeting: string;
  recentDocs: RecentDocumentEntry[];
  favorites: string[];
  onNewDocument: (templateId?: string) => Promise<void>;
  onOpenDialog: () => Promise<void>;
  onOpenRecent: (filePath: string) => Promise<void>;
  onToggleFavorite: (filePath: string, e: React.MouseEvent) => void;
  onRemoveRecent: (filePath: string, e: React.MouseEvent) => void;
  onClearRecent: () => void;
  onNavigateSection: (section: BackstageSection) => void;
}

export const HomeSection: React.FC<HomeSectionProps> = ({
  greeting,
  recentDocs,
  favorites,
  onNewDocument,
  onOpenDialog,
  onOpenRecent,
  onToggleFavorite,
  onRemoveRecent,
  onClearRecent,
  onNavigateSection,
}) => {
  const [recentTab, setRecentTab] = useState<RecentFilterTab>('recientes');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewCollapsed, setIsNewCollapsed] = useState(false);

  const filteredDocs = recentDocs.filter((d) => {
    const matchesSearch =
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.filePath.toLowerCase().includes(searchQuery.toLowerCase());
    if (recentTab === 'favoritos') {
      return matchesSearch && favorites.includes(d.filePath);
    }
    return matchesSearch;
  });

  return (
    <div className="w-full max-w-6xl mx-auto space-y-7">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-[#2F6BFF]/10 border border-[#2F6BFF]/20 text-[10px] font-semibold text-[#2F6BFF] mb-1.5">
            <LoomaStar size={10} />
            <span>Looma Docs · Espacio de trabajo</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{greeting}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Inicia un documento con las plantillas de estudio o retoma tus archivos recientes
          </p>
        </div>

        <button
          onClick={onOpenDialog}
          className="px-4 py-2 rounded-xl looma-docs-gradient hover:brightness-110 text-white text-xs font-semibold flex items-center space-x-2 shadow-[0_8px_20px_-6px_rgba(47,107,255,0.45)] transition-all cursor-pointer"
        >
          <FolderOpen weight="duotone" className="w-4 h-4" />
          <span>Abrir desde el equipo...</span>
        </button>
      </div>

      {/* Bloque "Crear documento nuevo" */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setIsNewCollapsed(!isNewCollapsed)}
            className="flex items-center space-x-2 text-sm font-semibold text-slate-800 hover:text-[#2F6BFF] transition-colors cursor-pointer"
          >
            {isNewCollapsed ? (
              <CaretRight weight="bold" className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <CaretDown weight="bold" className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>Crear documento nuevo</span>
          </button>

          <button
            onClick={() => onNavigateSection('nuevo')}
            className="text-xs text-[#2F6BFF] hover:underline flex items-center space-x-1 font-medium cursor-pointer"
          >
            <span>Explorar todas las plantillas</span>
            <ArrowRight weight="bold" className="w-3.5 h-3.5" />
          </button>
        </div>

        {!isNewCollapsed && (
          <div className="flex items-start gap-6 overflow-x-auto pb-2 pt-1">
            {DOCUMENT_TEMPLATES.map((tmpl) => (
              <button
                key={tmpl.id}
                onClick={() => onNewDocument(tmpl.id)}
                className="flex flex-col items-center group shrink-0 focus:outline-none cursor-pointer"
              >
                {tmpl.renderPreview()}
                <span className="text-xs font-medium text-slate-700 group-hover:text-[#2F6BFF] mt-2.5 max-w-[130px] truncate transition-colors">
                  {tmpl.title}
                </span>
                <span className="text-[10px] text-slate-400">{tmpl.category}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Documentos recientes */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setRecentTab('recientes')}
              className={`px-4 py-1.5 rounded-full text-xs transition-all border cursor-pointer ${
                recentTab === 'recientes'
                  ? 'looma-docs-gradient text-white border-[#2F6BFF] font-semibold shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              Recientes ({recentDocs.length})
            </button>
            <button
              onClick={() => setRecentTab('favoritos')}
              className={`px-4 py-1.5 rounded-full text-xs transition-all border cursor-pointer ${
                recentTab === 'favoritos'
                  ? 'looma-docs-gradient text-white border-[#2F6BFF] font-semibold shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              Anclados y Favoritos
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <div className="relative w-72">
              <MagnifyingGlass className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar documentos recientes..."
                className="w-full h-8 pl-9 pr-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>
            {recentDocs.length > 0 && (
              <button
                onClick={onClearRecent}
                title="Limpiar historial de recientes"
                className="px-2.5 h-8 rounded-lg border border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-300 hover:text-rose-600 text-slate-600 text-xs flex items-center space-x-1 transition-colors cursor-pointer"
              >
                <Trash className="w-3.5 h-3.5" />
                <span>Limpiar lista</span>
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="grid grid-cols-12 items-center text-[11px] font-semibold text-slate-500 py-2.5 px-4 bg-slate-50 border-b border-slate-200">
            <div className="col-span-8">Documento y ubicación local</div>
            <div className="col-span-3">Última apertura / guardado</div>
            <div className="col-span-1 text-right">Acciones</div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="py-12 px-6 text-center flex flex-col items-center justify-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#2F6BFF]/10 border border-[#2F6BFF]/20 flex items-center justify-center text-[#2F6BFF]">
                <FolderOpen weight="duotone" className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md">
                <div className="text-sm font-semibold text-slate-800">
                  {recentTab === 'favoritos'
                    ? 'No tienes documentos marcados como favoritos'
                    : 'Aún no has abierto ningún documento reciente'}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {recentTab === 'favoritos'
                    ? 'Marca cualquier documento reciente con la estrella para acceder a él rápidamente desde esta pestaña.'
                    : 'Aquí aparecerán únicamente los archivos reales (.docx, .looma, .txt) que abras o guardes en tu equipo.'}
                </p>
              </div>
              {recentTab === 'recientes' && (
                <button
                  onClick={onOpenDialog}
                  className="mt-1 px-4 py-2 rounded-lg bg-[#05060A] hover:bg-[#2F6BFF] text-white text-xs font-medium flex items-center space-x-2 transition-colors cursor-pointer"
                >
                  <FolderOpen weight="duotone" className="w-4 h-4" />
                  <span>Examinar y abrir un documento</span>
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredDocs.map((doc, idx) => {
                const isFav = favorites.includes(doc.filePath);
                return (
                  <div
                    key={`${doc.filePath}-${idx}`}
                    onClick={() => onOpenRecent(doc.filePath)}
                    className="grid grid-cols-12 items-center py-3 px-4 hover:bg-sky-50/50 transition-colors cursor-pointer group"
                  >
                    <div className="col-span-8 flex items-center space-x-3.5 pr-4 min-w-0">
                      <LoomaAppOrb app="docs" size={32} className="shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold text-slate-800 group-hover:text-[#2F6BFF] truncate transition-colors">
                          {doc.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {doc.filePath}
                        </div>
                      </div>
                    </div>

                    <div className="col-span-3 text-xs text-slate-600">
                      <div>{doc.updatedAt}</div>
                      <div className="text-[10px] text-slate-400">
                        {doc.wordCount} palabras · {doc.pageCount} pág.
                      </div>
                    </div>

                    <div className="col-span-1 flex items-center justify-end space-x-1">
                      <button
                        onClick={(e) => onToggleFavorite(doc.filePath, e)}
                        title={isFav ? 'Quitar de favoritos' : 'Anclar a favoritos'}
                        className="p-1.5 hover:bg-slate-200/70 rounded text-slate-400 hover:text-amber-500 cursor-pointer"
                      >
                        <Star
                          weight={isFav ? 'fill' : 'regular'}
                          className={`w-4 h-4 ${isFav ? 'text-amber-500' : ''}`}
                        />
                      </button>
                      <button
                        onClick={(e) => onRemoveRecent(doc.filePath, e)}
                        title="Quitar de la lista de recientes"
                        className="p-1.5 hover:bg-rose-100 rounded text-slate-400 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
