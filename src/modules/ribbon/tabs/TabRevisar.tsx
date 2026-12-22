import React, { useState, useRef, useEffect } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { WordCountModal } from '@/modules/editor/components/WordCountModal';
import { InstrumentGroup } from '../components/ResponsiveInstrumentDeck';
import {
  SealCheck as SpellCheck,
  Calculator as FileSpreadsheet,
  ChatCenteredText as MessageSquarePlus,
  ChatsTeardrop as MessageSquare,
  GitCommit,
  SpeakerHigh as Volume2,
  StopCircle as Square,
  Translate as Globe,
  CaretDown as ChevronDown,
  Check,
} from '@/shared/icons';

const LANGUAGES = [
  'Español (México)',
  'Español (España)',
  'English (United States)',
  'Português (Brasil)',
  'Français (France)',
];

export const TabRevisar: React.FC = () => {
  const {
    openNavigationTab,
    comments,
    isTrackChangesActive,
    showSpellcheckModal,
    setShowSpellcheckModal,
    isSpeaking,
    metadata,
    setMetadata,
  } = useDocumentStore();

  const [showWordCountModal, setShowWordCountModal] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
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

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs text-neutral-800"
    >
      {/* 1. Grupo Revisión */}
      <InstrumentGroup id="revisar-revision" label="Revisión" icon={SpellCheck} expandedWidth={145} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 pr-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => setShowSpellcheckModal(!showSpellcheckModal)}
            title="Ortografía y gramática (F7)"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <SpellCheck className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Ortografía</span>
          </button>
          <button
            onClick={() => setShowWordCountModal(true)}
            title="Contar palabras y estadísticas detalladas"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <FileSpreadsheet className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Contar pal.</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Revisión</span>
      </div>
      </InstrumentGroup>

      {/* 2. Grupo Voz (Leer en voz alta) */}
      <InstrumentGroup id="revisar-voz" label="Voz" icon={Volume2} expandedWidth={90} priority={4}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => (isSpeaking ? executeCommand.stopReadAloud() : executeCommand.readAloud())}
            title={isSpeaking ? 'Detener lectura en voz alta' : 'Leer documento en voz alta'}
            className={`flex flex-col items-center justify-center p-1 rounded h-16 w-16 transition-colors ${
              isSpeaking
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] font-semibold border border-[#2F6BFF]/40 animate-pulse'
                : 'hover:bg-neutral-200/70 text-neutral-800'
            }`}
          >
            {isSpeaking ? (
              <Square className="w-5 h-5 looma-icon mb-0.5" />
            ) : (
              <Volume2 className="w-5 h-5 text-[#185abd] mb-0.5 looma-icon" />
            )}
            <span className="text-[10px] leading-tight text-center">
              {isSpeaking ? 'Pausar' : 'Leer voz'}
            </span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Voz</span>
      </div>
      </InstrumentGroup>

      {/* 3. Grupo Comentarios */}
      <InstrumentGroup id="revisar-comentarios" label="Comentarios" icon={MessageSquare} expandedWidth={155} priority={2}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative">
        <div className="flex items-center space-x-1 relative">
          <button
            onClick={() => toggleMenu('newComment')}
            title="Insertar nuevo comentario"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <MessageSquarePlus className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Nuevo com.</span>
          </button>
          <button
            onClick={() => openNavigationTab('comments')}
            title="Mostrar panel de comentarios"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-16"
          >
            <MessageSquare className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">
              Panel ({comments.length})
            </span>
          </button>

          {openMenu === 'newComment' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-64 text-xs space-y-2 animate-dropdown">
              <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                Agregar comentario
              </div>
              <textarea
                rows={3}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Escribe tu comentario de revisión..."
                className="w-full p-2 border border-neutral-300 rounded text-xs focus:outline-none focus:border-office-blue"
              />
              <div className="flex justify-end space-x-1">
                <button
                  onClick={() => setOpenMenu(null)}
                  className="px-2 py-1 hover:bg-neutral-100 rounded text-neutral-600"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    if (commentText.trim()) {
                      executeCommand.createComment(commentText.trim());
                      setCommentText('');
                      setOpenMenu(null);
                    }
                  }}
                  className="px-3 py-1 looma-docs-gradient text-white rounded hover:brightness-110 font-medium"
                >
                  Guardar
                </button>
              </div>
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Comentarios</span>
      </div>
      </InstrumentGroup>

      {/* 4. Grupo Seguimiento */}
      <InstrumentGroup id="revisar-seguimiento" label="Seguimiento" icon={GitCommit} expandedWidth={105} priority={3}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => executeCommand.toggleTrackChanges()}
            title="Activar o desactivar el seguimiento de Control de Cambios"
            className={`flex flex-col items-center justify-center p-1 rounded h-16 w-20 transition-colors ${
              isTrackChangesActive
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] font-semibold border border-[#2F6BFF]/40'
                : 'hover:bg-neutral-200/70 text-neutral-800'
            }`}
          >
            <GitCommit className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">
              {isTrackChangesActive ? 'Seguimiento ON' : 'Control camb.'}
            </span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Seguimiento</span>
      </div>
      </InstrumentGroup>

      {/* 5. Grupo Idioma (Selector real de idioma) */}
      <InstrumentGroup id="revisar-idioma" label="Idioma" icon={Globe} expandedWidth={100} priority={5}>
      <div className="flex flex-col justify-between items-center px-2 relative">
        <div className="relative">
          <button
            onClick={() => toggleMenu('language')}
            title="Establecer idioma de corrección ortográfica"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded text-neutral-800 h-16 w-20"
          >
            <Globe className="w-5 h-5 looma-icon mb-0.5" />
            <div className="flex items-center text-[10px]">
              <span className="truncate max-w-[60px]">Idioma</span>
              <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
            </div>
          </button>

          {openMenu === 'language' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-52 text-xs animate-dropdown">
              <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                Idioma de corrección
              </div>
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  onClick={() => {
                    setMetadata({ currentLanguage: lang });
                    setOpenMenu(null);
                  }}
                  className={`w-full text-left px-3 py-1.5 hover:bg-blue-50 flex items-center justify-between ${
                    metadata.currentLanguage === lang
                      ? 'font-bold text-office-blue bg-blue-50/40'
                      : 'text-neutral-800'
                  }`}
                >
                  <span>{lang}</span>
                  {metadata.currentLanguage === lang && <Check className="w-3.5 h-3.5 text-office-blue" />}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Idioma</span>
      </div>
      </InstrumentGroup>

      {showWordCountModal && <WordCountModal onClose={() => setShowWordCountModal(false)} />}
    </div>
  );
};
