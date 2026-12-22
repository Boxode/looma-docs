import { ElementType } from '@hufe921/canvas-editor';
import { getEditorInstance } from '@/modules/editor/core/editorRef';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { UiLanguage } from '@/shared/i18n/translations';

export interface PunctuationSuggestion {
  id: string;
  /** Clave semántica estable (palabra previa + conector) para no repetir jamás en la misma zona */
  zoneKey: string;
  mark: ',' | ';' | '.';
  kind: 'comma' | 'semicolon' | 'period-inline' | 'period-end';
  /** Palabra exacta en el lienzo al final de la cual se coloca la puntuación */
  anchorWord: string;
  anchorStartIndex: number;
  anchorEndIndex: number;
  capitalizeAnchor: boolean;
  wordCountInSpan: number;
  previewBefore: string;
  previewAfter: string;
  explanation: string;
}

const COMMA_CONNECTORS_ES = new Set([
  'pero',
  'aunque',
  'sino',
  'porque',
  'mientras',
  'cuando',
  'donde',
  'puesto',
  'aun',
  'ante',
  'según',
  'segun',
  'mediante',
  'durante',
  'debido',
  'incluso',
  'excepto',
  'salvo',
]);

const TWO_WORD_COMMA_PHRASES_ES = [
  'y que',
  'y por',
  'y en',
  'y con',
  'y para',
  'de alguna',
  'por lo',
  'de modo',
  'de manera',
  'sin embargo',
  'es decir',
  'o sea',
  'en cambio',
  'por otro',
  'a pesar',
  'así como',
  'asi como',
  'por ende',
];

const TWO_WORD_COMMA_PHRASES_EN = [
  'and that',
  'so that',
  'in order',
  'as well',
  'for example',
  'in addition',
  'even though',
];

const SEMICOLON_OR_PERIOD_CONNECTORS_ES = new Set([
  'además',
  'ademas',
  'también',
  'tambien',
  'embargo',
  'obstante',
  'entonces',
  'finalmente',
  'después',
  'despues',
  'luego',
  'asimismo',
  'así',
  'asi',
]);

const COMMA_CONNECTORS_EN = new Set([
  'but',
  'although',
  'because',
  'while',
  'whereas',
  'since',
  'unless',
  'though',
]);

const SEMICOLON_OR_PERIOD_CONNECTORS_EN = new Set([
  'however',
  'therefore',
  'moreover',
  'furthermore',
  'finally',
  'meanwhile',
  'additionally',
  'consequently',
]);

function capitalizeFirst(word: string): string {
  if (!word) return word;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Comprueba en el texto real del editor si ya existe un signo de puntuación
 * inmediatamente después de `anchorEndIndex` para evitar duplicar signos jamás.
 */
function hasTrailingPunctuationAt(mainElements: { value?: string }[], anchorEndIndex: number): boolean {
  // Construir mapa lineal de caracteres del main (canvas-editor indexa 1 elemento = 1 char en texto plano)
  let linearIdx = 0;
  for (const el of mainElements) {
    if (typeof el.value !== 'string') {
      linearIdx += 1;
      continue;
    }
    const len = el.value.length;
    if (anchorEndIndex + 1 >= linearIdx && anchorEndIndex + 1 < linearIdx + len) {
      const nextChar = el.value[anchorEndIndex + 1 - linearIdx];
      if (/^[,.;:!?]$/.test(nextChar)) return true;
      return false;
    }
    linearIdx += len;
  }
  return false;
}

/**
 * Analizador coherente de puntuación y oraciones extensas (ES/EN):
 * - Cuenta palabras consecutivas SIN NINGUNA PAUSA (, ; . : ! ?).
 * - Si un tramo supera 14 palabras sin ninguna pausa, propone insertar coma/punto y coma/punto
 *   antes de un conector discursivo natural.
 * - Si ya hay puntuación en esa zona o el usuario ya aceptó/descartó esa zona, jamás la repite.
 */
export function analyzePunctuationCoherence(
  lang: UiLanguage,
  handledKeys?: Set<string>
): PunctuationSuggestion | null {
  const editor = getEditorInstance();
  if (!editor) return null;

  const isEn = lang === 'en';
  const textPayload = editor.command.getText();
  const mainText = textPayload?.main ?? '';
  if (mainText.trim().length < 70) return null;

  const wordList = (editor.command.getSpellcheckWordList() || []).filter(
    (w) => w.tableId === undefined
  );
  if (wordList.length < 14) return null;

  const mainElements = editor.command.getValue()?.data?.main || [];
  const paragraphs = mainText.split('\n');

  for (const rawPara of paragraphs) {
    const para = rawPara.trim();
    if (para.length < 65) continue;

    // 1. Dividir por CUALQUIER signo de pausa (, . ! ? ; :) para medir tramos reales sin pausa
    const segments = para.split(/([,.!?;:])/);
    for (const seg of segments) {
      const trimmed = seg.trim();
      if (!trimmed || /^[,.!?;:]$/.test(trimmed)) continue;

      const tokens = trimmed.split(/\s+/).filter(Boolean);
      // Solo sugerir si hay un tramo realmente extenso (>= 14 palabras) sin ninguna pausa
      if (tokens.length < 14) continue;

      const minIdx = Math.max(4, Math.floor(tokens.length * 0.25));
      const maxIdx = Math.min(tokens.length - 3, Math.ceil(tokens.length * 0.8));

      for (let i = minIdx; i <= maxIdx; i++) {
        const clean = tokens[i].toLowerCase().replace(/^[^a-záéíóúüñ]+|[^a-záéíóúüñ]+$/gi, '');
        const nextClean = (tokens[i + 1] || '')
          .toLowerCase()
          .replace(/^[^a-záéíóúüñ]+|[^a-záéíóúüñ]+$/gi, '');
        const pair = `${clean} ${nextClean}`;
        const prevToken = tokens[i - 1] || '';

        // Si ya tiene puntuación al final de la palabra previa, omitir
        if (/[,.;:!?]$/.test(prevToken)) continue;

        const isPairConn =
          TWO_WORD_COMMA_PHRASES_ES.includes(pair) || TWO_WORD_COMMA_PHRASES_EN.includes(pair);
        const isCommaConn =
          isPairConn || COMMA_CONNECTORS_ES.has(clean) || COMMA_CONNECTORS_EN.has(clean);
        const isStrongConn =
          SEMICOLON_OR_PERIOD_CONNECTORS_ES.has(clean) ||
          SEMICOLON_OR_PERIOD_CONNECTORS_EN.has(clean);

        if (!isCommaConn && !isStrongConn) continue;

        const prevClean = prevToken.replace(/^[^a-záéíóúüñ0-9]+|[^a-záéíóúüñ0-9]+$/gi, '');
        if (!prevClean) continue;

        // Encontrar el par exacto [prevClean, clean] consecutivo en wordList
        let anchorMatch: (typeof wordList)[number] | undefined;
        for (let wIdx = 0; wIdx < wordList.length - 1; wIdx++) {
          const cur = wordList[wIdx];
          const nxt = wordList[wIdx + 1];
          if (
            cur.word.toLowerCase() === prevClean.toLowerCase() &&
            nxt.word.toLowerCase() === clean
          ) {
            anchorMatch = cur;
            break;
          }
        }
        if (!anchorMatch) continue;

        // Verificar en el canvas real que no haya ya puntuación justo después del ancla
        if (hasTrailingPunctuationAt(mainElements, anchorMatch.endIndex)) continue;

        let mark: ',' | ';' | '.' = ',';
        let kind: PunctuationSuggestion['kind'] = 'comma';
        let capitalizeAnchor = false;

        if (isStrongConn && tokens.length >= 24) {
          mark = '.';
          kind = 'period-inline';
          capitalizeAnchor = true;
        } else if (isStrongConn) {
          mark = ';';
          kind = 'semicolon';
        }

        const zoneKey = `zone_${prevClean.toLowerCase()}_${clean}`;
        const id = `punct_${anchorMatch.startIndex}_${mark}`;
        if (handledKeys?.has(id) || handledKeys?.has(zoneKey)) continue;

        const nextWord = tokens[i];
        const snippetBefore = tokens.slice(Math.max(0, i - 3), i).join(' ');
        const snippetAfter = tokens.slice(i, Math.min(tokens.length, i + 4)).join(' ');

        const explanation = isEn
          ? kind === 'period-inline'
            ? `Long sentence (${tokens.length} words without a pause). Splitting with a period before "${nextWord}" keeps the idea clear.`
            : kind === 'semicolon'
            ? `Extended clause (${tokens.length} words). A semicolon before "${nextWord}" separates both ideas cleanly.`
            : `Long clause (${tokens.length} words without a pause). Adding a comma before "${nextWord}" improves rhythm and clarity.`
          : kind === 'period-inline'
          ? `Oración muy extensa (${tokens.length} palabras sin pausa). Colocar punto y seguido antes de «${nextWord}» divide la idea con coherencia.`
          : kind === 'semicolon'
          ? `Cláusula larga (${tokens.length} palabras sin pausa). Un punto y coma antes de «${nextWord}» separa ambas ideas con claridad.`
          : `Texto extenso (${tokens.length} palabras sin pausa). Colocar una coma antes de «${nextWord}» mejora la lectura y coherencia.`;

        return {
          id,
          zoneKey,
          mark,
          kind,
          anchorWord: anchorMatch.word,
          anchorStartIndex: anchorMatch.startIndex,
          anchorEndIndex: anchorMatch.endIndex,
          capitalizeAnchor,
          wordCountInSpan: tokens.length,
          previewBefore: `…${snippetBefore}`,
          previewAfter: capitalizeAnchor
            ? `${capitalizeFirst(nextWord)} ${tokens.slice(i + 1, i + 4).join(' ')}…`
            : `${snippetAfter}…`,
          explanation,
        };
      }
    }

    // 2. Verificar si un párrafo sustancial (>= 16 palabras) termina sin signo de cierre
    const paraWords = para.split(/\s+/).filter(Boolean);
    if (paraWords.length >= 16 && !/[.!?:»")\]…]$/.test(para)) {
      const lastToken = paraWords[paraWords.length - 1].replace(/[^a-záéíóúüñ0-9]+$/gi, '');
      const lastWordObj = [...wordList]
        .reverse()
        .find((w) => w.word.toLowerCase() === lastToken.toLowerCase());

      if (lastWordObj && !hasTrailingPunctuationAt(mainElements, lastWordObj.endIndex)) {
        const zoneKey = `zone_end_${lastWordObj.word.toLowerCase()}`;
        const id = `punct_end_${lastWordObj.endIndex}`;
        if (handledKeys?.has(id) || handledKeys?.has(zoneKey)) continue;

        return {
          id,
          zoneKey,
          mark: '.',
          kind: 'period-end',
          anchorWord: lastWordObj.word,
          anchorStartIndex: lastWordObj.startIndex,
          anchorEndIndex: lastWordObj.endIndex,
          capitalizeAnchor: false,
          wordCountInSpan: paraWords.length,
          previewBefore: `…${paraWords.slice(-4).join(' ')}`,
          previewAfter: '',
          explanation: isEn
            ? `This paragraph (${paraWords.length} words) has no closing period. Add a final period to complete the thought cleanly.`
            : `Este párrafo (${paraWords.length} palabras) no tiene punto final. Agrega un punto para cerrar la idea con claridad.`,
        };
      }
    }
  }

  return null;
}

/**
 * Inserta la coma, punto y coma o punto sugerido UNA sola vez al final de la palabra ancla.
 */
export function applyPunctuationSuggestion(suggestion: PunctuationSuggestion): boolean {
  const editor = getEditorInstance();
  if (!editor) return false;

  try {
    const mainElements = editor.command.getValue()?.data?.main || [];
    // Protección final: si ya existe puntuación en ese índice, no volver a insertar
    if (hasTrailingPunctuationAt(mainElements, suggestion.anchorEndIndex)) {
      return false;
    }

    const fmt = useDocumentStore.getState().formatting;
    editor.command.executeSetRange(suggestion.anchorEndIndex, suggestion.anchorEndIndex);
    editor.command.executeInsertElementList([
      {
        type: ElementType.TEXT,
        value: suggestion.mark,
        font: fmt.fontFamily || 'Arial',
        size: fmt.fontSize || 12,
        color: fmt.color || '#000000',
        bold: fmt.bold,
        italic: fmt.italic,
      },
    ]);
    return true;
  } catch {
    return false;
  }
}
