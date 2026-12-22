import React, { useEffect, useRef, useState } from 'react';
import { registerEditorShortcuts } from '../core/shortcuts';
import Editor, {
  PageMode,
  PaperDirection,
  RowFlex,
  ListType,
  WordBreak,
} from '@hufe921/canvas-editor';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { setEditorInstance, refreshCatalog, wasTableJustInserted } from '../core/editorRef';
import { executeCommand } from '../core/editorInstance';
import { LoomaStar } from '@/shared/brand/LoomaMarks';
import { LoomaAppTheme } from '@/modules/document/types';
import { nativeCompute } from '@/shared/native/nativeCompute';
import { spellcheckService, SpellcheckIssue } from '@/modules/spelling/services/spellcheckService';
import { analyzePunctuationCoherence, applyPunctuationSuggestion, PunctuationSuggestion } from '@/modules/spelling/services/punctuationAnalyzer';
import { useTranslation } from '@/modules/document/hooks/useTranslation';
import { Check, SealCheck, Sparkle, X } from '@/shared/icons';
import { InkOverlayCanvas } from '@/modules/drawing/components/InkOverlayCanvas';
import { EditorContextMenu } from './EditorContextMenu';
import { SuggestionList } from '@/modules/spelling/components/SuggestionList';
import { DocumentRuler, VerticalDocumentRuler } from './DocumentRuler';

const DRAW_TOOL_LABELS: Record<string, string> = {
  pen: 'Pluma activa',
  pencil: 'Lápiz activo',
  highlighter: 'Resaltador activo',
  eraser: 'Borrador activo (arrastra sobre trazos)',
  lasso: 'Selección de lazo activa (rodea trazos)',
};

const DESK_CLASSES: Record<LoomaAppTheme, string> = {
  luminous: 'looma-desk-luminous',
  cosmic: 'looma-desk-cosmic',
  graphite: 'looma-desk-graphite',
  ivory: 'looma-desk-ivory',
};

export const EditorCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    issue: SpellcheckIssue | null;
  } | null>(null);
  const [hoverSpell, setHoverSpell] = useState<{
    x: number;
    y: number;
    issue: SpellcheckIssue;
  } | null>(null);
  const [punctuationHint, setPunctuationHint] = useState<PunctuationSuggestion | null>(null);
  const dismissedPunctIdsRef = useRef<Set<string>>(new Set());
  const hoverHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHoverCheckRef = useRef<number>(0);
  const { t, uiLanguage } = useTranslation();

  const {
    appTheme,
    pageSetup,
    metadata,
    setFormatting,
    setMetadata,
    setHistoryState,
    setIsTableActive,
    showRuler,
    showMarginIndicators,
    drawTool,
    setDrawTool,
  } = useDocumentStore();

  // Idioma de los textos que dibuja el propio canvas (salto de página, etc.)
  useEffect(() => {
    const ed = editorRef.current;
    if (!ed) return;
    try {
      ed.command.executeSetLocale(uiLanguage === 'en' ? 'en' : 'es');
      ed.command.executeForceUpdate();
    } catch {
      /* editor aún no listo */
    }
  }, [uiLanguage]);

  useEffect(() => {
    if (!containerRef.current) return;

    const initialData = [
      {
        value: '',
        size: 12,
        font: 'Arial',
      },
    ];

    const editor = new Editor(
      containerRef.current,
      initialData,
      {
        pageMode: PageMode.PAGING,
        defaultFont: 'Arial',
        defaultSize: 12,
        defaultRowMargin: 1.15,
        wordBreak: WordBreak.BREAK_WORD,
        minSize: 6,
        maxSize: 120,
        paperDirection:
          pageSetup.orientation === 'portrait'
            ? PaperDirection.VERTICAL
            : PaperDirection.HORIZONTAL,
        width: pageSetup.width,
        height: pageSetup.height,
        scale: metadata.zoom / 100,
        pageGap: 24,
        margins: [
          pageSetup.margins.top ?? 96,
          pageSetup.margins.right ?? 96,
          pageSetup.margins.bottom ?? 96,
          pageSetup.margins.left ?? 96,
        ],
        header: {
          disabled: false,
          top: 20,
        },
        footer: {
          disabled: false,
          bottom: 20,
        },
        pageNumber: {
          disabled: true,
        },
        ruler: {
          disabled: true,
        },
        table: {
          tdPadding: [6, 8, 6, 8],
          defaultBorderColor: '#CBD5E1',
          defaultTrMinHeight: 28,
        },
        spellcheck: {
          disabled: false,
          color: '#EF4444',
        },
        marginIndicatorSize: showMarginIndicators ? 25 : 0,
        marginIndicatorColor: '#94a3b8',
        locale: useDocumentStore.getState().uiLanguage === 'en' ? 'en' : 'es',
        // El salto de página funciona pero no se dibuja: sin rótulo y con trazo de longitud cero.
        pageBreak: { font: 'Arial', fontSize: 1, lineDash: [0, 100000] },
      }
    );

    // El motor trae solo chino (por defecto) e inglés; registramos español para
    // textos que dibuja el propio canvas (salto de página, encabezado/pie...).
    editor.register.langMap('es', {
      frame: { header: 'Encabezado', footer: 'Pie de página' },
      pageBreak: { displayName: '' },
      zone: {
        headerTip: 'Doble clic para editar el encabezado',
        footerTip: 'Doble clic para editar el pie de página',
      },
      accessibility: { selected: 'Seleccionado: ', input: 'Entrada: ' },
    } as never);
    editor.register.langMap('en', { pageBreak: { displayName: '' } } as never);
    editor.command.executeSetLocale(
      useDocumentStore.getState().uiLanguage === 'en' ? 'en' : 'es'
    );

    editorRef.current = editor;
    setEditorInstance(editor);
    registerEditorShortcuts(editor);
    editor.command.executeFocus({ isMoveCursorToVisible: false });

    // 1. Sincronización bidireccional deduplicada (evita re-renders innecesarios al mover el cursor)
    editor.listener.rangeStyleChange = (payload) => {
      const store = useDocumentStore.getState();
      if (store.editorViewMode !== 'canvas') return;
      const nextUndo = Boolean(payload.undo);
      const nextRedo = Boolean(payload.redo);
      if (store.canUndo !== nextUndo || store.canRedo !== nextRedo) {
        setHistoryState(nextUndo, nextRedo);
      }
      if (payload.type === null) {
        return;
      }

      let alignment: 'left' | 'center' | 'right' | 'justify' = 'left';
      if (payload.rowFlex === RowFlex.CENTER) alignment = 'center';
      else if (payload.rowFlex === RowFlex.RIGHT) alignment = 'right';
      else if (payload.rowFlex === RowFlex.ALIGNMENT) alignment = 'justify';

      let listType: 'bullet' | 'ordered' | 'none' = 'none';
      if (payload.listType === ListType.UL) listType = 'bullet';
      else if (payload.listType === ListType.OL) listType = 'ordered';

      const normalizedFont = !payload.font ? 'Arial' : payload.font;

      const nextFmt = {
        bold: Boolean(payload.bold),
        italic: Boolean(payload.italic),
        underline: Boolean(payload.underline),
        strike: Boolean(payload.strikeout),
        fontFamily: normalizedFont,
        fontSize: payload.size || 12,
        color: payload.color || '#000000',
        highlight: payload.highlight || 'transparent',
        alignment,
        lineSpacing: payload.rowMargin || 1.15,
        spacingBefore: payload.spacingBefore || 0,
        spacingAfter: payload.spacingAfter || 0,
        listType,
        titleLevel: payload.level || null,
        isPainterActive: Boolean(payload.painter),
      };

      const prevFmt = store.formatting;
      const fmtChanged =
        prevFmt.bold !== nextFmt.bold ||
        prevFmt.italic !== nextFmt.italic ||
        prevFmt.underline !== nextFmt.underline ||
        prevFmt.strike !== nextFmt.strike ||
        prevFmt.fontFamily !== nextFmt.fontFamily ||
        prevFmt.fontSize !== nextFmt.fontSize ||
        prevFmt.color !== nextFmt.color ||
        prevFmt.highlight !== nextFmt.highlight ||
        prevFmt.alignment !== nextFmt.alignment ||
        prevFmt.lineSpacing !== nextFmt.lineSpacing ||
        prevFmt.spacingBefore !== nextFmt.spacingBefore ||
        prevFmt.spacingAfter !== nextFmt.spacingAfter ||
        prevFmt.listType !== nextFmt.listType ||
        prevFmt.titleLevel !== nextFmt.titleLevel ||
        prevFmt.isPainterActive !== nextFmt.isPainterActive;

      if (fmtChanged) {
        setFormatting(nextFmt);
      }

      const rangeCtx = editor.command.getRangeContext();
      // Justo tras insertar una tabla el cursor queda fuera de ella: no ocultar sus pestañas.
      const inTable = Boolean(rangeCtx?.isTable) || wasTableJustInserted();
      if (store.isTableActive !== inTable) {
        setIsTableActive(inTable);
      }
      if (
        !inTable &&
        (store.activeTab === 'tabla' ||
          store.activeTab === 'tabla-diseno' ||
          store.activeTab === 'tabla-disposicion')
      ) {
        store.setActiveTab('inicio');
      }
    };

    // 2. Sincronización de página visible y total de páginas
    editor.listener.pageSizeChange = (pageCount) => {
      const st = useDocumentStore.getState();
      if (st.editorViewMode !== 'canvas') return;
      if (st.metadata.pageCount !== pageCount) {
        setMetadata({ pageCount });
      }
    };

    editor.listener.intersectionPageNoChange = (pageNo) => {
      const st = useDocumentStore.getState();
      if (st.editorViewMode !== 'canvas') return;
      const nextPage = pageNo + 1;
      if (st.metadata.currentPage !== nextPage) {
        setMetadata({ currentPage: nextPage });
      }
    };

    // 3. Análisis de texto, catálogo y ortografía en vivo con debounce + Rust nativo
    let analyticsTimer: ReturnType<typeof setTimeout> | null = null;
    let spellTimer: ReturnType<typeof setTimeout> | null = null;

    const runDocumentAnalytics = async () => {
      try {
        const textPayload = editor.command.getText();
        const plainText = textPayload?.main ?? '';
        const stats = await nativeCompute.analyzeDocument(plainText);
        const currentMeta = useDocumentStore.getState().metadata;
        if (
          currentMeta.wordCount !== stats.wordCount ||
          currentMeta.characterCount !== stats.charCount
        ) {
          setMetadata({
            wordCount: stats.wordCount,
            characterCount: stats.charCount,
          });
        }
        await refreshCatalog();
      } catch {
        // Ignorar si el editor está destruyéndose o procesando
      }
    };

    editor.listener.contentChange = () => {
      if (!useDocumentStore.getState().metadata.isModified) {
        setMetadata({ isModified: true });
      }
      if (analyticsTimer) clearTimeout(analyticsTimer);
      analyticsTimer = setTimeout(() => {
        analyticsTimer = null;
        void runDocumentAnalytics();
      }, 240);

      if (spellTimer) clearTimeout(spellTimer);
      spellTimer = setTimeout(() => {
        spellTimer = null;
        void spellcheckService.runSpellcheckAsync();
        const lang = useDocumentStore.getState().uiLanguage;
        const pHint = analyzePunctuationCoherence(lang, dismissedPunctIdsRef.current);
        if (pHint) {
          setPunctuationHint(pHint);
        } else {
          setPunctuationHint(null);
        }
      }, 900);
    };

    // Autocorrección instantánea de acentos y errores inequívocos al presionar Espacio (estilo Word)
    const handleAutoCorrectKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        spellcheckService.tryAutoCorrectBeforeCursor();
      }
    };
    const hostEl = containerRef.current;
    hostEl?.addEventListener('keydown', handleAutoCorrectKeyDown, true);

    void runDocumentAnalytics();
    void spellcheckService.runSpellcheckAsync();

    return () => {
      if (analyticsTimer) clearTimeout(analyticsTimer);
      if (spellTimer) clearTimeout(spellTimer);
      hostEl?.removeEventListener('keydown', handleAutoCorrectKeyDown, true);
      editor.destroy();
      setEditorInstance(null);
    };
  }, []);

  // Sincronizar Zoom
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.command.executePageScale(metadata.zoom / 100);
    }
  }, [metadata.zoom]);

  // Sincronizar tamaño de papel, orientación y márgenes sin doble intercambio de ancho/alto
  useEffect(() => {
    if (editorRef.current) {
      const baseW = Math.min(pageSetup.width, pageSetup.height);
      const baseH = Math.max(pageSetup.width, pageSetup.height);
      editorRef.current.command.executePaperSize(baseW, baseH);
      editorRef.current.command.executePaperDirection(
        pageSetup.orientation === 'portrait'
          ? PaperDirection.VERTICAL
          : PaperDirection.HORIZONTAL
      );
      editorRef.current.command.executeSetPaperMargin([
        Math.max(16, pageSetup.margins.top),
        Math.max(16, pageSetup.margins.right),
        Math.max(16, pageSetup.margins.bottom),
        Math.max(16, pageSetup.margins.left),
      ]);
    }
  }, [pageSetup.width, pageSetup.height, pageSetup.orientation, pageSetup.margins]);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingOver(true);
    }
  };

  const handleDragLeave = () => {
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const files = Array.from(e.dataTransfer.files);
    const imageFiles = files.filter((file) => file.type.startsWith('image/'));
    imageFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          executeCommand.insertImage(reader.result);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  /**
   * Palabra mal escrita bajo el puntero. La librería no devuelve el índice del carácter, sino su rectángulo:
   * se compara con el rectángulo de cada coincidencia de las palabras marcadas (getKeywordContext).
   * `caretFallback`: si el puntero no está sobre ninguna, usa la palabra donde está el cursor (clic derecho).
   */
  const findIssueAtPointerOrCursor = (nativeEvent?: MouseEvent, caretFallback = false): SpellcheckIssue | null => {
    const editor = editorRef.current;
    if (!editor) return null;
    try {
      const cmd = editor.command as unknown as {
        getPositionContextByEvent?: (evt: MouseEvent) => {
          pageNo?: number;
          rangeRect?: { x: number; y: number; width: number; height: number } | null;
        } | null;
        getKeywordContext?: (word: string) => Array<{
          range: { startIndex: number; endIndex: number };
          startPosition: { pageNo: number; coordinate: { leftTop: number[] } };
          endPosition: { pageNo: number; coordinate: { rightBottom: number[] } };
        }> | null;
        getRange?: () => { startIndex?: number; endIndex?: number } | null;
      };
      const issues = spellcheckService.getCachedIssues();
      if (nativeEvent && issues.length > 0 && typeof cmd.getPositionContextByEvent === 'function') {
        const pos = cmd.getPositionContextByEvent(nativeEvent);
        const rect = pos?.rangeRect;
        if (pos && rect && typeof cmd.getKeywordContext === 'function') {
          const cx = rect.x + rect.width / 2;
          const cy = rect.y + rect.height / 2;
          const words = [...new Set(issues.map((i) => i.word))].slice(0, 60);
          for (const word of words) {
            for (const ctx of cmd.getKeywordContext(word) ?? []) {
              if (ctx.startPosition.pageNo !== pos.pageNo) continue;
              const [x1, y1] = ctx.startPosition.coordinate.leftTop;
              const [x2, y2] = ctx.endPosition.coordinate.rightBottom;
              if (cx >= x1 - 1 && cx <= x2 + 1 && cy >= y1 - 2 && cy <= y2 + 2) {
                const hit = issues
                  .filter((i) => i.word === word)
                  .sort((m, n) => Math.abs(m.startIndex - ctx.range.startIndex) - Math.abs(n.startIndex - ctx.range.startIndex))[0];
                if (hit && Math.abs(hit.startIndex - ctx.range.startIndex) <= 2) return hit;
              }
            }
          }
        }
      }
      if (caretFallback) {
        const range = cmd.getRange?.();
        if (range && typeof range.startIndex === 'number') {
          const hit = spellcheckService.findIssueAtIndex(range.startIndex);
          if (hit) return hit;
        }
      }
    } catch {
      // Ignorar si el motor no tiene contexto activo
    }
    return null;
  };

  const handleCanvasContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setHoverSpell(null);
    const issue = findIssueAtPointerOrCursor(e.nativeEvent, true);
    setContextMenu({ x: e.clientX, y: e.clientY, issue });
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = performance.now();
    if (now - lastHoverCheckRef.current < 140) return;
    lastHoverCheckRef.current = now;
    if (contextMenu) return;

    const issue = findIssueAtPointerOrCursor(e.nativeEvent);
    if (issue) {
      if (hoverHideTimerRef.current) {
        clearTimeout(hoverHideTimerRef.current);
        hoverHideTimerRef.current = null;
      }
      setHoverSpell((prev) =>
        prev && prev.issue.id === issue.id
          ? prev
          : {
              x: Math.max(12, Math.min(e.clientX, window.innerWidth - 300)),
              y: Math.max(12, e.clientY + 18),
              issue,
            }
      );
    } else if (hoverSpell && !hoverHideTimerRef.current) {
      hoverHideTimerRef.current = setTimeout(() => {
        setHoverSpell(null);
        hoverHideTimerRef.current = null;
      }, 260);
    }
  };

  const isDarkDesk = appTheme === 'cosmic' || appTheme === 'graphite' || appTheme === 'luminous';

  return (
    <div
      data-tour="canvas"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex-1 w-full h-full overflow-auto ${DESK_CLASSES[appTheme]} relative transition-colors duration-200 ${
        isDraggingOver ? 'ring-2 ring-inset ring-[#22D3EE]/70' : ''
      }`}
    >
      {/* Regla horizontal graduada en centímetros (estilo Word / WordCraft) */}
      <div className="sticky top-0 z-20">
        <DocumentRuler />
      </div>
      {/* Overlay técnico al arrastrar imágenes (0px de radio) */}
      {isDraggingOver && (
        <div className="fixed top-40 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-2.5 px-4 py-2 rounded-none bg-[#0A0C12] border border-[#22D3EE] text-[#EDEFF5] shadow-[0_18px_48px_rgba(0,0,0,0.85)] font-mono text-[11px] uppercase tracking-[0.08em] animate-dropdown">
          <LoomaStar size={14} glow />
          <span>Suelta la imagen para insertarla en el documento</span>
        </div>
      )}

      {/* Etiqueta técnica de telemetría de hoja para documentos largos */}
      {metadata.pageCount > 1 && (
        <div
          className={`fixed bottom-10 left-5 z-20 pointer-events-none px-2.5 py-1 rounded-[2px] text-[10px] font-mono uppercase tracking-[0.12em] border transition-opacity tabular-nums ${
            isDarkDesk
              ? 'bg-[#0A0C12]/95 border-[#EDEFF5]/16 text-[#EDEFF5]'
              : 'bg-[#F7F5F0]/95 border-[#111318]/18 text-[#111318]'
          }`}
        >
          HOJA {String(metadata.currentPage).padStart(2, '0')} /{' '}
          {String(metadata.pageCount).padStart(2, '0')}
        </div>
      )}

      {/* Indicador arquitectónico cuando hay herramienta de dibujo activa */}
      {drawTool !== 'select' && (
        <div className="fixed top-[148px] right-6 z-30 flex items-center gap-2.5 px-3 py-1.5 rounded-[2px] bg-[#0A0C12] border border-[#22D3EE]/45 text-[#EDEFF5] font-mono text-[10.5px] shadow-[0_18px_42px_rgba(0,0,0,0.8)] animate-dropdown">
          <span className="w-1.5 h-1.5 bg-[#22D3EE] animate-pulse" />
          <span className="uppercase tracking-[0.06em]">
            {DRAW_TOOL_LABELS[drawTool] || 'Modo dibujo'}
          </span>
          <button
            type="button"
            onClick={() => setDrawTool('select')}
            className="px-2 py-0.5 rounded-[2px] border border-[#22D3EE]/35 bg-[#22D3EE]/12 hover:bg-[#22D3EE]/22 text-[#22D3EE] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer"
          >
            Esc · Escribir
          </button>
        </div>
      )}

      {/* Contenedor centrado con regla vertical dinámica sincronizada a la hoja activa */}
      <div className="min-h-full w-fit mx-auto py-4 px-3 sm:py-6 sm:px-6 lg:py-8 lg:px-10 flex items-start">
        <div
          className="pt-3 transition-transform duration-150"
          style={{
            transform: `translateY(${Math.max(0, (metadata.currentPage - 1) * (Math.round((pageSetup.height || 1056) * Math.max(0.5, Math.min(2, (metadata.zoom || 100) / 100))) + Math.round(24 * Math.max(0.5, Math.min(2, (metadata.zoom || 100) / 100)))))}px)`,
          }}
        >
          <VerticalDocumentRuler />
        </div>
        <div className="relative p-3">
          <span
            aria-hidden="true"
            className={`pointer-events-none select-none font-mono text-[11px] leading-none absolute top-0 left-0 ${
              isDarkDesk ? 'text-[#EDEFF5]/30' : 'text-[#111318]/30'
            }`}
          >
            +
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none select-none font-mono text-[11px] leading-none absolute top-0 right-0 ${
              isDarkDesk ? 'text-[#EDEFF5]/30' : 'text-[#111318]/30'
            }`}
          >
            +
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none select-none font-mono text-[11px] leading-none absolute bottom-0 left-0 ${
              isDarkDesk ? 'text-[#EDEFF5]/30' : 'text-[#111318]/30'
            }`}
          >
            +
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none select-none font-mono text-[11px] leading-none absolute bottom-0 right-0 ${
              isDarkDesk ? 'text-[#EDEFF5]/30' : 'text-[#111318]/30'
            }`}
          >
            +
          </span>
          <div
            ref={containerRef}
            onContextMenu={handleCanvasContextMenu}
            onMouseMove={handleCanvasMouseMove}
            className={`canvas-editor-container ${
              appTheme === 'cosmic' ? 'looma-dark-page' : ''
            }`}
          />
          <InkOverlayCanvas targetRef={containerRef} />
        </div>
      </div>

      {/* Tarjeta educativa flotante al pasar el mouse (hover) sobre palabra con rayita roja */}
      {hoverSpell && !contextMenu && (
        <div
          onMouseEnter={() => {
            if (hoverHideTimerRef.current) {
              clearTimeout(hoverHideTimerRef.current);
              hoverHideTimerRef.current = null;
            }
          }}
          onMouseLeave={() => setHoverSpell(null)}
          style={{ left: hoverSpell.x, top: hoverSpell.y }}
          className="fixed z-[95] w-72 bg-[var(--looma-chrome)] text-[var(--looma-text)] border border-[var(--looma-hairline-strong)] border-l-2 border-l-[#F43F5E] shadow-[0_22px_54px_-14px_rgba(0,0,0,0.85)] rounded-none p-3 space-y-2 animate-dropdown select-none"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#F43F5E]">
              <SealCheck weight="duotone" className="w-3.5 h-3.5" />
              <span>{t('ctxSpellHeader')}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                spellcheckService.ignoreWord(hoverSpell.issue.word);
                setHoverSpell(null);
              }}
              className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--looma-muted)] hover:text-[var(--looma-text)] cursor-pointer"
            >
              {t('ctxSpellIgnore')}
            </button>
          </div>

          <SuggestionList
            word={hoverSpell.issue.word}
            primary={hoverSpell.issue.suggestion}
            accentClass="text-[#F43F5E]"
            onPick={(replacement) => {
              spellcheckService.applyCorrection({ ...hoverSpell.issue, suggestion: replacement });
              setHoverSpell(null);
            }}
          />

          <div className="space-y-0.5">
            <div className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--looma-muted)]">
              {t('ctxSpellWhy')}
            </div>
            <p className="text-[11px] leading-snug text-[var(--looma-muted-strong)]">
              {hoverSpell.issue.reason}
            </p>
          </div>
        </div>
      )}

      {/* Asistente de Coherencia y Puntuación para oraciones largas sin pausas (, ; .) */}
      {punctuationHint && !contextMenu && (
        <div className="fixed bottom-10 right-4 z-[70] w-80 max-w-[calc(100vw-32px)] bg-[var(--looma-chrome)] text-[var(--looma-text)] border border-[var(--looma-hairline-strong)] border-l-2 border-l-[#F97316] shadow-[0_22px_54px_-14px_rgba(0,0,0,0.85)] rounded-none p-3 space-y-2 animate-toast select-none">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#FB923C]">
              <Sparkle weight="duotone" className="w-3.5 h-3.5" />
              <span>
                {uiLanguage === 'en' ? 'Punctuation & Coherence' : 'Coherencia y Puntuación'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                dismissedPunctIdsRef.current.add(punctuationHint.id);
                dismissedPunctIdsRef.current.add(punctuationHint.zoneKey);
                setPunctuationHint(null);
              }}
              className="text-[var(--looma-muted)] hover:text-[var(--looma-text)] cursor-pointer"
              aria-label="Cerrar sugerencia"
            >
              <X weight="bold" className="w-3 h-3" />
            </button>
          </div>

          <p className="text-[11px] leading-snug text-[var(--looma-muted-strong)]">
            {punctuationHint.explanation}
          </p>

          <div className="px-2.5 py-1.5 bg-[var(--looma-bg)] border border-[var(--looma-hairline)] font-mono text-[10.5px] leading-relaxed text-[var(--looma-text)]">
            <span>{punctuationHint.previewBefore}</span>
            <span className="mx-0.5 px-1 py-0.2 bg-[#F97316]/20 border border-[#F97316]/50 text-[#FB923C] font-bold">
              {punctuationHint.mark}
            </span>
            {punctuationHint.previewAfter && <span> {punctuationHint.previewAfter}</span>}
          </div>

          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => {
                dismissedPunctIdsRef.current.add(punctuationHint.id);
                dismissedPunctIdsRef.current.add(punctuationHint.zoneKey);
                setPunctuationHint(null);
              }}
              className="looma-keycap-secondary h-6 px-2.5 text-[9.5px]"
            >
              {uiLanguage === 'en' ? 'Dismiss' : 'Ignorar'}
            </button>
            <button
              type="button"
              onClick={() => {
                const current = punctuationHint;
                dismissedPunctIdsRef.current.add(current.id);
                dismissedPunctIdsRef.current.add(current.zoneKey);
                setPunctuationHint(null);
                applyPunctuationSuggestion(current);
              }}
              className="looma-keycap-primary h-6 px-3 text-[9.5px]"
            >
              <Check weight="bold" className="w-3 h-3" />
              <span>{uiLanguage === 'en' ? `Insert "${punctuationHint.mark}"` : `Colocar «${punctuationHint.mark}»`}</span>
            </button>
          </div>
        </div>
      )}

      {/* Menú contextual propio de clic derecho (reemplaza el menú chino interno) */}
      {contextMenu && (
        <EditorContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          spellIssue={contextMenu.issue}
          onClose={() => setContextMenu(null)}
          onSpellUpdated={() => {
            setHoverSpell(null);
          }}
        />
      )}
    </div>
  );
};
