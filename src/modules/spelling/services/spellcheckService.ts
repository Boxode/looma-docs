import { ElementType } from '@hufe921/canvas-editor';
import { getEditorInstance } from '@/modules/editor/core/editorRef';
import { nativeCompute } from '@/shared/native/nativeCompute';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useProofStore, ProofActions, ProofItem } from '../store/useProofStore';
import { lookupWordCorrection } from './dictionary';
import { onlineSuggestions } from './onlineSpelling';
import { beginSpellPass, checkWithDictionaries, dictionariesReady, loadDictionaries, suggestMany, suggestNow } from './dictionaryEngine';

const DICTIONARY_REASON = 'Palabra no encontrada en el diccionario (español/inglés).';

function matchCaseOf(original: string, suggestion: string): string {
  if (original.length > 1 && original === original.toUpperCase()) return suggestion.toUpperCase();
  if (original[0] && original[0] === original[0].toUpperCase()) {
    return suggestion.charAt(0).toUpperCase() + suggestion.slice(1);
  }
  return suggestion;
}

export interface SpellcheckIssue {
  id: string;
  word: string;
  suggestion: string;
  reason: string;
  startIndex: number;
  endIndex: number;
  tableId?: string;
  tableIndex?: number;
  trIndex?: number;
  tdIndex?: number;
}

const ignoredWords = new Set<string>();
let cachedIssues: SpellcheckIssue[] = [];
let spellRunning = false;
let spellRerun = false;
let spellWantSuggest = false;

function takeSuggestLimit(): number {
  const limit = spellWantSuggest ? 5 : 0;
  spellWantSuggest = false;
  return limit;
}

function toCanvasSpellRanges(issues: SpellcheckIssue[]) {
  return issues.map((issue) => {
    const base: {
      startIndex: number;
      endIndex: number;
      tableId?: string;
      tableIndex?: number;
      trIndex?: number;
      tdIndex?: number;
    } = {
      startIndex: issue.startIndex,
      endIndex: issue.endIndex,
    };
    if (
      typeof issue.tableId === 'string' &&
      typeof issue.tableIndex === 'number' &&
      typeof issue.trIndex === 'number' &&
      typeof issue.tdIndex === 'number'
    ) {
      base.tableId = issue.tableId;
      base.tableIndex = issue.tableIndex;
      base.trIndex = issue.trIndex;
      base.tdIndex = issue.tdIndex;
    }
    return base;
  });
}

const DICTIONARY_MARKER = 'Palabra no encontrada';

/** Observaciones omitidas "una vez" (clave: posición + palabra; se pierde si el texto se desplaza). */
const ignoredOnce = new Set<string>();

function issueId(i: SpellcheckIssue): string {
  return `${i.startIndex}_${i.endIndex}_${i.word}`;
}

/** Publica la lista al panel lateral y a la barra de estado (solo cuando el editor de lienzo está activo). */
function publishIssues(): void {
  if (useDocumentStore.getState().editorViewMode !== 'canvas') return;
  const items: ProofItem[] = cachedIssues.map((i) => ({
    id: issueId(i),
    word: i.word,
    suggestion: i.suggestion,
    reason: i.reason,
    kind: 'spelling',
    pageIndex: 0,
    x: i.startIndex,
    y: 0,
  }));
  useProofStore.getState().setItems(items, false);
}

/** ¿La sugerencia es solo el marcador (la propia palabra), pendiente de calcular? */
function isPlaceholder(issue: SpellcheckIssue): boolean {
  return issue.reason.startsWith(DICTIONARY_MARKER) && issue.suggestion === issue.word;
}

/** Pide a Rust (en paralelo, fuera del hilo de UI) las sugerencias reales de las primeras `limit` palabras. */
async function resolvePlaceholders(issues: SpellcheckIssue[], limit: number): Promise<void> {
  const todo = issues.filter(isPlaceholder).slice(0, limit);
  await Promise.all(
    todo.map(async (issue) => {
      const sug = await nativeCompute.suggestWord(issue.word);
      if (sug) issue.suggestion = sug;
    })
  );
}

export const spellcheckService = {
  /** Varias palabras sugeridas (más probable primero). Rust en la app de escritorio; JS en el navegador. */
  async suggestMany(word: string, prev?: string): Promise<string[]> {
    const local = async () => {
      const native = await nativeCompute.suggestWords(word, prev);
      if (native) return native;
      await loadDictionaries();
      return suggestMany(word, prev);
    };
    const language = useDocumentStore.getState().metadata.currentLanguage;
    const [online, internal] = await Promise.all([onlineSuggestions(word, prev, language), local()]);
    if (online.length === 0) return internal;
    return [...new Set([...online, ...internal])].slice(0, 6);
  },

  /** Garantiza que la incidencia tenga una sugerencia real antes de corregirla. */
  async ensureSuggestion(issue: SpellcheckIssue): Promise<SpellcheckIssue> {
    if (!isPlaceholder(issue)) return issue;
    const native = await nativeCompute.suggestWord(issue.word);
    const suggestion = native ?? suggestNow(issue.word);
    issue.suggestion = suggestion;
    return issue;
  },

  /**
   * Versión asíncrona ultrarrápida: delega el análisis ortográfico a Rust nativo (spawn_blocking)
   * cuando corre en Tauri, con fallback transparente en navegador, y dibuja la rayita roja en vivo.
   */
  async runSpellcheckAsync(opts: { withSuggestions?: boolean } = {}): Promise<SpellcheckIssue[]> {
    // Una sola revisión a la vez: si llega otra mientras corre, se encadena una única repetición al final.
    if (opts.withSuggestions) spellWantSuggest = true;
    if (spellRunning) {
      spellRerun = true;
      return cachedIssues;
    }
    spellRunning = true;
    try {
      let result = await this.runSpellcheckOnce(takeSuggestLimit());
      while (spellRerun) {
        spellRerun = false;
        result = await this.runSpellcheckOnce(takeSuggestLimit());
      }
      return result;
    } finally {
      spellRunning = false;
    }
  },

  async runSpellcheckOnce(suggestionLimit = 0): Promise<SpellcheckIssue[]> {
    const wantSuggestions = suggestionLimit > 0;
    const editor = getEditorInstance();
    if (!editor) return [];

    const wordList = editor.command.getSpellcheckWordList() || [];
    const nativeIssues = await nativeCompute.spellcheckWords(
      wordList.map((item) => ({
        word: item.word,
        startIndex: item.startIndex,
        endIndex: item.endIndex,
        tableId: item.tableId,
        tableIndex: item.tableIndex,
        trIndex: item.trIndex,
        tdIndex: item.tdIndex,
      })),
      Array.from(ignoredWords)
    );

    if (nativeIssues !== null) {
      if (wantSuggestions) await resolvePlaceholders(nativeIssues, 12);
      cachedIssues = nativeIssues.filter((i) => !ignoredOnce.has(issueId(i)));
      publishIssues();
      editor.command.executeSetSpellcheckRangeList(toCanvasSpellRanges(cachedIssues));
      return cachedIssues;
    }

    await loadDictionaries();
    return this.runSpellcheck(suggestionLimit);
  },

  /**
   * Autocorrección instantánea de acentos inequívocos al presionar Espacio (estilo Word):
   * Conserva fuente, tamaño, color y capitalización sin duplicar caracteres.
   */
  tryAutoCorrectBeforeCursor(): boolean {
    const editor = getEditorInstance();
    if (!editor) return false;

    const range = editor.command.getRange();
    if (!range || range.startIndex !== range.endIndex || range.startIndex < 2) {
      return false;
    }

    const cursorIndex = range.startIndex;
    const wordList = editor.command.getSpellcheckWordList() || [];

    const target = wordList.find(
      (w) =>
        w.tableId === undefined &&
        (w.endIndex === cursorIndex || w.endIndex === cursorIndex - 1)
    );
    if (!target) return false;

    const fix = lookupWordCorrection(target.word, ignoredWords);
    if (!fix || !fix.autoAccent || fix.suggestion === target.word) return false;

    const fmt = useDocumentStore.getState().formatting;
    editor.command.executeSetRange(Math.max(0, target.startIndex - 1), target.endIndex);
    editor.command.executeInsertElementList([
      {
        type: ElementType.TEXT,
        value: fix.suggestion,
        font: fmt.fontFamily || 'Arial',
        size: fmt.fontSize || 12,
        color: fmt.color || '#000000',
        bold: fmt.bold,
        italic: fmt.italic,
      },
    ]);

    return true;
  },

  getCachedIssues(): SpellcheckIssue[] {
    return cachedIssues;
  },

  findIssueAtIndex(index: number): SpellcheckIssue | null {
    for (const issue of cachedIssues) {
      if (index >= issue.startIndex && index <= issue.endIndex) {
        return issue;
      }
    }
    return null;
  },

  runSpellcheck(suggestionLimit = 0): SpellcheckIssue[] {
    const editor = getEditorInstance();
    if (!editor) return [];

    const wordList = editor.command.getSpellcheckWordList() || [];
    const issues: SpellcheckIssue[] = [];

    if (!dictionariesReady()) void loadDictionaries();
    beginSpellPass(suggestionLimit);

    for (const item of wordList) {
      const lower = item.word.trim().toLowerCase();
      if (ignoredWords.has(lower)) continue;
      const verdict = checkWithDictionaries(item.word);
      // Una palabra válida en el diccionario nunca se marca (evita falsos positivos de las reglas -sion/-cion en inglés).
      if (verdict.status === 'ok') continue;
      const fix =
        lookupWordCorrection(item.word, ignoredWords) ??
        (verdict.status === 'unknown'
          ? {
              suggestion: matchCaseOf(item.word.trim(), verdict.suggestion),
              reason: DICTIONARY_REASON,
              autoAccent: false,
            }
          : null);
      if (!fix) continue;
      issues.push({
        id: `${item.startIndex}_${item.endIndex}_${item.word.trim()}`,
        word: item.word.trim(),
        suggestion: fix.suggestion,
        reason: fix.reason,
        startIndex: item.startIndex,
        endIndex: item.endIndex,
        tableId: item.tableId,
        tableIndex: item.tableIndex,
        trIndex: item.trIndex,
        tdIndex: item.tdIndex,
      });
    }

    cachedIssues = issues.filter((i) => !ignoredOnce.has(issueId(i)));
    publishIssues();
    editor.command.executeSetSpellcheckRangeList(toCanvasSpellRanges(cachedIssues));
    return cachedIssues;
  },

  applyCorrection(issue: SpellcheckIssue): SpellcheckIssue[] {
    const editor = getEditorInstance();
    if (!editor) return [];

    const fmt = useDocumentStore.getState().formatting;
    editor.command.executeSetRange(
      Math.max(0, issue.startIndex - 1),
      issue.endIndex,
      issue.tableId,
      issue.tdIndex,
      issue.tdIndex,
      issue.trIndex,
      issue.trIndex
    );
    editor.command.executeInsertElementList([
      {
        type: ElementType.TEXT,
        value: issue.suggestion,
        font: fmt.fontFamily || 'Arial',
        size: fmt.fontSize || 12,
        color: fmt.color || '#000000',
        bold: fmt.bold,
        italic: fmt.italic,
      },
    ]);

    return this.runSpellcheck();
  },

  ignoreWord(word: string): SpellcheckIssue[] {
    ignoredWords.add(word.trim().toLowerCase());
    return this.runSpellcheck();
  },

  clearHighlights(): void {
    const editor = getEditorInstance();
    cachedIssues = [];
    publishIssues();
    editor?.command.executeSetSpellcheckRangeList([]);
  },
};

/** Acciones del panel lateral de ortografía para el editor de lienzo. */
const canvasProofActions: ProofActions = {
  async resolveSuggestion(item) {
    const issue = cachedIssues.find((i) => issueId(i) === item.id);
    if (!issue) return item.suggestion;
    return (await spellcheckService.ensureSuggestion(issue)).suggestion;
  },
  async change(item, replacement) {
    const issue = cachedIssues.find((i) => issueId(i) === item.id);
    if (issue) spellcheckService.applyCorrection({ ...issue, suggestion: replacement });
  },
  async changeAll(item, replacement) {
    const target = item.word.toLowerCase();
    for (let guard = 0; guard < 500; guard++) {
      const issue = cachedIssues.find((i) => i.word.toLowerCase() === target);
      if (!issue) break;
      spellcheckService.applyCorrection({ ...issue, suggestion: matchCaseOf(issue.word, replacement) });
    }
  },
  ignoreOnce(item) {
    ignoredOnce.add(item.id);
    spellcheckService.runSpellcheck();
  },
  async ignoreAll(item) {
    await nativeCompute.ignoreSpellWord(item.word);
    spellcheckService.ignoreWord(item.word);
  },
  async addToDictionary(item) {
    await nativeCompute.addToDictionary(item.word);
    spellcheckService.ignoreWord(item.word);
  },
  async goTo(item) {
    const editor = getEditorInstance();
    const issue = cachedIssues.find((i) => issueId(i) === item.id);
    if (!editor || !issue) return;
    editor.command.executeSetRange(
      Math.max(0, issue.startIndex - 1),
      issue.endIndex,
      issue.tableId,
      issue.tdIndex,
      issue.tdIndex,
      issue.trIndex,
      issue.trIndex
    );
  },
};
useProofStore.getState().registerActions('canvas', canvasProofActions);
