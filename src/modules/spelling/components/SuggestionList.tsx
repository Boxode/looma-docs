import React, { useEffect, useState } from 'react';
import { getOnlineSettings } from '../services/onlineSpelling';
import { spellcheckService } from '../services/spellcheckService';

interface SuggestionListProps {
  word: string;
  /** Sugerencia ya conocida (se muestra primero). Si es igual a la palabra, aún no se calculó. */
  primary?: string;
  /** Palabra anterior, para que las sugerencias concuerden con el contexto. */
  prev?: string;
  /** Color del tachado de la palabra original. */
  accentClass?: string;
  onPick: (suggestion: string) => void;
  compact?: boolean;
}

/** Lista de palabras sugeridas (varias, de más a menos probable) para una palabra mal escrita. */
export const SuggestionList: React.FC<SuggestionListProps> = ({ word, primary, prev, accentClass = 'text-[#DC2626]', onPick, compact }) => {
  const [list, setList] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setList(null);
    void spellcheckService.suggestMany(word, prev).then((r) => {
      if (!cancelled) setList(r);
    });
    return () => {
      cancelled = true;
    };
  }, [word, prev]);

  const known = primary && primary !== word ? [primary] : [];
  // Con sugerencias en línea activas, manda el orden de la lista recibida.
  const ordered = getOnlineSettings().enabled ? [...(list ?? []), ...known] : [...known, ...(list ?? [])];
  const merged = [...new Set(ordered)].slice(0, 6);

  return (
    <div className="space-y-1" data-testid="suggestion-list">
      <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--looma-muted)]">
        <span className={`line-through ${accentClass}`}>{word}</span>
        <span>→ ¿Quisiste decir…?</span>
      </div>
      {merged.length === 0 ? (
        <div className="px-2 py-1.5 text-[11px] text-[var(--looma-muted)] border border-dashed border-[var(--looma-hairline)]">
          {list === null ? 'Buscando sugerencias…' : 'Sin sugerencias: revisa la escritura o agrégala al diccionario.'}
        </div>
      ) : (
        <div className="flex flex-col">
          {merged.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => onPick(s)}
              className={`w-full text-left px-2.5 ${compact ? 'py-1' : 'py-1.5'} text-[12.5px] cursor-pointer transition-colors ${
                i === 0
                  ? 'border border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)] font-semibold hover:brightness-110'
                  : 'border border-transparent hover:bg-[var(--looma-surface-hover)] hover:border-[var(--looma-hairline)]'
              }`}
            >
              {s}
            </button>
          ))}
          {list === null && <div className="px-2.5 py-1 text-[10px] text-[var(--looma-muted)]">Buscando más opciones…</div>}
        </div>
      )}
    </div>
  );
};
