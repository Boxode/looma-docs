import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useProofStore, ProofItem } from '../store/useProofStore';
import { OnlineSpellingOption } from './OnlineSpellingOption';
import { SynonymSearch } from './SynonymSearch';
import { AI_ENABLED } from '@/shared/config/edition';
import { spellcheckService } from '../services/spellcheckService';
import { X, CaretUp, CaretDown, CheckCircle, Plus } from '@/shared/icons';

/**
 * Panel lateral de revisión ortográfica (estilo Word «Editor»): muestra la observación actual con su
 * sugerencia y permite cambiar, cambiar todas, omitir una vez, omitir todas o agregar al diccionario.
 */
export const SpellcheckPanel: React.FC = () => {
  const setShowSpellcheckModal = useDocumentStore((s) => s.setShowSpellcheckModal);
  const editorViewMode = useDocumentStore((s) => s.editorViewMode);
  const { items, scanning, selectedId, select, fidelityActions, canvasActions } = useProofStore();
  const actions = editorViewMode === 'docx-fidelity' ? fidelityActions : canvasActions;

  const [suggestions, setSuggestions] = useState<Record<string, string>>({});
  const [alternatives, setAlternatives] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // Al abrir en el editor de lienzo se refresca la revisión con sugerencias; el lienzo nativo ya escanea solo.
  useEffect(() => {
    if (editorViewMode === 'canvas') void spellcheckService.runSpellcheckAsync({ withSuggestions: true });
  }, [editorViewMode]);

  const index = Math.max(0, items.findIndex((i) => i.id === selectedId));
  const current: ProofItem | undefined = items[index];
  const spellingCount = useMemo(() => items.filter((i) => i.kind === 'spelling').length, [items]);
  const grammarCount = items.length - spellingCount;

  // La sugerencia real se pide bajo demanda (calcularla para todo el documento sería lento).
  const currentId = current?.id;
  useEffect(() => {
    if (!current || !actions) return;
    if (suggestions[current.id] !== undefined) return;
    let cancelled = false;
    void actions.resolveSuggestion(current).then((sug) => {
      if (!cancelled) setSuggestions((prev) => ({ ...prev, [current.id]: sug }));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId, actions]);

  // Otras palabras posibles (varios contextos de la palabra), también bajo demanda.
  useEffect(() => {
    if (!current || current.kind !== 'spelling' || alternatives[current.id] !== undefined) return;
    let cancelled = false;
    void spellcheckService.suggestMany(current.word).then((list) => {
      if (!cancelled) setAlternatives((prev) => ({ ...prev, [current.id]: list }));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  const suggestion = current ? suggestions[current.id] ?? (current.suggestion !== current.word ? current.suggestion : '') : '';
  const resolving = Boolean(current) && suggestion === '' && suggestions[current!.id] === undefined;
  const hasSuggestion = suggestion !== '' && suggestion !== current?.word;

  const goToIndex = (next: number) => {
    if (items.length === 0) return;
    const target = items[(next + items.length) % items.length];
    select(target.id);
    void actions?.goTo(target);
  };

  /** Ejecuta una acción y deja seleccionada la siguiente observación (como Word). */
  const run = async (fn: (item: ProofItem) => Promise<void> | void) => {
    if (!current || !actions || busy) return;
    const keepIndex = index;
    setBusy(true);
    try {
      await fn(current);
    } finally {
      setBusy(false);
    }
    const after = useProofStore.getState().items;
    if (after.length > 0) {
      const target = after[Math.min(keepIndex, after.length - 1)];
      select(target.id);
      void actions.goTo(target);
    }
  };

  const isGrammar = current?.kind === 'grammar';
  const markColor = isGrammar ? 'text-[#4F8CFF]' : 'text-[#F5546B]';
  const markBg = isGrammar ? 'bg-[#4F8CFF]' : 'bg-[#F5546B]';

  const actionBtn =
    'h-8 px-2 rounded-[2px] border border-[var(--looma-hairline-strong)] bg-[var(--looma-surface)] text-[var(--looma-text)] font-mono text-[10px] uppercase tracking-[0.08em] hover:border-[var(--looma-accent-border)] hover:bg-[var(--looma-surface-hover)] hover:text-[var(--looma-accent)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer';

  return (
    <aside
      editor-component="menu"
      data-tour="spellcheck-panel"
      className="absolute inset-y-0 right-0 lg:static w-[22rem] max-w-[92vw] shrink-0 bg-[var(--looma-rail)] text-[var(--looma-text)] border-l border-[var(--looma-hairline)] flex flex-col h-full select-none z-30 lg:z-10 shadow-[-12px_0_40px_rgba(0,0,0,0.45)] lg:shadow-none animate-panel-right"
    >
      {/* Cabecera técnica */}
      <div className="h-9 px-3 bg-[var(--looma-chrome)] border-b border-[var(--looma-hairline)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span aria-hidden="true" className="w-1.5 h-1.5 bg-[var(--looma-accent)]" />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--looma-muted-strong)]">
            Ortografía
          </span>
          <span className="font-mono text-[10px] text-[var(--looma-muted)] tabular-nums">
            {items.length === 0 ? '00' : `${String(items.length).padStart(2, '0')}`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowSpellcheckModal(false)}
          title="Cerrar panel"
          className="h-6 w-6 rounded-[2px] flex items-center justify-center text-[var(--looma-muted)] hover:text-[var(--looma-text)] hover:bg-[var(--looma-surface-hover)] transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Barra de progreso del escaneo en segundo plano */}
      <div className="h-px bg-[var(--looma-hairline)] relative overflow-hidden shrink-0">
        {scanning && <span className="absolute inset-y-0 left-0 w-1/3 bg-[var(--looma-accent)] animate-[looma-scan_1.1s_linear_infinite]" />}
      </div>

      {!current ? (
        <div className="flex-1 flex flex-col items-start justify-start p-5 gap-3">
          <CheckCircle weight="duotone" className="w-6 h-6 text-[var(--looma-emerald)]" />
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--looma-muted-strong)]">
            {scanning ? 'Revisando el documento…' : 'Sin observaciones'}
          </p>
          <p className="text-[11.5px] leading-relaxed text-[var(--looma-muted)]">
            {scanning
              ? 'Las páginas se revisan en segundo plano; las observaciones irán apareciendo aquí.'
              : 'No se encontraron errores de ortografía ni sugerencias de redacción en este documento.'}
          </p>
        </div>
      ) : (
        <>
          {/* Observación actual */}
          <div className="p-3 border-b border-[var(--looma-hairline)] space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className={`w-1.5 h-1.5 ${markBg}`} />
                <span className={`font-mono text-[9.5px] uppercase tracking-[0.14em] ${markColor}`}>
                  {isGrammar ? 'Gramática y estilo' : 'Ortografía'}
                </span>
              </div>
              <div className="flex items-center gap-0.5">
                <span className="font-mono text-[10px] text-[var(--looma-muted)] tabular-nums mr-1">
                  {String(index + 1).padStart(2, '0')}/{String(items.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => goToIndex(index - 1)}
                  title="Anterior"
                  className="h-6 w-6 rounded-[2px] flex items-center justify-center text-[var(--looma-muted)] hover:text-[var(--looma-text)] hover:bg-[var(--looma-surface-hover)] cursor-pointer"
                >
                  <CaretUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => goToIndex(index + 1)}
                  title="Siguiente"
                  className="h-6 w-6 rounded-[2px] flex items-center justify-center text-[var(--looma-muted)] hover:text-[var(--looma-text)] hover:bg-[var(--looma-surface-hover)] cursor-pointer"
                >
                  <CaretDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <div className={`font-mono text-[15px] font-semibold ${markColor} break-words`}>{current.word}</div>
              <p className="mt-1 text-[11.5px] leading-snug text-[var(--looma-muted)]">{current.reason}</p>
            </div>

            {/* Sugerencia */}
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--looma-muted)] mb-1.5">
                Sugerencia
              </div>
              {resolving ? (
                <div className="h-9 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] flex items-center px-3">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--looma-muted)] animate-pulse">
                    Buscando…
                  </span>
                </div>
              ) : hasSuggestion ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run((i) => actions!.change(i, suggestion))}
                  className="w-full h-9 px-3 flex items-center justify-between border border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)] hover:brightness-125 transition disabled:opacity-50 cursor-pointer"
                >
                  <span className="font-mono text-[13px] font-semibold truncate">{suggestion}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] opacity-80">Cambiar ↵</span>
                </button>
              ) : (
                <div className="h-9 border border-dashed border-[var(--looma-hairline-strong)] flex items-center px-3">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--looma-muted)]">
                    Sin sugerencias
                  </span>
                </div>
              )}
              {current.kind === 'spelling' && (() => {
                const others = (alternatives[current.id] ?? []).filter((a) => a !== suggestion);
                return others.length > 0 ? (
                  <div className="mt-2">
                    <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--looma-muted)] mb-1">
                      Otras opciones
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {others.map((alt) => (
                        <button
                          key={alt}
                          type="button"
                          disabled={busy}
                          onClick={() => void run((i) => actions!.change(i, alt))}
                          className="px-2 py-1 border border-[var(--looma-hairline-strong)] text-[12px] hover:border-[var(--looma-accent)] hover:text-[var(--looma-accent)] disabled:opacity-50 cursor-pointer"
                        >
                          {alt}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null;
              })()}
            </div>

            {/* Acciones */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={busy || !hasSuggestion}
                onClick={() => void run((i) => actions!.changeAll(i, suggestion))}
                className={actionBtn}
              >
                Cambiar todas
              </button>
              <button type="button" disabled={busy} onClick={() => void run((i) => actions!.ignoreOnce(i))} className={actionBtn}>
                Omitir una vez
              </button>
              <button type="button" disabled={busy} onClick={() => void run((i) => actions!.ignoreAll(i))} className={actionBtn}>
                Omitir todas
              </button>
              <button
                type="button"
                disabled={busy || isGrammar}
                onClick={() => void run((i) => actions!.addToDictionary(i))}
                className={`${actionBtn} flex items-center justify-center gap-1`}
              >
                <Plus className="w-3 h-3" />
                Diccionario
              </button>
            </div>
          </div>

          {/* Lista completa */}
          <div className="px-3 h-7 flex items-center justify-between border-b border-[var(--looma-hairline)] shrink-0 bg-[var(--looma-bg)]">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--looma-muted)]">
              Todas las observaciones
            </span>
            <span className="font-mono text-[9.5px] text-[var(--looma-muted)] tabular-nums">
              {spellingCount} ORT{grammarCount > 0 ? ` · ${grammarCount} GRAM` : ''}
              {scanning ? ' · …' : ''}
            </span>
          </div>
          <div ref={listRef} className="flex-1 overflow-y-auto py-1">
            {items.map((item, i) => {
              const active = item.id === current.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-active={active}
                  onClick={() => {
                    select(item.id);
                    void actions?.goTo(item);
                  }}
                  className={`w-full text-left h-8 pl-3 pr-3 border-l-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--looma-accent)] bg-[var(--looma-accent-soft)]'
                      : 'border-transparent hover:bg-[var(--looma-surface-hover)] hover:border-[var(--looma-hairline-strong)]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[9.5px] text-[var(--looma-muted)] tabular-nums shrink-0">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-1.5 h-1.5 shrink-0 ${item.kind === 'grammar' ? 'bg-[#4F8CFF]' : 'bg-[#F5546B]'}`}
                    />
                    <span className="truncate text-[11.5px] text-[var(--looma-text)]">{item.word}</span>
                  </span>
                  {editorViewMode === 'docx-fidelity' && (
                    <span className="font-mono text-[9.5px] text-[var(--looma-muted)] tabular-nums shrink-0">
                      P.{String(item.pageIndex + 1).padStart(2, '0')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
      {AI_ENABLED && (
        <>
          <SynonymSearch />
          <OnlineSpellingOption />
        </>
      )}
    </aside>
  );
};
