import React, { useState, useRef, useEffect } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { refreshCatalog } from '@/modules/editor/core/editorRef';
import { InstrumentGroup } from '../components/ResponsiveInstrumentDeck';
import {
  BookOpenText as BookOpen,
  ArrowsClockwise as RefreshCw,
  BookmarkSimple as BookmarkPlus,
  TreeStructure as ListTree,
  Quotes as Quote,
  Bookmarks as BookmarkCheck,
  CaretDown as ChevronDown,
  Books as FileSpreadsheet,
} from '@/shared/icons';

export const TabReferencias: React.FC = () => {
  const { showNavigationPane, setShowNavigationPane } = useDocumentStore();
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  // Estados para formularios inline (reemplazando window.prompt)
  const [footnoteText, setFootnoteText] = useState('');
  const [noteKind, setNoteKind] = useState<'foot' | 'end'>('foot');
  const [citationAuthor, setCitationAuthor] = useState('García Márquez, G.');
  const [citationYear, setCitationYear] = useState('2024');
  const [citationTitle, setCitationTitle] = useState('Cien años de soledad');
  const [citationPage, setCitationPage] = useState('45');
  const [savedCitations, setSavedCitations] = useState<
    Array<{ author: string; year: string; title: string }>
  >([
    {
      author: 'García Márquez, G.',
      year: '2024',
      title: 'Cien años de soledad. Editorial Sudamericana.',
    },
    {
      author: 'Real Academia Española.',
      year: '2023',
      title: 'Diccionario de la lengua española (23.ª ed.).',
    },
  ]);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-looma-group-flyout]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const toggleMenu = (name: string) => {
    setOpenMenu((prev) => (prev === name ? null : name));
  };

  const handleInsertBibliography = () => {
    const bibLines = savedCitations
      .map((c) => `• ${c.author} (${c.year}). ${c.title}`)
      .join('\n');
    executeCommand.insertSymbol(
      `\nREFERENCIAS BIBLIOGRÁFICAS (APA 7.ª Ed.)\n────────────────────────────────────────\n${bibLines}\n`
    );
    setOpenMenu(null);
  };

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs text-neutral-800"
    >
      {/* 1. Tabla de Contenido (Índice) */}
      <InstrumentGroup id="ref-toc" label="Contenido" icon={BookOpen} expandedWidth={215} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 pr-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => executeCommand.insertTableOfContents()}
            title="Generar e insertar Tabla de Contenido automática basada en Títulos 1, 2 y 3"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <BookOpen className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Tabla contenido</span>
          </button>
          <button
            onClick={() => {
              refreshCatalog();
              setShowNavigationPane(true);
            }}
            title="Actualizar esquema e índice de títulos"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <RefreshCw className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Actualizar</span>
          </button>
          <button
            onClick={() => setShowNavigationPane(!showNavigationPane)}
            title="Mostrar u ocultar el Panel de Esquema interactivo"
            className={`flex flex-col items-center justify-center p-1 rounded h-16 w-16 transition-colors ${
              showNavigationPane
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] font-semibold border border-[#2F6BFF]/40'
                : 'hover:bg-neutral-200/70 text-neutral-800'
            }`}
          >
            <ListTree className="w-5 h-5 mb-0.5 looma-icon" />
            <span className="text-[10px] leading-tight text-center">Esquema</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Tabla de contenido</span>
      </div>
      </InstrumentGroup>

      {/* 2. Notas al pie y Notas al final */}
      <InstrumentGroup id="ref-notas" label="Notas" icon={BookmarkPlus} expandedWidth={155} priority={3}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative">
        <div className="flex items-center space-x-1 relative">
          <button
            onClick={() => {
              setNoteKind('foot');
              toggleMenu('footnote');
            }}
            title="Insertar nota al pie de página numerada"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <BookmarkPlus className="w-5 h-5 looma-icon mb-0.5" />
            <div className="flex items-center text-[10px]">
              <span>Nota al pie</span>
              <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
            </div>
          </button>

          <button
            onClick={() => {
              setNoteKind('end');
              toggleMenu('footnote');
            }}
            title="Insertar nota al final del documento"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <BookmarkCheck className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Nota al final</span>
          </button>

          {openMenu === 'footnote' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-64 text-xs space-y-2 animate-dropdown">
              <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                {noteKind === 'end' ? 'Insertar Nota al final' : 'Insertar Nota al pie'}
              </div>
              <textarea
                rows={3}
                value={footnoteText}
                onChange={(e) => setFootnoteText(e.target.value)}
                placeholder="Escribe la aclaración o referencia de la nota..."
                className="w-full p-2 border border-neutral-300 rounded text-xs focus:outline-none focus:border-office-blue"
              />
              <div className="flex justify-end space-x-1 pt-1">
                <button
                  onClick={() => setOpenMenu(null)}
                  className="px-2 py-1 hover:bg-neutral-100 rounded text-neutral-600"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    if (footnoteText.trim()) {
                      executeCommand.insertFootnote(footnoteText.trim(), noteKind);
                      setFootnoteText('');
                      setOpenMenu(null);
                    }
                  }}
                  className="px-3 py-1 looma-docs-gradient text-white rounded hover:brightness-110 font-medium"
                >
                  Insertar nota
                </button>
              </div>
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Notas al pie</span>
      </div>
      </InstrumentGroup>

      {/* 3. Citas y Bibliografía APA */}
      <InstrumentGroup id="ref-citas" label="Citas APA" icon={Quote} expandedWidth={185} priority={2}>
      <div className="flex flex-col justify-between items-center px-2 relative">
        <div className="flex items-center space-x-1 relative">
          <button
            onClick={() => toggleMenu('citation')}
            title="Insertar cita bibliográfica en formato APA"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <Quote className="w-5 h-5 looma-icon mb-0.5" />
            <div className="flex items-center text-[10px]">
              <span>Insertar cita</span>
              <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
            </div>
          </button>

          <button
            onClick={handleInsertBibliography}
            title="Insertar bloque de Bibliografía APA completa"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <FileSpreadsheet className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Bibliografía</span>
          </button>

          {openMenu === 'citation' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-72 text-xs space-y-2 animate-dropdown">
              <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                Agregar fuente y cita APA
              </div>
              <div>
                <label className="block text-[10px] text-neutral-600 mb-0.5">Autor o Institución:</label>
                <input
                  type="text"
                  value={citationAuthor}
                  onChange={(e) => setCitationAuthor(e.target.value)}
                  className="w-full h-6 px-2 border border-neutral-300 rounded text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-neutral-600 mb-0.5">Título de la obra:</label>
                <input
                  type="text"
                  value={citationTitle}
                  onChange={(e) => setCitationTitle(e.target.value)}
                  className="w-full h-6 px-2 border border-neutral-300 rounded text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-neutral-600 mb-0.5">Año:</label>
                  <input
                    type="text"
                    value={citationYear}
                    onChange={(e) => setCitationYear(e.target.value)}
                    className="w-full h-6 px-2 border border-neutral-300 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-600 mb-0.5">Página (opc.):</label>
                  <input
                    type="text"
                    value={citationPage}
                    onChange={(e) => setCitationPage(e.target.value)}
                    className="w-full h-6 px-2 border border-neutral-300 rounded text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end space-x-1 pt-1">
                <button
                  onClick={() => setOpenMenu(null)}
                  className="px-2 py-1 hover:bg-neutral-100 rounded text-neutral-600"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    if (citationAuthor.trim() && citationYear.trim()) {
                      executeCommand.insertCitation(
                        citationAuthor.trim(),
                        citationYear.trim(),
                        citationPage.trim()
                      );
                      setSavedCitations((prev) => [
                        ...prev,
                        {
                          author: citationAuthor.trim(),
                          year: citationYear.trim(),
                          title: citationTitle.trim() || 'Fuente documental.',
                        },
                      ]);
                      setOpenMenu(null);
                    }
                  }}
                  className="px-3 py-1 looma-docs-gradient text-white rounded hover:brightness-110 font-medium"
                >
                  Citar en texto
                </button>
              </div>
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Citas y bibliografía</span>
      </div>
      </InstrumentGroup>
    </div>
  );
};
