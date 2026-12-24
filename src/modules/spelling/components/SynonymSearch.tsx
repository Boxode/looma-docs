import React, { useState } from 'react';
import { getEditorInstance } from '@/modules/editor/core/editorRef';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { languageCode } from '../services/languageCode';
import { findSynonyms, openSource, type SynonymResult } from '../services/synonyms';

const selectedText = () => getEditorInstance()?.command.getRangeText().trim() ?? '';

/** Buscador de sinónimos al pie del panel de ortografía. */
export const SynonymSearch: React.FC = () => {
  const [word, setWord] = useState('');
  const [result, setResult] = useState<SynonymResult | null>(null);
  const [status, setStatus] = useState('');

  const search = async () => {
    const asked = word.trim() || selectedText();
    if (!asked) return setStatus('Escribe o selecciona una palabra.');
    setWord(asked);
    setResult(null);
    setStatus('Buscando…');
    try {
      const english = languageCode(useDocumentStore.getState().metadata.currentLanguage).startsWith('en');
      const found = await findSynonyms(asked, english);
      setResult(found);
      setStatus(found.meanings.length ? '' : 'No se encontraron sinónimos.');
    } catch (err) {
      setStatus((err as Error).message);
    }
  };

  /** Reemplaza la selección si es la palabra buscada; si no, copia el sinónimo. */
  const pick = async (synonym: string) => {
    const editor = getEditorInstance();
    if (editor && useDocumentStore.getState().editorViewMode === 'canvas' && selectedText().toLowerCase() === word.trim().toLowerCase()) {
      editor.command.executeInsertElementList([{ value: synonym }]);
      return;
    }
    await navigator.clipboard.writeText(synonym);
    setStatus(`«${synonym}» copiado al portapapeles.`);
  };

  return (
    <div className="shrink-0 border-t border-[var(--looma-hairline)] px-3 py-2 space-y-1.5">
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <input
          aria-label="Palabra para buscar sinónimos"
          placeholder="Sinónimos de…"
          value={word}
          onChange={(e) => setWord(e.target.value)}
          className="flex-1 min-w-0 h-7 px-2 text-[11.5px] bg-[var(--looma-surface)] border border-[var(--looma-hairline-strong)] rounded-[2px]"
        />
        <button type="submit" className="h-7 px-2 text-[11px] border border-[var(--looma-hairline-strong)] rounded-[2px] cursor-pointer">
          Buscar
        </button>
      </form>
      <p className="text-[10px] text-[var(--looma-muted)]" role="status">
        {status || 'La palabra buscada se envía a Wikcionario (español) o FreeDictionaryAPI.com (inglés).'}
      </p>
      {result && result.meanings.length > 0 && (
        <div className="max-h-40 overflow-y-auto space-y-1.5">
          {result.meanings.map((meaning, i) => (
            <div key={i} className="flex flex-wrap gap-1">
              {meaning.kind && <span className="w-full text-[10px] text-[var(--looma-muted)]">{meaning.kind}</span>}
              {meaning.words.map((synonym) => (
                <button
                  key={synonym}
                  type="button"
                  onClick={() => void pick(synonym)}
                  className="px-1.5 py-0.5 text-[11.5px] border border-[var(--looma-hairline-strong)] hover:border-[var(--looma-accent)] cursor-pointer"
                >
                  {synonym}
                </button>
              ))}
            </div>
          ))}
          {result.source.includes('//en.') && (
            <button type="button" onClick={() => void openSource('https://freedictionaryapi.com')} className="block text-[10px] underline text-[var(--looma-muted)] cursor-pointer">
              Servicio: FreeDictionaryAPI.com
            </button>
          )}
          <button type="button" onClick={() => void openSource(result.source)} className="text-[10px] underline text-[var(--looma-muted)] cursor-pointer">
            Fuente: Wiktionary (CC BY-SA 4.0){result.source.includes('//en.') ? ' vía FreeDictionaryAPI.com' : ''}
          </button>
        </div>
      )}
    </div>
  );
};
