import React, { useEffect, useState } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '../core/editorInstance';
import { refreshCatalog } from '../core/editorRef';
import { CatalogHeadingItem } from '@/modules/document/types';
import {
  X,
  ArrowsClockwise as RefreshCw,
  BookOpenText as BookOpen,
  MagnifyingGlass as Search,
  CaretUp as ChevronUp,
  CaretDown as ChevronDown,
  ArrowsLeftRight as Replace,
  ChatsTeardrop as MessageSquare,
  CheckCircle as CheckCircle2,
  Trash as Trash2,
  Plus,
} from '@/shared/icons';

export const NavigationOutlinePanel: React.FC = () => {
  const {
    catalog,
    showNavigationPane,
    setShowNavigationPane,
    navTabMode,
    setNavTabMode,
    comments,
    resolveComment,
    appTheme,
  } = useDocumentStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [searchInfo, setSearchInfo] = useState<{ index: number; count: number } | null>(null);
  const [newCommentText, setNewCommentText] = useState('');

  useEffect(() => {
    if (showNavigationPane && navTabMode === 'outline') {
      refreshCatalog();
    }
  }, [showNavigationPane, navTabMode]);

  if (!showNavigationPane) return null;

  const isLightMode = appTheme === 'ivory';
  const dividerClass = isLightMode ? 'border-[#111318]/12' : 'border-[#EDEFF5]/10';
  const accentTextClass = isLightMode ? 'text-[#2F6BFF]' : 'text-[#22D3EE]';
  const inputClass =
    'w-full px-2.5 py-1.5 rounded-[2px] border border-[var(--looma-hairline-strong)] bg-[var(--looma-bg)] text-[var(--looma-text)] placeholder:text-[var(--looma-muted)] font-mono text-[11px] focus:outline-none focus:border-[var(--looma-accent)] transition-colors';

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    const info = executeCommand.search(value);
    setSearchInfo(info);
  };

  const handleNextMatch = () => {
    const info = executeCommand.searchNext();
    setSearchInfo(info);
  };

  const handlePrevMatch = () => {
    const info = executeCommand.searchPrev();
    setSearchInfo(info);
  };

  const handleReplaceAll = () => {
    if (!searchQuery.trim()) return;
    executeCommand.replaceAll(replaceQuery);
    const info = executeCommand.search(searchQuery);
    setSearchInfo(info);
  };

  const handleAddComment = () => {
    if (!newCommentText.trim()) return;
    executeCommand.createComment(newCommentText.trim());
    setNewCommentText('');
  };

  let flatIndex = 0;

  const renderCatalogItems = (items: CatalogHeadingItem[], depth = 0) => {
    return items.map((item) => {
      flatIndex += 1;
      const numTag = String(flatIndex).padStart(2, '0');
      return (
        <div key={item.id}>
          <button
            type="button"
            onClick={() => executeCommand.locationCatalog(item.id)}
            style={{ paddingLeft: `${depth * 14 + 10}px` }}
            className={`w-full text-left py-2 pr-2.5 rounded-none border-l-2 border-transparent hover:border-[var(--looma-accent)] hover:bg-[var(--looma-surface-hover)] flex items-center justify-between gap-2 group transition-colors cursor-pointer`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className={`font-mono text-[9.5px] shrink-0 opacity-55 group-hover:opacity-100 ${accentTextClass}`}>
                {numTag}
              </span>
              <span
                className={`truncate text-[11.5px] ${
                  depth === 0
                    ? 'font-medium text-[var(--looma-text)]'
                    : 'text-[var(--looma-muted-strong)]'
                }`}
              >
                {item.name || 'Título sin texto'}
              </span>
            </div>
            <span className="font-mono text-[9.5px] text-[var(--looma-muted)] group-hover:text-[var(--looma-accent)] shrink-0 tabular-nums">
              P.{String(item.pageNo).padStart(2, '0')}
            </span>
          </button>
          {item.subCatalog &&
            item.subCatalog.length > 0 &&
            renderCatalogItems(item.subCatalog, depth + 1)}
        </div>
      );
    });
  };

  return (
    <aside
      editor-component="menu"
      className="absolute inset-y-0 left-0 lg:static w-72 max-w-[85vw] shrink-0 bg-[var(--looma-rail)] text-[var(--looma-text)] border-r border-[var(--looma-hairline)] flex flex-col h-full select-none z-30 lg:z-10 shadow-[12px_0_40px_rgba(0,0,0,0.45)] lg:shadow-none transition-colors animate-panel-left"
    >
      {/* Cabecera Técnica del Riel */}
      <div className={`h-9 px-3 bg-[var(--looma-chrome)] border-b ${dividerClass} flex items-center justify-between`}>
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 ${isLightMode ? 'bg-[#2F6BFF]' : 'bg-[#22D3EE]'}`}
          />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--looma-muted-strong)]">
            Estructura viva
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => refreshCatalog()}
            title="Actualizar esquema"
            className="h-6 w-6 rounded-[2px] flex items-center justify-center text-[var(--looma-muted)] hover:text-[var(--looma-text)] hover:bg-[var(--looma-surface-hover)] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              executeCommand.search('');
              setShowNavigationPane(false);
            }}
            title="Cerrar panel"
            className="h-6 w-6 rounded-[2px] flex items-center justify-center text-[var(--looma-muted)] hover:text-[var(--looma-text)] hover:bg-[var(--looma-surface-hover)] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sub-pestañas segmentadas con índices 01 / 02 / 03 */}
      <div className={`grid grid-cols-3 border-b ${dividerClass} bg-[var(--looma-bg)] font-mono text-[10px] uppercase tracking-[0.08em]`}>
        {[
          { id: 'outline' as const, label: 'Títulos' },
          { id: 'search' as const, label: 'Buscar' },
          { id: 'comments' as const, label: `Notas (${comments.length})` },
        ].map((tab, i) => {
          const isActive = navTabMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setNavTabMode(tab.id)}
              className={`py-2 px-1 relative transition-colors cursor-pointer ${
                i < 2 ? `border-r ${dividerClass}` : ''
              } ${
                isActive
                  ? 'bg-[var(--looma-accent-soft)] text-[var(--looma-accent)] font-semibold'
                  : 'text-[var(--looma-muted)] hover:text-[var(--looma-text)] hover:bg-[var(--looma-surface-hover)]'
              }`}
            >
              <span className="truncate block">{tab.label}</span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[var(--looma-accent)]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* 01: Esquema de Títulos */}
      {navTabMode === 'outline' && (
        <>
          <div className="flex-1 overflow-y-auto py-1.5">
            {catalog.length === 0 ? (
              <div className="p-5 text-left space-y-2.5 border-b border-[var(--looma-hairline)]">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--looma-muted)]">
                  SIN ENCABEZADOS DETECTADOS
                </p>
                <p className="text-[11.5px] leading-relaxed text-[var(--looma-muted-strong)]">
                  Aplica <strong className="text-[var(--looma-text)]">Título 1</strong>,{' '}
                  <strong className="text-[var(--looma-text)]">Título 2</strong> o{' '}
                  <strong className="text-[var(--looma-text)]">Título 3</strong> desde el módulo
                  Inicio para indexar el documento.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--looma-hairline)]/60">
                {renderCatalogItems(catalog)}
              </div>
            )}
          </div>

          <div className={`p-3 border-t ${dividerClass} bg-[var(--looma-chrome)]`}>
            <button
              type="button"
              onClick={() => executeCommand.insertTableOfContents()}
              className="looma-keycap-primary w-full h-8 text-[10px]"
            >
              <BookOpen weight="bold" className="w-3.5 h-3.5" />
              <span>Insertar índice en hoja</span>
            </button>
          </div>
        </>
      )}

      {/* 02: Buscar y Reemplazar en Vivo */}
      {navTabMode === 'search' && (
        <div className="flex-1 p-3.5 space-y-4 overflow-y-auto text-xs">
          <div className="space-y-2">
            <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--looma-muted)] block">
              01 · Buscar en el documento
            </label>
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[var(--looma-muted)] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Palabra o frase..."
                className={`${inputClass} pl-8`}
                autoFocus
              />
            </div>

            {searchQuery.trim() !== '' && (
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--looma-muted-strong)] tabular-nums">
                  {searchInfo && searchInfo.count > 0
                    ? `${searchInfo.index} / ${searchInfo.count} COINCIDENCIAS`
                    : 'SIN COINCIDENCIAS'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrevMatch}
                    title="Coincidencia anterior"
                    className="h-6 w-6 rounded-[2px] border border-[var(--looma-hairline-strong)] bg-[var(--looma-surface)] hover:border-[var(--looma-accent)] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMatch}
                    title="Siguiente coincidencia"
                    className="h-6 w-6 rounded-[2px] border border-[var(--looma-hairline-strong)] bg-[var(--looma-surface)] hover:border-[var(--looma-accent)] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className={`pt-4 border-t ${dividerClass} space-y-2.5`}>
            <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--looma-muted)] block">
              02 · Reemplazar con
            </label>
            <input
              type="text"
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              placeholder="Nuevo texto..."
              className={inputClass}
            />
            <button
              type="button"
              onClick={handleReplaceAll}
              disabled={!searchQuery.trim()}
              className={`w-full h-8 text-[10px] ${
                searchQuery.trim()
                  ? 'looma-keycap-primary'
                  : 'looma-keycap-secondary opacity-40 cursor-not-allowed'
              }`}
            >
              <Replace weight="bold" className="w-3.5 h-3.5" />
              <span>Reemplazar todo</span>
            </button>
          </div>
        </div>
      )}

      {/* 03: Notas y Comentarios de Revisión */}
      {navTabMode === 'comments' && (
        <div className="flex-1 flex flex-col overflow-hidden text-xs">
          <div className={`p-3 border-b ${dividerClass} bg-[var(--looma-chrome)] space-y-2`}>
            <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--looma-muted)] block">
              Nueva nota sobre selección
            </label>
            <textarea
              rows={2}
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              placeholder="Selecciona texto en la hoja y escribe tu nota..."
              className={`${inputClass} font-sans text-[11.5px] resize-none`}
            />
            <button
              type="button"
              onClick={handleAddComment}
              disabled={!newCommentText.trim()}
              className={`w-full h-7 text-[10px] ${
                newCommentText.trim()
                  ? 'looma-keycap-primary'
                  : 'looma-keycap-secondary opacity-40 cursor-not-allowed'
              }`}
            >
              <Plus weight="bold" className="w-3 h-3" />
              <span>Agregar nota</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {comments.length === 0 ? (
              <div className="p-5 text-center space-y-2 text-[var(--looma-muted)]">
                <MessageSquare className="w-5 h-5 mx-auto opacity-45" />
                <p className="font-mono text-[10px] uppercase tracking-[0.1em]">
                  Sin notas registradas
                </p>
              </div>
            ) : (
              comments.map((c) => (
                <div
                  key={c.id}
                  onClick={() => executeCommand.focusComment(c.groupId)}
                  className={`p-2.5 rounded-none border border-[var(--looma-hairline)] border-l-2 cursor-pointer transition-colors space-y-1.5 ${
                    c.resolved
                      ? 'bg-[var(--looma-bg)] border-l-[var(--looma-muted)] opacity-60'
                      : 'bg-[var(--looma-surface)] border-l-[var(--looma-accent)] hover:border-[var(--looma-hairline-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-semibold text-[var(--looma-text)] truncate">
                      {c.author}
                    </span>
                    <span className="font-mono text-[9.5px] text-[var(--looma-muted)] shrink-0">
                      {c.createdAt}
                    </span>
                  </div>
                  <div className="text-[10.5px] italic text-[var(--looma-muted)] border-l border-[var(--looma-hairline-strong)] pl-2 truncate">
                    “{c.quote}”
                  </div>
                  <p className="text-[11.5px] text-[var(--looma-text)] leading-snug">{c.text}</p>
                  <div className={`flex items-center justify-end gap-3 pt-1.5 border-t ${dividerClass} font-mono text-[9.5px] uppercase tracking-[0.08em]`}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        resolveComment(c.id);
                      }}
                      className="text-[#10B981] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{c.resolved ? 'Reabrir' : 'Resolver'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        executeCommand.deleteCommentGroup(c.id, c.groupId);
                      }}
                      className="text-[#F43F5E] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
