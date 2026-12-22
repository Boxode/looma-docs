import { IElement } from '@hufe921/canvas-editor';
import { nativeCompute } from '@/shared/native/nativeCompute';
import { getEditorInstance } from '@/modules/editor/core/editorRef';
import { FONT_FAMILIES } from '../fontCatalog';

const GENERIC_FONTS = new Set([
  'sans-serif',
  'serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'arial',
  'times new roman',
  'courier new',
  'georgia',
  'verdana',
  'tahoma',
  'trebuchet ms',
  'segoe ui',
  'impact',
  'comic sans ms',
  'symbol',
  'wingdings',
  'webdings',
]);

/**
 * Los documentos de Office guardan algunas fuentes asiáticas con su nombre local (p. ej. «MS 明朝»).
 * Se muestran y se buscan con su nombre latino equivalente.
 */
const FONT_ALIASES: Record<string, string> = {
  'ms 明朝': 'MS Mincho',
  'ms ゴシック': 'MS Gothic',
  'ms p明朝': 'MS PMincho',
  'ms pゴシック': 'MS PGothic',
  '游明朝': 'Yu Mincho',
  '游ゴシック': 'Yu Gothic',
  'メイリオ': 'Meiryo',
  '宋体': 'SimSun',
  '等线': 'DengXian',
  '幼圆': 'YouYuan',
  '隶书': 'LiSu',
  '华文宋体': 'STSong',
  '华文黑体': 'STHeiti',
  '华文楷体': 'STKaiti',
  '华文仿宋': 'STFangsong',
  '华文中宋': 'STZhongsong',
  '华文细黑': 'STXihei',
  '华文行楷': 'STXingkai',
  '华文隶书': 'STLiti',
  '华文新魏': 'STXinwei',
  '华文琥珀': 'STHupo',
  '华文彩云': 'STCaiyun',
  '方正舒体': 'FZShuTi',
  '方正姚体': 'FZYaoti',
  '微软正黑体': 'Microsoft JhengHei',
  '源ノ角ゴシック': 'Source Han Sans',
  'ヒラギノ角ゴ pro': 'Hiragino Kaku Gothic Pro',
  'ヒラギノ明朝 pro': 'Hiragino Mincho Pro',
  '나눔고딕': 'Nanum Gothic',
  '나눔명조': 'Nanum Myeongjo',
  '新宋体': 'NSimSun',
  '黑体': 'SimHei',
  '楷体': 'KaiTi',
  '仿宋': 'FangSong',
  '微软雅黑': 'Microsoft YaHei',
  '微軟正黑體': 'Microsoft JhengHei',
  '新細明體': 'PMingLiU',
  '細明體': 'MingLiU',
  '標楷體': 'DFKai-SB',
  '맑은 고딕': 'Malgun Gothic',
  '바탕': 'Batang',
  '굴림': 'Gulim',
  '돋움': 'Dotum',
};

function normalizeFontKey(name: string): string {
  // NFKC convierte las letras de ancho completo («ＭＳ ゴシック») a su forma normal.
  return name.normalize('NFKC').trim().replace(/^['"]|['"]$/g, '').toLowerCase();
}

/** Nombre legible (latino) de una tipografía, para mostrar en el aviso y en las búsquedas. */
export function fontDisplayName(name: string): string {
  return FONT_ALIASES[normalizeFontKey(name)] ?? name.trim().replace(/^['"]|['"]$/g, '');
}

/**
 * Compara las fuentes usadas en un documento contra las fuentes instaladas
 * en el equipo (escaneadas por Rust) + fuentes web cargadas por Looma Docs.
 * Devuelve las fuentes que NO están instaladas localmente.
 */
export async function checkDocumentFonts(usedFonts: string[]): Promise<string[]> {
  if (!usedFonts || usedFonts.length === 0) return [];

  const installedSet = new Set<string>(GENERIC_FONTS);

  // 1. Fuentes web / catálogo integrado de Looma Docs
  for (const f of FONT_FAMILIES) {
    installedSet.add(normalizeFontKey(f.family));
  }

  // 2. Fuentes nativas instaladas en el sistema operativo (Rust OpenType/TrueType)
  try {
    const systemFonts = await nativeCompute.listSystemFonts();
    for (const sf of systemFonts) {
      installedSet.add(normalizeFontKey(sf));
    }
  } catch {
    // Continuar con verificación por canvas/document.fonts
  }

  // 3. Fuentes registradas en document.fonts
  if (typeof document !== 'undefined' && document.fonts) {
    document.fonts.forEach((face) => {
      if (face.status === 'loaded') {
        installedSet.add(normalizeFontKey(face.family));
      }
    });
  }

  const missing: string[] = [];
  const seen = new Set<string>();

  for (const rawFont of usedFonts) {
    const clean = rawFont.trim().replace(/^['"]|['"]$/g, '');
    const key = normalizeFontKey(clean);
    if (!clean || seen.has(key)) continue;
    seen.add(key);

    const latinKey = normalizeFontKey(fontDisplayName(clean));
    if (!installedSet.has(key) && !installedSet.has(latinKey)) {
      // También aceptar coincidencia por prefijo de subfamilia (ej. "Aptos Display" si "Aptos" está instalada)
      const baseWord = key.split(/\s+/)[0];
      const hasFamilyVariant =
        baseWord.length >= 4 &&
        Array.from(installedSet).some(
          (inst) => inst === baseWord || inst.startsWith(`${key} `)
        );
      if (!hasFamilyVariant) {
        missing.push(clean);
      }
    }
  }

  return missing;
}

/**
 * Abre una búsqueda para descargar/instalar la tipografía faltante en el navegador.
 */
export function openFontDownloadSearch(fontName: string): void {
  const query = encodeURIComponent(fontName);
  const url = `https://www.google.com/search?q=${encodeURIComponent(`descargar fuente tipografía "${fontName}" ttf otf`)}&oq=${query}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Abre Google Fonts buscando la tipografía directamente.
 */
export function openGoogleFontsSearch(fontName: string): void {
  const url = `https://fonts.google.com/?query=${encodeURIComponent(fontName)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function replaceFontsRecursive(
  elements: IElement[],
  missingSet: Set<string>,
  fallbackFont: string
): boolean {
  let changed = false;
  for (const el of elements) {
    if (el.font && missingSet.has(normalizeFontKey(el.font))) {
      el.font = fallbackFont;
      changed = true;
    }
    if (el.valueList && replaceFontsRecursive(el.valueList, missingSet, fallbackFont)) {
      changed = true;
    }
    if (el.trList) {
      for (const tr of el.trList) {
        for (const td of tr.tdList) {
          if (td.value && replaceFontsRecursive(td.value, missingSet, fallbackFont)) {
            changed = true;
          }
        }
      }
    }
  }
  return changed;
}

/**
 * Sustituye todas las fuentes faltantes del documento actual por una fuente instalada (por defecto Arial).
 */
export function substituteMissingFontsInEditor(
  missingFonts: string[],
  fallbackFont = 'Arial'
): boolean {
  const editor = getEditorInstance();
  if (!editor || missingFonts.length === 0) return false;

  const val = editor.command.getValue();
  const data = val?.data;
  if (!data) return false;

  const missingSet = new Set<string>();
  for (const f of missingFonts) {
    missingSet.add(normalizeFontKey(f));
    missingSet.add(normalizeFontKey(fontDisplayName(f)));
  }
  let changed = false;

  if (Array.isArray(data.main) && replaceFontsRecursive(data.main, missingSet, fallbackFont)) {
    changed = true;
  }
  if (Array.isArray(data.header) && replaceFontsRecursive(data.header, missingSet, fallbackFont)) {
    changed = true;
  }
  if (Array.isArray(data.footer) && replaceFontsRecursive(data.footer, missingSet, fallbackFont)) {
    changed = true;
  }

  if (changed) {
    editor.command.executeSetValue(data);
  }
  return changed;
}
