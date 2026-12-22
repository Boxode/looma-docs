import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { useAiMcpStore } from '../store/useAiMcpStore';
import { getEditorInstance } from '@/modules/editor/core/editorRef';
import { insertTextIntoDocument } from '../services/documentTools';

/**
 * Sugerencias «fantasma» al estilo GitHub Copilot: mientras el usuario escribe en el editor,
 * al hacer una pausa aparece en gris la continuación propuesta justo después del cursor.
 *  - Tab ........ acepta toda la sugerencia
 *  - Ctrl + → ... acepta solo la siguiente palabra
 *  - Esc ........ descarta
 *  - Escribir el mismo texto que propone la sugerencia la va «consumiendo».
 */

const DEBOUNCE_MS = 750;
const MIN_CONTEXT_CHARS = 8;

interface GhostLayout {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  indent: number;
  lineHeight: number;
  fontSize: number;
  fontFamily: string;
}

type EditorWithOptions = NonNullable<ReturnType<typeof getEditorInstance>>;

function isEditorTarget(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.classList.contains('ce-inputarea') || Boolean(t.closest('.ce-page-container')));
}

/**
 * Texto anterior al cursor. Solo se sugiere con el cursor al FINAL de un párrafo (como Copilot al final de línea).
 * El editor guarda los elementos agrupados por estilo, por eso se usan las APIs de párrafo/fila en vez de índices.
 */
function readCaretContext(ed: EditorWithOptions): { before: string; excerpt: string; signature: string } | null {
  const range = ed.command.getRange();
  if (!range || range.startIndex < 0 || range.startIndex !== range.endIndex || range.tableId) return null;
  const ctx = ed.command.getRangeContext();
  if (!ctx || !ctx.isCollapsed || ctx.isTable || ctx.zone !== 'main') return null;
  const pos = ed.command.getCursorPosition();
  if (!pos || !pos.isLastLetter) return null;
  const join = (els: Array<{ value?: string }> | null) => (els || []).map((e) => e.value ?? '').join('').replace(/\u200B/g, '');
  const para = join(ed.command.getRangeParagraph());
  const row = join(ed.command.getRangeRow());
  if (!para.endsWith(row) || para.trim().length < MIN_CONTEXT_CHARS) return null;
  const full = (ed.command.getText()?.main || '').trim();
  const before = full.endsWith(para) ? full.slice(-700) : para;
  return { before, excerpt: full.slice(-2400), signature: `${range.startIndex}|${para.length}|${para.slice(-40)}` };
}

function computeLayout(ed: EditorWithOptions): GhostLayout | null {
  const cursor = document.querySelector<HTMLElement>('.ce-cursor');
  if (!cursor) return null;
  const c = cursor.getBoundingClientRect();
  if (c.height <= 0) return null;
  const canvases = Array.from(document.querySelectorAll<HTMLCanvasElement>('.ce-page-container canvas'));
  const canvas =
    canvases.find((cv) => {
      const r = cv.getBoundingClientRect();
      return c.left >= r.left - 2 && c.left <= r.right + 2 && c.top >= r.top - 2 && c.top <= r.bottom;
    }) || canvases[0];
  if (!canvas) return null;
  const r = canvas.getBoundingClientRect();
  const opts = ed.command.getOptions();
  const scale = r.width / (opts.width || r.width);
  const [mt, mr, mb, ml] = opts.margins || [100, 120, 100, 120];
  const contentLeft = r.left + ml * scale;
  const contentRight = r.right - mr * scale;
  const ctx = ed.command.getRangeContext();
  const el = ctx?.startElement as { font?: string; size?: number } | undefined;
  const size = (el?.size || opts.defaultSize || 16) * scale;
  void mt;
  return {
    left: contentLeft,
    top: c.top,
    width: Math.max(80, contentRight - contentLeft),
    maxHeight: Math.max(c.height, r.bottom - mb * scale - c.top),
    indent: Math.max(0, c.left - contentLeft),
    lineHeight: c.height,
    fontSize: size,
    fontFamily: el?.font || opts.defaultFont || 'Arial',
  };
}

export const CopilotGhostText: React.FC = () => {
  const inlineSuggestion = useAiMcpStore((s) => s.inlineSuggestion);
  const copilotEnabled = useAiMcpStore((s) => s.config.copilotEnabled);
  const viewMode = useDocumentStore((s) => s.editorViewMode);
  const [layout, setLayout] = useState<GhostLayout | null>(null);
  const [text, setText] = useState('');

  const timer = useRef<number | null>(null);
  const seq = useRef(0);
  const textRef = useRef('');
  const signatureRef = useRef('');

  const dismiss = useCallback(() => {
    seq.current++;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    textRef.current = '';
    setText('');
    setLayout(null);
    if (useAiMcpStore.getState().inlineSuggestion) useAiMcpStore.getState().dismissInlineSuggestion();
  }, []);

  const show = useCallback((t: string) => {
    const ed = getEditorInstance();
    textRef.current = t;
    setText(t);
    if (!ed || !t) {
      setLayout(null);
      return;
    }
    requestAnimationFrame(() => setLayout(computeLayout(ed)));
  }, []);

  // Una sugerencia nueva del store (automática o pedida con Alt+Espacio) se muestra en gris
  useEffect(() => {
    if (!inlineSuggestion) {
      if (textRef.current) {
        textRef.current = '';
        setText('');
        setLayout(null);
      }
      return;
    }
    const clean = inlineSuggestion.suggestion.replace(/\r?\n/g, ' ');
    if (clean !== textRef.current) show(clean);
  }, [inlineSuggestion, show]);

  const requestNow = useCallback(async (manual: boolean) => {
    const ed = getEditorInstance();
    const st = useAiMcpStore.getState();
    if (!ed || !st.config.copilotEnabled) return;
    const ctx = readCaretContext(ed);
    if (!ctx) {
      if (manual) useToastStore.getState().showToast({ title: 'Coloca el cursor al final de una frase para sugerir', type: 'info' }, 2200);
      return;
    }
    const mySeq = ++seq.current;
    signatureRef.current = ctx.signature;
    const doc = useDocumentStore.getState();
    await st.requestInlineSuggestion({
      title: doc.metadata.title,
      filePath: doc.metadata.filePath,
      contextBefore: ctx.before,
      documentExcerpt: ctx.excerpt,
      language: doc.uiLanguage || 'es',
    });
    // Si el usuario siguió escribiendo o movió el cursor mientras tanto, la sugerencia ya no sirve
    const now = getEditorInstance();
    const cur = now ? readCaretContext(now) : null;
    if (mySeq !== seq.current || !cur || cur.signature !== ctx.signature) {
      if (useAiMcpStore.getState().inlineSuggestion) useAiMcpStore.getState().dismissInlineSuggestion();
      return;
    }
    const hint = useAiMcpStore.getState().inlineHint;
    if (manual && !useAiMcpStore.getState().inlineSuggestion && hint) {
      useToastStore.getState().showToast({ title: 'Sin sugerencia', description: hint, type: 'info' }, 3600);
    }
  }, []);

  const accept = useCallback(
    (part: 'all' | 'word') => {
      const full = textRef.current;
      if (!full) return;
      let chunk = full;
      if (part === 'word') {
        const m = /^\s*\S+/.exec(full);
        chunk = m ? m[0] : full;
      }
      if (!insertTextIntoDocument(chunk, 'cursor')) return;
      // insertTextIntoDocument recorta saltos de línea de los extremos, pero conserva espacios internos y finales
      void useAiMcpStore
        .getState()
        .recordDocumentEdit(
          useDocumentStore.getState().metadata.title,
          useDocumentStore.getState().metadata.filePath,
          'Sugerencia Copilot aceptada',
          chunk
        );
      const rest = full.slice(chunk.length);
      if (rest.trim()) {
        seq.current++;
        const next = rest;
        useAiMcpStore.setState({
          inlineSuggestion: { ...(useAiMcpStore.getState().inlineSuggestion as NonNullable<ReturnType<typeof useAiMcpStore.getState>['inlineSuggestion']>), suggestion: next },
        });
        show(next);
      } else {
        dismiss();
      }
    },
    [dismiss, show]
  );

  // Teclado: aceptar / descartar / consumir / programar la siguiente sugerencia
  useEffect(() => {
    if (viewMode !== 'canvas') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isEditorTarget(e.target)) return;
      const have = Boolean(textRef.current);
      if (have && e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        accept('all');
        return;
      }
      if (have && e.key === 'ArrowRight' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        accept('word');
        return;
      }
      if (have && e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        dismiss();
        return;
      }
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta' || e.key === 'CapsLock') return;
      if (e.altKey && e.code === 'Space') return;

      const printable = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
      // Escribir justo lo que sugiere la IA: se consume sin parpadeos
      if (have && printable && textRef.current[0] === e.key) {
        const rest = textRef.current.slice(1);
        seq.current++;
        if (rest.trim()) {
          useAiMcpStore.setState({
            inlineSuggestion: { ...(useAiMcpStore.getState().inlineSuggestion as NonNullable<ReturnType<typeof useAiMcpStore.getState>['inlineSuggestion']>), suggestion: rest },
          });
          window.setTimeout(() => show(rest), 0);
        } else dismiss();
        return;
      }
      dismiss();
      if (!useAiMcpStore.getState().config.copilotEnabled) return;
      if (printable || e.key === 'Backspace' || e.key === ' ') {
        timer.current = window.setTimeout(() => {
          timer.current = null;
          void requestNow(false);
        }, DEBOUNCE_MS);
      }
    };
    const onPointer = () => {
      if (textRef.current || timer.current) dismiss();
    };
    const onManual = () => void requestNow(true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onPointer, true);
    window.addEventListener('wheel', onPointer, { passive: true });
    window.addEventListener('looma:copilot-trigger', onManual);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onPointer, true);
      window.removeEventListener('wheel', onPointer);
      window.removeEventListener('looma:copilot-trigger', onManual);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [viewMode, accept, dismiss, show, requestNow]);

  // Desactivar Copilot elimina cualquier sugerencia visible
  useEffect(() => {
    if (!copilotEnabled) dismiss();
  }, [copilotEnabled, dismiss]);

  if (viewMode !== 'canvas' || !text || !layout) return null;

  return (
    <div
      aria-hidden="true"
      data-looma-ghost="1"
      style={{
        position: 'fixed',
        left: layout.left,
        top: layout.top,
        width: layout.width,
        maxHeight: layout.maxHeight,
        overflow: 'hidden',
        textIndent: layout.indent,
        lineHeight: `${layout.lineHeight}px`,
        fontSize: layout.fontSize,
        fontFamily: `"${layout.fontFamily}", Arial, sans-serif`,
        color: 'rgba(120,128,145,0.78)',
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: 15,
      }}
    >
      {text}
      <span
        style={{
          marginLeft: 6,
          padding: '0 4px',
          fontSize: Math.max(9, layout.fontSize * 0.6),
          lineHeight: 1.4,
          border: '1px solid rgba(120,128,145,0.5)',
          borderRadius: 3,
          verticalAlign: 'middle',
          color: 'rgba(120,128,145,0.9)',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        Tab
      </span>
    </div>
  );
};
