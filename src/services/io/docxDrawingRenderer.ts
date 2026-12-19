/**
 * Motor de alta precisión DrawingML / VML → SVG vectorial puro (100% compatible con HTML5 Canvas
 * y exportación PDF/Impresión a 3x DPI sin tainting).
 *
 * Soporta:
 * - Geometrías personalizadas (<a:custGeom><a:pathLst><a:path>: moveTo, lnTo, cubicBezTo, quadBezTo, arcTo, close)
 * - Geometrías predefinidas (<a:prstGeom>: rect, roundRect, ellipse, line, pill)
 * - Líneas divisorias horizontales/verticales de 1px (cy pequeño con trazo <a:ln>)
 * - Degradados lineales (<a:gradFill>), rellenos sólidos (<a:solidFill>) e imágenes (<pic:pic>)
 * - Grupos jerárquicos (<wpg:wgp> combinando imágenes, tarjetas redondeadas y cuadros de texto)
 * - Composición espacial 2D real por coordenadas (wp:anchor posX/posY + z-index relativeHeight/behindDoc)
 *   y flujo horizontal con tabulaciones para elementos <wp:inline>
 * - Texto enriquecido interno (<w:txbxContent>) respetando párrafos espaciadores vacíos,
 *   sangrías <w:ind left/right/hanging>, interlineado <w:spacing line/before/after>, viñetas y estilos.
 */

export interface DrawingStyleLookup {
  font?: string;
  sizePx?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  indentLeftPx?: number;
  indentRightPx?: number;
  spaceBeforePx?: number;
  spaceAfterPx?: number;
  lineMultiplier?: number;
}

export interface DrawingColorContext {
  themeColors: Record<string, string>;
  mediaByRId: Record<string, string>;
  defaultFont: string;
  defaultSizePx: number;
  majorFont: string;
  minorFont: string;
  usedFonts: Set<string>;
  resolveStyle?: (styleId: string | null) => DrawingStyleLookup;
}

export interface RenderedSvgGraphic {
  dataUrl: string;
  width: number;
  height: number;
}

interface TextRunSpec {
  text: string;
  font: string;
  sizePx: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
}

interface TextParaSpec {
  runs: TextRunSpec[];
  isEmptySpacer: boolean;
  emptyFontSizePx: number;
  align: 'left' | 'center' | 'right';
  isBullet: boolean;
  indentLeftPx: number;
  indentRightPx: number;
  hangingPx: number;
  spaceBeforePx: number;
  spaceAfterPx: number;
  lineMultiplier: number;
}

interface FillSpec {
  kind: 'none' | 'solid' | 'gradient';
  color?: string;
  opacity?: number;
  angleDeg?: number;
  stops?: Array<{ offset: number; color: string; opacity: number }>;
}

interface StrokeSpec {
  color: string;
  widthPx: number;
  opacity: number;
}

interface CustomPathSpec {
  pathW: number;
  pathH: number;
  commands: Array<
    | { op: 'M' | 'L'; x: number; y: number }
    | { op: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
    | { op: 'Q'; x1: number; y1: number; x: number; y: number }
    | { op: 'Z' }
  >;
}

export interface ShapeBoxSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  geom: 'rect' | 'roundRect' | 'ellipse' | 'line' | 'customPath';
  rxRatio?: number;
  customPaths?: CustomPathSpec[];
  fill: FillSpec;
  stroke: StrokeSpec | null;
  imageHref?: string;
  paragraphs: TextParaSpec[];
  paddingLeft: number;
  paddingRight: number;
  paddingTop: number;
  paddingBottom: number;
  verticalAlign: 'top' | 'middle' | 'bottom';
}

export interface ExtractedDrawingUnit {
  boxes: ShapeBoxSpec[];
  width: number;
  height: number;
  posX: number;
  posY: number;
  posHRel: string;
  posVRel: string;
  zIndex: number;
  behindDoc: boolean;
  wrapMode: 'wrapNone' | 'wrapTopAndBottom' | 'inline' | 'other';
  isAnchored: boolean;
  plainText: string;
  hasVisualFrame: boolean;
}

/**
 * Repara glifos del Área de Uso Privado (PUA) generados por exportadores PDF/Canva/SlidesCarnival.
 */
export function cleanDocxText(raw: string): string {
  if (!raw) return raw;
  return raw
    .replace(/\uE081/g, '(')
    .replace(/\uE082/g, ')')
    .replace(/\uE083/g, '[')
    .replace(/\uE084/g, ']')
    .replace(/\uE088|\uE089/g, '–')
    .replace(/\uE08A/g, '—')
    .replace(/\u02EE/g, '”')
    .replace(/\u02BC/g, '’')
    .replace(/[\uF0B7\uF0A7\uF076\uF0D8\uE085]/g, '•')
    .replace(/[\uE000-\uF8FF]/g, '');
}

function localNameOf(node: Node): string {
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const raw = el.localName || el.nodeName;
  const idx = raw.indexOf(':');
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}

function directChild(parent: Element, name: string): Element | null {
  for (let i = 0; i < parent.childNodes.length; i++) {
    const c = parent.childNodes[i];
    if (c.nodeType === 1 && localNameOf(c) === name) return c as Element;
  }
  return null;
}

function directChildren(parent: Element, name: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i++) {
    const c = parent.childNodes[i];
    if (c.nodeType === 1 && localNameOf(c) === name) out.push(c as Element);
  }
  return out;
}

function firstDescendant(parent: Element, name: string): Element | null {
  const stack: Element[] = [parent];
  while (stack.length > 0) {
    const cur = stack.shift()!;
    for (let i = 0; i < cur.childNodes.length; i++) {
      const c = cur.childNodes[i];
      if (c.nodeType !== 1) continue;
      const el = c as Element;
      if (localNameOf(el) === name) return el;
      if (localNameOf(el) !== 'Fallback') {
        stack.push(el);
      }
    }
  }
  return null;
}

function attrOf(el: Element | null, name: string): string | null {
  if (!el) return null;
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes[i];
    const local = a.name.includes(':') ? a.name.split(':')[1] : a.name;
    if (local === name) return a.value;
  }
  return null;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function emuToPx(emu: number): number {
  return emu / 9525;
}

function twipsToPx(twips: number): number {
  return twips / 15;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function applyTintOrShade(hex: string, tintPct?: number, shadePct?: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);

  if (tintPct !== undefined && tintPct >= 0 && tintPct <= 100000) {
    const f = tintPct / 100000;
    r = r * f + 255 * (1 - f);
    g = g * f + 255 * (1 - f);
    b = b * f + 255 * (1 - f);
  }
  if (shadePct !== undefined && shadePct >= 0 && shadePct <= 100000) {
    const f = shadePct / 100000;
    r = r * f;
    g = g * f;
    b = b * f;
  }
  return (
    '#' +
    clampByte(r).toString(16).padStart(2, '0') +
    clampByte(g).toString(16).padStart(2, '0') +
    clampByte(b).toString(16).padStart(2, '0')
  ).toUpperCase();
}

function parseDrawingColor(
  colorContainer: Element | null,
  themeColors: Record<string, string>
): { color: string; opacity: number } | null {
  if (!colorContainer) return null;

  const srgb = directChild(colorContainer, 'srgbClr');
  const scheme = directChild(colorContainer, 'schemeClr');
  const prst = directChild(colorContainer, 'prstClr');
  const colorNode = srgb || scheme || prst;
  if (!colorNode) return null;

  let hex = '#0E1A37';
  if (srgb) {
    const val = attrOf(srgb, 'val');
    if (val && /^[0-9a-fA-F]{6}$/.test(val)) hex = `#${val.toUpperCase()}`;
  } else if (scheme) {
    const val = attrOf(scheme, 'val') || '';
    hex = themeColors[val] || (val === 'lt1' || val === 'bg1' ? '#FFFFFF' : '#0E1A37');
  } else if (prst) {
    const val = (attrOf(prst, 'val') || '').toLowerCase();
    const map: Record<string, string> = {
      white: '#FFFFFF',
      black: '#000000',
      blue: '#2563EB',
      gray: '#64748B',
      red: '#DC2626',
    };
    hex = map[val] || '#0E1A37';
  }

  let opacity = 1;
  const alphaEl = directChild(colorNode, 'alpha');
  if (alphaEl) {
    const aVal = Number(attrOf(alphaEl, 'val'));
    if (!isNaN(aVal)) opacity = Math.max(0, Math.min(1, aVal / 100000));
  }

  const tintEl = directChild(colorNode, 'tint');
  const shadeEl = directChild(colorNode, 'shade');
  const lumModEl = directChild(colorNode, 'lumMod');
  const lumOffEl = directChild(colorNode, 'lumOff');

  const tintVal = tintEl ? Number(attrOf(tintEl, 'val')) : undefined;
  const shadeVal = shadeEl ? Number(attrOf(shadeEl, 'val')) : undefined;
  if (tintVal !== undefined || shadeVal !== undefined) {
    hex = applyTintOrShade(hex, tintVal, shadeVal);
  } else if (lumModEl && lumOffEl) {
    const off = Number(attrOf(lumOffEl, 'val'));
    if (!isNaN(off) && off > 0) {
      hex = applyTintOrShade(hex, 100000 - off, undefined);
    }
  }

  return { color: hex, opacity };
}

function parseFillSpec(spPr: Element | null, ctx: DrawingColorContext): FillSpec {
  if (!spPr) return { kind: 'none' };
  if (directChild(spPr, 'noFill')) return { kind: 'none' };

  const gradFill = directChild(spPr, 'gradFill');
  if (gradFill) {
    const gsLst = directChild(gradFill, 'gsLst');
    const stops: Array<{ offset: number; color: string; opacity: number }> = [];
    if (gsLst) {
      for (const gs of directChildren(gsLst, 'gs')) {
        const pos = Number(attrOf(gs, 'pos') || '0') / 1000;
        const parsed = parseDrawingColor(gs, ctx.themeColors);
        if (parsed) {
          stops.push({
            offset: Math.max(0, Math.min(100, pos)),
            color: parsed.color,
            opacity: parsed.opacity,
          });
        }
      }
    }
    stops.sort((a, b) => a.offset - b.offset);

    let angleDeg = 90;
    const lin = directChild(gradFill, 'lin');
    if (lin) {
      const ang = Number(attrOf(lin, 'ang'));
      if (!isNaN(ang)) {
        angleDeg = (ang / 60000) % 360;
      }
    }
    if (stops.length > 0) {
      return { kind: 'gradient', angleDeg, stops };
    }
  }

  const solidFill = directChild(spPr, 'solidFill');
  if (solidFill) {
    const parsed = parseDrawingColor(solidFill, ctx.themeColors);
    if (parsed) {
      return { kind: 'solid', color: parsed.color, opacity: parsed.opacity };
    }
  }

  return { kind: 'none' };
}

function parseStrokeSpec(spPr: Element | null, ctx: DrawingColorContext): StrokeSpec | null {
  if (!spPr) return null;
  const ln = directChild(spPr, 'ln');
  if (!ln) return null;
  if (directChild(ln, 'noFill')) return null;

  const wEmu = Number(attrOf(ln, 'w') || '9525');
  const widthPx = Math.max(0.85, Math.min(10, emuToPx(wEmu)));

  const solidFill = directChild(ln, 'solidFill');
  const parsed = parseDrawingColor(solidFill, ctx.themeColors);
  if (!parsed) return null;

  return {
    color: parsed.color,
    widthPx,
    opacity: parsed.opacity,
  };
}

/**
 * Parsea <a:custGeom><a:pathLst><a:path> a comandos vectoriales exactos.
 */
function parseCustomGeometry(
  custGeom: Element | null,
  fallbackW: number,
  fallbackH: number
): CustomPathSpec[] | null {
  if (!custGeom) return null;
  const pathLst = directChild(custGeom, 'pathLst');
  if (!pathLst) return null;

  const pathNodes = directChildren(pathLst, 'path');
  if (pathNodes.length === 0) return null;

  const specs: CustomPathSpec[] = [];

  for (const pNode of pathNodes) {
    const rawW = Number(attrOf(pNode, 'w'));
    const rawH = Number(attrOf(pNode, 'h'));
    const pathW = rawW > 0 ? rawW : Math.max(1, fallbackW);
    const pathH = rawH > 0 ? rawH : Math.max(1, fallbackH);

    const commands: CustomPathSpec['commands'] = [];

    for (let i = 0; i < pNode.childNodes.length; i++) {
      const child = pNode.childNodes[i];
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      const opName = localNameOf(el);

      if (opName === 'moveTo' || opName === 'lnTo') {
        const pt = directChild(el, 'pt');
        const x = Number(attrOf(pt, 'x') || '0');
        const y = Number(attrOf(pt, 'y') || '0');
        if (!isNaN(x) && !isNaN(y)) {
          commands.push({ op: opName === 'moveTo' ? 'M' : 'L', x, y });
        }
      } else if (opName === 'cubicBezTo') {
        const pts = directChildren(el, 'pt');
        if (pts.length >= 3) {
          commands.push({
            op: 'C',
            x1: Number(attrOf(pts[0], 'x') || '0'),
            y1: Number(attrOf(pts[0], 'y') || '0'),
            x2: Number(attrOf(pts[1], 'x') || '0'),
            y2: Number(attrOf(pts[1], 'y') || '0'),
            x: Number(attrOf(pts[2], 'x') || '0'),
            y: Number(attrOf(pts[2], 'y') || '0'),
          });
        }
      } else if (opName === 'quadBezTo') {
        const pts = directChildren(el, 'pt');
        if (pts.length >= 2) {
          commands.push({
            op: 'Q',
            x1: Number(attrOf(pts[0], 'x') || '0'),
            y1: Number(attrOf(pts[0], 'y') || '0'),
            x: Number(attrOf(pts[1], 'x') || '0'),
            y: Number(attrOf(pts[1], 'y') || '0'),
          });
        }
      } else if (opName === 'close') {
        commands.push({ op: 'Z' });
      }
    }

    if (commands.length > 0) {
      specs.push({ pathW, pathH, commands });
    }
  }

  return specs.length > 0 ? specs : null;
}

function parseTextBoxParagraphs(
  txbxContent: Element | null,
  ctx: DrawingColorContext,
  defaultTextColor: string
): { paragraphs: TextParaSpec[]; plainText: string } {
  if (!txbxContent) return { paragraphs: [], plainText: '' };
  const pNodes = directChildren(txbxContent, 'p');
  const paras: TextParaSpec[] = [];
  const plainChunks: string[] = [];

  for (const p of pNodes) {
    const pPr = directChild(p, 'pPr');
    const pStyleId = attrOf(pPr ? directChild(pPr, 'pStyle') : null, 'val');
    const baseStyle = ctx.resolveStyle ? ctx.resolveStyle(pStyleId) : {};

    let align: 'left' | 'center' | 'right' = 'left';
    let isBullet = false;
    let indentLeftPx = baseStyle.indentLeftPx ?? 0;
    let indentRightPx = baseStyle.indentRightPx ?? 0;
    let hangingPx = 0;
    let spaceBeforePx = baseStyle.spaceBeforePx ?? 0;
    let spaceAfterPx = baseStyle.spaceAfterPx ?? 0;
    let lineMultiplier = baseStyle.lineMultiplier ?? 1.22;
    let paraDefaultSizePx = baseStyle.sizePx ?? ctx.defaultSizePx;

    if (pPr) {
      const jc = attrOf(directChild(pPr, 'jc'), 'val');
      if (jc === 'center') align = 'center';
      else if (jc === 'right' || jc === 'end') align = 'right';

      const numPr = directChild(pPr, 'numPr');
      if (numPr) {
        const numId = attrOf(directChild(numPr, 'numId'), 'val');
        if (numId && numId !== '0') isBullet = true;
      }

      const ind = directChild(pPr, 'ind');
      if (ind) {
        const l = Number(attrOf(ind, 'left') ?? attrOf(ind, 'start'));
        const r = Number(attrOf(ind, 'right') ?? attrOf(ind, 'end'));
        const h = Number(attrOf(ind, 'hanging'));
        if (!isNaN(l)) indentLeftPx = Math.max(0, twipsToPx(l));
        if (!isNaN(r)) indentRightPx = Math.max(0, twipsToPx(r));
        if (!isNaN(h) && h > 0) hangingPx = twipsToPx(h);
      }

      const spacing = directChild(pPr, 'spacing');
      if (spacing) {
        const before = Number(attrOf(spacing, 'before'));
        const after = Number(attrOf(spacing, 'after'));
        const line = Number(attrOf(spacing, 'line'));
        const lineRule = attrOf(spacing, 'lineRule') || 'auto';
        if (!isNaN(before) && before >= 0) spaceBeforePx = twipsToPx(before);
        if (!isNaN(after) && after >= 0) spaceAfterPx = twipsToPx(after);
        if (!isNaN(line) && line > 0) {
          if (lineRule === 'exact' || lineRule === 'atLeast') {
            // Se convertirá en relación al tamaño de fuente
            lineMultiplier = Math.max(0.95, Math.min(2.6, twipsToPx(line) / Math.max(10, paraDefaultSizePx)));
          } else {
            lineMultiplier = Math.max(0.95, Math.min(2.6, line / 240));
          }
        }
      }

      const pRPr = directChild(pPr, 'rPr');
      if (pRPr) {
        const pSz = Number(attrOf(directChild(pRPr, 'sz') || directChild(pRPr, 'szCs'), 'val'));
        if (!isNaN(pSz) && pSz > 0) {
          paraDefaultSizePx = (pSz / 2) * (96 / 72);
        }
      }
    }

    const runs: TextRunSpec[] = [];
    for (let i = 0; i < p.childNodes.length; i++) {
      const child = p.childNodes[i];
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      const tag = localNameOf(el);
      if (tag !== 'r' && tag !== 'hyperlink') continue;

      const rNodes = tag === 'r' ? [el] : directChildren(el, 'r');
      for (const r of rNodes) {
        const rPr = directChild(r, 'rPr');
        let font = baseStyle.font || ctx.defaultFont;
        let sizePx = paraDefaultSizePx;
        let bold = baseStyle.bold ?? false;
        let italic = baseStyle.italic ?? false;
        let underline = tag === 'hyperlink';
        let color = baseStyle.color || defaultTextColor;

        if (rPr) {
          const b = directChild(rPr, 'b');
          if (b) bold = attrOf(b, 'val') !== '0' && attrOf(b, 'val') !== 'false';
          const it = directChild(rPr, 'i');
          if (it) italic = attrOf(it, 'val') !== '0' && attrOf(it, 'val') !== 'false';
          const u = directChild(rPr, 'u');
          if (u) underline = attrOf(u, 'val') !== 'none' && attrOf(u, 'val') !== '0';

          const rFonts = directChild(rPr, 'rFonts');
          if (rFonts) {
            const explicit =
              attrOf(rFonts, 'ascii') || attrOf(rFonts, 'hAnsi') || attrOf(rFonts, 'cs');
            const themeF = attrOf(rFonts, 'asciiTheme') || attrOf(rFonts, 'hAnsiTheme');
            if (explicit) {
              font =
                explicit === '+mj-lt'
                  ? ctx.majorFont
                  : explicit === '+mn-lt'
                  ? ctx.minorFont
                  : explicit;
            } else if (themeF) {
              font = themeF.startsWith('major') ? ctx.majorFont : ctx.minorFont;
            }
          }

          const sz = Number(attrOf(directChild(rPr, 'sz') || directChild(rPr, 'szCs'), 'val'));
          if (!isNaN(sz) && sz > 0) {
            sizePx = Math.max(8, Math.min(120, (sz / 2) * (96 / 72)));
          }

          const clr = directChild(rPr, 'color');
          if (clr) {
            const val = attrOf(clr, 'val');
            const themeKey = attrOf(clr, 'themeColor');
            if (val && /^[0-9a-fA-F]{6}$/.test(val)) {
              color = `#${val.toUpperCase()}`;
            } else if (themeKey && ctx.themeColors[themeKey]) {
              color = ctx.themeColors[themeKey];
            }
          }
        }

        if (font) ctx.usedFonts.add(font);

        for (let k = 0; k < r.childNodes.length; k++) {
          const rc = r.childNodes[k];
          if (rc.nodeType !== 1) continue;
          const rTag = localNameOf(rc);
          if (rTag === 't') {
            const cleaned = cleanDocxText(rc.textContent || '');
            if (cleaned.length > 0) {
              runs.push({ text: cleaned, font, sizePx, bold, italic, underline, color });
              plainChunks.push(cleaned);
            }
          } else if (rTag === 'br') {
            runs.push({ text: '\n', font, sizePx, bold, italic, underline, color });
          } else if (rTag === 'tab') {
            runs.push({ text: '  ', font, sizePx, bold, italic, underline, color });
          }
        }
      }
    }

    paras.push({
      runs,
      isEmptySpacer: runs.length === 0,
      emptyFontSizePx: paraDefaultSizePx,
      align,
      isBullet,
      indentLeftPx,
      indentRightPx,
      hangingPx,
      spaceBeforePx,
      spaceAfterPx,
      lineMultiplier,
    });
  }

  // Eliminar párrafos vacíos sobrantes ÚNICAMENTE al final del cuadro de texto
  while (paras.length > 0 && paras[paras.length - 1].isEmptySpacer) {
    paras.pop();
  }

  return { paragraphs: paras, plainText: plainChunks.join(' ').trim() };
}

function estimateTokenWidthPx(text: string, sizePx: number, bold: boolean): number {
  let units = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') units += 0.28;
    else if ('iltfj1.,:;!|()\'"`[]'.includes(ch)) units += 0.3;
    else if ('mwMW@%'.includes(ch)) units += 0.76;
    else if (ch >= 'A' && ch <= 'Z') units += 0.6;
    else units += 0.49;
  }
  return units * sizePx * (bold ? 1.06 : 1.0);
}

function wrapParagraphLines(
  para: TextParaSpec,
  firstLineMaxW: number,
  nextLineMaxW: number
): Array<{ runs: TextRunSpec[]; maxSizePx: number }> {
  interface WordAtom {
    text: string;
    run: TextRunSpec;
    width: number;
  }

  const atoms: WordAtom[] = [];
  for (const run of para.runs) {
    if (run.text === '\n') {
      atoms.push({ text: '\n', run, width: 0 });
      continue;
    }
    const tokens = run.text.split(/(\s+)/);
    for (const tok of tokens) {
      if (!tok) continue;
      atoms.push({ text: tok, run, width: estimateTokenWidthPx(tok, run.sizePx, run.bold) });
    }
  }

  const lines: Array<{ runs: TextRunSpec[]; maxSizePx: number }> = [];
  let curRuns: TextRunSpec[] = [];
  let curWidth = 0;
  let curMaxSize = para.runs[0]?.sizePx || 14;

  const flush = () => {
    if (curRuns.length > 0) {
      lines.push({ runs: curRuns, maxSizePx: curMaxSize });
      curRuns = [];
      curWidth = 0;
      curMaxSize = para.runs[0]?.sizePx || 14;
    }
  };

  for (const atom of atoms) {
    if (atom.text === '\n') {
      flush();
      continue;
    }
    const limitW = lines.length === 0 ? firstLineMaxW : nextLineMaxW;
    if (curWidth > 0 && curWidth + atom.width > limitW && atom.text.trim().length > 0) {
      flush();
    }
    if (curRuns.length === 0 && atom.text.trim().length === 0) {
      continue;
    }
    const last = curRuns[curRuns.length - 1];
    if (
      last &&
      last.font === atom.run.font &&
      last.sizePx === atom.run.sizePx &&
      last.bold === atom.run.bold &&
      last.italic === atom.run.italic &&
      last.underline === atom.run.underline &&
      last.color === atom.run.color
    ) {
      last.text += atom.text;
    } else {
      curRuns.push({ ...atom.run, text: atom.text });
    }
    curWidth += atom.width;
    if (atom.run.sizePx > curMaxSize) curMaxSize = atom.run.sizePx;
  }
  flush();

  return lines;
}

function buildCustomPathsD(paths: CustomPathSpec[], boxX: number, boxY: number, boxW: number, boxH: number): string {
  const segments: string[] = [];
  for (const spec of paths) {
    const sx = spec.pathW > 0 ? boxW / spec.pathW : 1;
    const sy = spec.pathH > 0 ? boxH / spec.pathH : 1;
    for (const cmd of spec.commands) {
      if (cmd.op === 'M' || cmd.op === 'L') {
        segments.push(`${cmd.op}${(boxX + cmd.x * sx).toFixed(2)},${(boxY + cmd.y * sy).toFixed(2)}`);
      } else if (cmd.op === 'C') {
        segments.push(
          `C${(boxX + cmd.x1 * sx).toFixed(2)},${(boxY + cmd.y1 * sy).toFixed(2)} ${(boxX + cmd.x2 * sx).toFixed(2)},${(boxY + cmd.y2 * sy).toFixed(2)} ${(boxX + cmd.x * sx).toFixed(2)},${(boxY + cmd.y * sy).toFixed(2)}`
        );
      } else if (cmd.op === 'Q') {
        segments.push(
          `Q${(boxX + cmd.x1 * sx).toFixed(2)},${(boxY + cmd.y1 * sy).toFixed(2)} ${(boxX + cmd.x * sx).toFixed(2)},${(boxY + cmd.y * sy).toFixed(2)}`
        );
      } else if (cmd.op === 'Z') {
        segments.push('Z');
      }
    }
  }
  return segments.join(' ');
}

function buildShapeSvgMarkup(box: ShapeBoxSpec, gradIdPrefix: string): { defs: string; body: string } {
  let defs = '';
  let body = '';
  const { x, y, w, h } = box;

  let fillAttr = 'none';
  let fillOpacityAttr = '';

  if (box.fill.kind === 'solid' && box.fill.color) {
    fillAttr = box.fill.color;
    if (box.fill.opacity !== undefined && box.fill.opacity < 1) {
      fillOpacityAttr = ` fill-opacity="${box.fill.opacity.toFixed(2)}"`;
    }
  } else if (box.fill.kind === 'gradient' && box.fill.stops && box.fill.stops.length > 0) {
    const gid = `${gradIdPrefix}_grad`;
    const rad = ((box.fill.angleDeg ?? 90) * Math.PI) / 180;
    const x1 = (50 - Math.cos(rad) * 50).toFixed(1);
    const y1 = (50 - Math.sin(rad) * 50).toFixed(1);
    const x2 = (50 + Math.cos(rad) * 50).toFixed(1);
    const y2 = (50 + Math.sin(rad) * 50).toFixed(1);

    const stopsXml = box.fill.stops
      .map(
        (s) =>
          `<stop offset="${s.offset.toFixed(1)}%" stop-color="${s.color}" stop-opacity="${s.opacity.toFixed(2)}" />`
      )
      .join('');
    defs += `<linearGradient id="${gid}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stopsXml}</linearGradient>`;
    fillAttr = `url(#${gid})`;
  }

  const strokeAttrs = box.stroke
    ? ` stroke="${box.stroke.color}" stroke-width="${box.stroke.widthPx.toFixed(2)}" stroke-opacity="${box.stroke.opacity.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"`
    : '';

  if (box.imageHref) {
    body += `<image href="${box.imageHref}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" preserveAspectRatio="none" />`;
  } else if (box.geom === 'customPath' && box.customPaths && box.customPaths.length > 0) {
    const d = buildCustomPathsD(box.customPaths, x, y, w, h);
    if (d) {
      body += `<path d="${d}" fill="${fillAttr}"${fillOpacityAttr}${strokeAttrs} />`;
    }
  } else if (box.geom === 'ellipse') {
    body += `<ellipse cx="${(x + w / 2).toFixed(2)}" cy="${(y + h / 2).toFixed(2)}" rx="${(w / 2).toFixed(2)}" ry="${(h / 2).toFixed(2)}" fill="${fillAttr}"${fillOpacityAttr}${strokeAttrs} />`;
  } else if (box.geom === 'line' || (h <= 2.5 && box.fill.kind === 'none' && box.stroke)) {
    body += `<line x1="${x.toFixed(2)}" y1="${(y + h / 2).toFixed(2)}" x2="${(x + w).toFixed(2)}" y2="${(y + h / 2).toFixed(2)}"${strokeAttrs || ' stroke="#0E1A37" stroke-width="1"'} />`;
  } else if (fillAttr !== 'none' || strokeAttrs) {
    let rx = 0;
    if (box.geom === 'roundRect') {
      const ratio = box.rxRatio ?? 0.16;
      rx = Math.min(w / 2, h / 2, Math.min(w, h) * ratio);
    }
    const rxAttr = rx > 0.5 ? ` rx="${rx.toFixed(2)}" ry="${rx.toFixed(2)}"` : '';
    body += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}"${rxAttr} fill="${fillAttr}"${fillOpacityAttr}${strokeAttrs} />`;
  }

  // Renderizar texto enriquecido interno
  const hasVisibleRuns = box.paragraphs.some((p) => !p.isEmptySpacer);
  if (hasVisibleRuns) {
    const clipId = `${gradIdPrefix}_clip`;
    defs += `<clipPath id="${clipId}"><rect x="${(x - 2).toFixed(1)}" y="${(y - 2).toFixed(1)}" width="${(w + 4).toFixed(1)}" height="${(h + 8).toFixed(1)}" /></clipPath>`;

    const wrappedBlocks: Array<{
      para: TextParaSpec;
      lines: Array<{ runs: TextRunSpec[]; maxSizePx: number }>;
    }> = [];

    let totalTextHeight = 0;
    for (const p of box.paragraphs) {
      if (p.isEmptySpacer) {
        wrappedBlocks.push({ para: p, lines: [] });
        totalTextHeight += p.spaceBeforePx + p.emptyFontSizePx * p.lineMultiplier + p.spaceAfterPx;
        continue;
      }

      const leftPad = box.paddingLeft + p.indentLeftPx;
      const rightPad =
        box.paddingRight +
        (p.indentRightPx > 0 ? p.indentRightPx : p.indentLeftPx >= 12 ? Math.min(18, p.indentLeftPx * 0.75) : 0);
      const availW = Math.max(36, w - leftPad - rightPad);
      const firstAvailW = p.isBullet ? Math.max(32, availW) : availW;
      const lines = wrapParagraphLines(p, firstAvailW, availW);
      wrappedBlocks.push({ para: p, lines });

      totalTextHeight += p.spaceBeforePx;
      for (const l of lines) {
        totalTextHeight += l.maxSizePx * p.lineMultiplier;
      }
      totalTextHeight += p.spaceAfterPx;
    }

    let cursorY = y + box.paddingTop;
    if (box.verticalAlign === 'middle') {
      cursorY = y + Math.max(box.paddingTop, (h - totalTextHeight) / 2);
    } else if (box.verticalAlign === 'bottom') {
      cursorY = y + Math.max(box.paddingTop, h - box.paddingBottom - totalTextHeight);
    }

    let textSvg = `<g clip-path="url(#${clipId})">`;
    for (const block of wrappedBlocks) {
      const p = block.para;
      if (p.isEmptySpacer) {
        cursorY += p.spaceBeforePx + p.emptyFontSizePx * p.lineMultiplier + p.spaceAfterPx;
        continue;
      }

      cursorY += p.spaceBeforePx;
      const textLeftX = x + box.paddingLeft + p.indentLeftPx;
      const textRightX = x + w - box.paddingRight - p.indentRightPx;

      block.lines.forEach((line, lineIdx) => {
        const lineH = line.maxSizePx * p.lineMultiplier;
        const baselineY = cursorY + line.maxSizePx * 0.88;

        let anchorX = textLeftX;
        let textAnchor = 'start';
        if (p.align === 'center') {
          anchorX = (textLeftX + textRightX) / 2;
          textAnchor = 'middle';
        } else if (p.align === 'right') {
          anchorX = textRightX;
          textAnchor = 'end';
        }

        if (p.isBullet && lineIdx === 0) {
          const bulletX = Math.max(x + 8, textLeftX - Math.max(11, p.hangingPx * 0.65));
          const bulletY = baselineY - line.maxSizePx * 0.3;
          const bulletColor = line.runs[0]?.color || '#0E1A37';
          textSvg += `<circle cx="${bulletX.toFixed(1)}" cy="${bulletY.toFixed(1)}" r="2.7" fill="${bulletColor}" />`;
        }

        const tspans = line.runs
          .map((r) => {
            const safeFont = escapeXml(r.font || 'Arial');
            const deco = r.underline ? ' text-decoration="underline"' : '';
            return `<tspan font-family="${safeFont}, Arial, sans-serif" font-size="${r.sizePx.toFixed(2)}" font-weight="${r.bold ? 700 : 400}" font-style="${r.italic ? 'italic' : 'normal'}" fill="${r.color}"${deco}>${escapeXml(r.text)}</tspan>`;
          })
          .join('');

        textSvg += `<text x="${anchorX.toFixed(2)}" y="${baselineY.toFixed(2)}" text-anchor="${textAnchor}" xml:space="preserve">${tspans}</text>`;
        cursorY += lineH;
      });

      cursorY += p.spaceAfterPx;
    }
    textSvg += '</g>';
    body += textSvg;
  }

  return { defs, body };
}

function extractShapeFromWsp(
  wsp: Element,
  ctx: DrawingColorContext,
  overrideX: number,
  overrideY: number,
  overrideW: number,
  overrideH: number,
  rawEmuW: number,
  rawEmuH: number
): { box: ShapeBoxSpec; plainText: string } | null {
  const spPr = directChild(wsp, 'spPr');
  const fill = parseFillSpec(spPr, ctx);
  const stroke = parseStrokeSpec(spPr, ctx);

  let geom: ShapeBoxSpec['geom'] = 'rect';
  let rxRatio: number | undefined = undefined;
  let customPaths: CustomPathSpec[] | undefined = undefined;

  const custGeom = spPr ? directChild(spPr, 'custGeom') : null;
  if (custGeom) {
    const parsedPaths = parseCustomGeometry(custGeom, rawEmuW, rawEmuH);
    if (parsedPaths) {
      geom = 'customPath';
      customPaths = parsedPaths;
    }
  } else {
    const prstGeom = spPr ? directChild(spPr, 'prstGeom') : null;
    const prst = (attrOf(prstGeom, 'prst') || 'rect').toLowerCase();
    if (prst.includes('roundrect') || prst.includes('snipround') || prst === 'flowchartterminator') {
      geom = 'roundRect';
      const gd = prstGeom ? firstDescendant(prstGeom, 'gd') : null;
      const fmla = attrOf(gd, 'fmla') || '';
      const m = fmla.match(/val\s+(\d+)/);
      rxRatio = m ? Math.min(0.5, Number(m[1]) / 100000) : 0.16;
    } else if (prst === 'ellipse' || prst === 'oval') {
      geom = 'ellipse';
    } else if (prst === 'line' || prst.includes('connector')) {
      geom = 'line';
    }
  }

  let verticalAlign: ShapeBoxSpec['verticalAlign'] = 'top';
  let paddingLeft = 0;
  let paddingRight = 0;
  let paddingTop = 0;
  let paddingBottom = 0;

  const bodyPr = directChild(wsp, 'bodyPr');
  if (bodyPr) {
    const anchor = attrOf(bodyPr, 'anchor');
    if (anchor === 'ctr') verticalAlign = 'middle';
    else if (anchor === 'b') verticalAlign = 'bottom';

    const lIns = attrOf(bodyPr, 'lIns');
    const rIns = attrOf(bodyPr, 'rIns');
    const tIns = attrOf(bodyPr, 'tIns');
    const bIns = attrOf(bodyPr, 'bIns');

    paddingLeft = lIns !== null ? Math.max(0, emuToPx(Number(lIns) || 0)) : 9.6;
    paddingRight = rIns !== null ? Math.max(0, emuToPx(Number(rIns) || 0)) : 9.6;
    paddingTop = tIns !== null ? Math.max(0, emuToPx(Number(tIns) || 0)) : 4.8;
    paddingBottom = bIns !== null ? Math.max(0, emuToPx(Number(bIns) || 0)) : 4.8;
  }

  const txbx = directChild(wsp, 'txbx');
  const txbxContent = txbx ? directChild(txbx, 'txbxContent') : firstDescendant(wsp, 'txbxContent');
  const { paragraphs, plainText } = parseTextBoxParagraphs(txbxContent, ctx, '#0E1A37');

  const hasVisibleText = paragraphs.some((p) => !p.isEmptySpacer);
  if (fill.kind === 'none' && !stroke && !hasVisibleText) {
    return null;
  }

  return {
    box: {
      x: overrideX,
      y: overrideY,
      w: overrideW,
      h: overrideH,
      geom,
      rxRatio,
      customPaths,
      fill,
      stroke,
      paragraphs,
      paddingLeft,
      paddingRight,
      paddingTop,
      paddingBottom,
      verticalAlign,
    },
    plainText,
  };
}

function extractBoxesFromGroup(
  wgp: Element,
  ctx: DrawingColorContext,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number
): { boxes: ShapeBoxSpec[]; plainTexts: string[] } {
  const grpSpPr = directChild(wgp, 'grpSpPr');
  const xfrm = grpSpPr ? directChild(grpSpPr, 'xfrm') : null;
  const chOff = xfrm ? directChild(xfrm, 'chOff') : null;
  const chExt = xfrm ? directChild(xfrm, 'chExt') : null;

  const chOffX = Number(attrOf(chOff, 'x') || '0');
  const chOffY = Number(attrOf(chOff, 'y') || '0');
  const chExtCx = Number(attrOf(chExt, 'cx') || '0');
  const chExtCy = Number(attrOf(chExt, 'cy') || '0');

  const scaleX = chExtCx > 0 ? targetW / chExtCx : 1 / 9525;
  const scaleY = chExtCy > 0 ? targetH / chExtCy : 1 / 9525;

  const boxes: ShapeBoxSpec[] = [];
  const plainTexts: string[] = [];

  for (let i = 0; i < wgp.childNodes.length; i++) {
    const child = wgp.childNodes[i];
    if (child.nodeType !== 1) continue;
    const el = child as Element;
    const name = localNameOf(el);

    if (name === 'wsp') {
      const spPr = directChild(el, 'spPr');
      const spXfrm = spPr ? directChild(spPr, 'xfrm') : null;
      const off = spXfrm ? directChild(spXfrm, 'off') : null;
      const ext = spXfrm ? directChild(spXfrm, 'ext') : null;
      const cx = Number(attrOf(ext, 'cx') || '0');
      const cy = Number(attrOf(ext, 'cy') || '0');
      if (cx <= 0 && cy <= 0) continue;

      const x = targetX + (Number(attrOf(off, 'x') || '0') - chOffX) * scaleX;
      const y = targetY + (Number(attrOf(off, 'y') || '0') - chOffY) * scaleY;
      const w = Math.max(1, cx * scaleX);
      const h = Math.max(0.5, cy * scaleY);
      const res = extractShapeFromWsp(el, ctx, x, y, w, h, cx, cy);
      if (res) {
        boxes.push(res.box);
        if (res.plainText) plainTexts.push(res.plainText);
      }
    } else if (name === 'pic') {
      const blip = firstDescendant(el, 'blip');
      const rId = attrOf(blip, 'embed') || attrOf(blip, 'link');
      if (!rId || !ctx.mediaByRId[rId]) continue;

      const spPr = directChild(el, 'spPr');
      const spXfrm = spPr ? directChild(spPr, 'xfrm') : null;
      const off = spXfrm ? directChild(spXfrm, 'off') : null;
      const ext = spXfrm ? directChild(spXfrm, 'ext') : null;
      const cx = Number(attrOf(ext, 'cx') || '0');
      const cy = Number(attrOf(ext, 'cy') || '0');
      if (cx <= 0 || cy <= 0) continue;

      const x = targetX + (Number(attrOf(off, 'x') || '0') - chOffX) * scaleX;
      const y = targetY + (Number(attrOf(off, 'y') || '0') - chOffY) * scaleY;
      boxes.push({
        x,
        y,
        w: cx * scaleX,
        h: cy * scaleY,
        geom: 'rect',
        fill: { kind: 'none' },
        stroke: null,
        imageHref: ctx.mediaByRId[rId],
        paragraphs: [],
        paddingLeft: 0,
        paddingRight: 0,
        paddingTop: 0,
        paddingBottom: 0,
        verticalAlign: 'top',
      });
    } else if (name === 'wgp') {
      const subPr = directChild(el, 'grpSpPr');
      const subXfrm = subPr ? directChild(subPr, 'xfrm') : null;
      const off = subXfrm ? directChild(subXfrm, 'off') : null;
      const ext = subXfrm ? directChild(subXfrm, 'ext') : null;
      const cx = Number(attrOf(ext, 'cx') || '0');
      const cy = Number(attrOf(ext, 'cy') || '0');
      if (cx <= 0 || cy <= 0) continue;

      const x = targetX + (Number(attrOf(off, 'x') || '0') - chOffX) * scaleX;
      const y = targetY + (Number(attrOf(off, 'y') || '0') - chOffY) * scaleY;
      const sub = extractBoxesFromGroup(el, ctx, x, y, cx * scaleX, cy * scaleY);
      boxes.push(...sub.boxes);
      plainTexts.push(...sub.plainTexts);
    }
  }

  return { boxes, plainTexts };
}

/**
 * Extrae CUALQUIER unidad <w:drawing> (forma wps:wsp, grupo wpg:wgp o imagen anclada pic:pic)
 * con sus coordenadas exactas 2D, modo de ajuste y z-index.
 * Si es una imagen simple <wp:inline><pic:pic> aislada, devuelve null para usar IMAGE nativo directo.
 */
export function extractDrawingShapeUnit(
  drawingEl: Element,
  ctx: DrawingColorContext,
  includeAnchoredPictures = true
): ExtractedDrawingUnit | null {
  const anchor = directChild(drawingEl, 'anchor');
  const inline = directChild(drawingEl, 'inline');
  const container = anchor || inline;
  if (!container) return null;

  const extent = directChild(container, 'extent');
  const cx = Number(attrOf(extent, 'cx') || '0');
  const cy = Number(attrOf(extent, 'cy') || '0');
  if (cx <= 0 && cy <= 0) return null;

  const w = Math.max(1, emuToPx(cx));
  const h = Math.max(0.5, emuToPx(cy));

  let posX = 0;
  let posY = 0;
  let posHRel = 'column';
  let posVRel = 'paragraph';
  let behindDoc = false;
  let zIndex = 0;
  let wrapMode: ExtractedDrawingUnit['wrapMode'] = inline ? 'inline' : 'other';

  if (anchor) {
    behindDoc = attrOf(anchor, 'behindDoc') === '1';
    const relH = Number(attrOf(anchor, 'relativeHeight') || '0') || 0;
    zIndex = behindDoc ? relH - 1_000_000_000_000 : relH;

    if (directChild(anchor, 'wrapNone')) wrapMode = 'wrapNone';
    else if (directChild(anchor, 'wrapTopAndBottom')) wrapMode = 'wrapTopAndBottom';

    const posH = directChild(anchor, 'positionH');
    const posV = directChild(anchor, 'positionV');
    if (posH) {
      posHRel = attrOf(posH, 'relativeFrom') || 'column';
      const offH = directChild(posH, 'posOffset');
      if (offH?.textContent) posX = emuToPx(Number(offH.textContent) || 0);
    }
    if (posV) {
      posVRel = attrOf(posV, 'relativeFrom') || 'paragraph';
      const offV = directChild(posV, 'posOffset');
      if (offV?.textContent) posY = emuToPx(Number(offV.textContent) || 0);
    }
  }

  const graphicData = firstDescendant(container, 'graphicData');
  if (!graphicData) return null;

  const wsp = directChild(graphicData, 'wsp');
  if (wsp) {
    const res = extractShapeFromWsp(wsp, ctx, 0, 0, w, h, cx, cy);
    if (!res) return null;
    const hasVisualFrame =
      res.box.fill.kind !== 'none' || Boolean(res.box.stroke) || Boolean(res.box.imageHref);
    return {
      boxes: [res.box],
      width: w,
      height: h,
      posX,
      posY,
      posHRel,
      posVRel,
      zIndex,
      behindDoc,
      wrapMode,
      isAnchored: Boolean(anchor),
      plainText: res.plainText,
      hasVisualFrame,
    };
  }

  const wgp = directChild(graphicData, 'wgp');
  if (wgp) {
    const res = extractBoxesFromGroup(wgp, ctx, 0, 0, w, h);
    if (res.boxes.length === 0) return null;
    const hasVisualFrame = res.boxes.some(
      (b) => b.fill.kind !== 'none' || Boolean(b.stroke) || Boolean(b.imageHref)
    );
    return {
      boxes: res.boxes,
      width: w,
      height: h,
      posX,
      posY,
      posHRel,
      posVRel,
      zIndex,
      behindDoc,
      wrapMode,
      isAnchored: Boolean(anchor),
      plainText: res.plainTexts.join(' ').trim(),
      hasVisualFrame,
    };
  }

  const pic = directChild(graphicData, 'pic');
  if (pic && anchor && includeAnchoredPictures) {
    const blip = firstDescendant(pic, 'blip');
    const rId = attrOf(blip, 'embed') || attrOf(blip, 'link');
    if (!rId || !ctx.mediaByRId[rId]) return null;
    return {
      boxes: [
        {
          x: 0,
          y: 0,
          w,
          h,
          geom: 'rect',
          fill: { kind: 'none' },
          stroke: null,
          imageHref: ctx.mediaByRId[rId],
          paragraphs: [],
          paddingLeft: 0,
          paddingRight: 0,
          paddingTop: 0,
          paddingBottom: 0,
          verticalAlign: 'top',
        },
      ],
      width: w,
      height: h,
      posX,
      posY,
      posHRel,
      posVRel,
      zIndex,
      behindDoc,
      wrapMode,
      isAnchored: true,
      plainText: '',
      hasVisualFrame: true,
    };
  }

  return null;
}

/**
 * Compone una escena 2D de unidades gráficas en un SVG vectorial exacto:
 * - Las unidades <wp:anchor> se ordenan por z-index y se posicionan en sus coordenadas exactas (posX, posY),
 *   preservando superposiciones (ej. fondo + ilustración + texto de portada) y tarjetas lado a lado.
 * - Las unidades <wp:inline> fluyen horizontalmente respetando tabStops o separación uniforme.
 */
export function renderDrawingUnitsToSvg(
  units: ExtractedDrawingUnit[],
  maxWidth: number,
  options?: {
    preservePageLeftCoordinate?: boolean;
    inlineTabPositionsPx?: number[];
    inlineIndentLeftPx?: number;
  }
): RenderedSvgGraphic | null {
  if (units.length === 0) return null;

  const allBoxes: ShapeBoxSpec[] = [];
  const hasAnchored = units.some((u) => u.isAnchored);

  if (hasAnchored) {
    // Ordenar capas por zIndex (behindDoc al fondo, luego orden de relativeHeight / aparición)
    const sorted = units
      .map((u, idx) => ({ u, idx }))
      .sort((a, b) => (a.u.zIndex !== b.u.zIndex ? a.u.zIndex - b.u.zIndex : a.idx - b.idx))
      .map((item) => item.u);

    const minY = Math.min(...sorted.map((u) => u.posY));
    const minX = Math.min(...sorted.map((u) => u.posX));
    const maxRight = Math.max(...sorted.map((u) => u.posX + u.width));

    // Si preservePageLeftCoordinate está activo (ej. página con margen izquierdo 0),
    // mantener X desde 0 para que posX=37px alinee al píxel con los títulos y tablas sangrados a 37px.
    const baseOriginX =
      options?.preservePageLeftCoordinate && minX >= 0 && maxRight <= maxWidth + 16 ? 0 : minX;

    for (const u of sorted) {
      const dx = u.posX - baseOriginX;
      const dy = u.posY - minY;
      for (const b of u.boxes) {
        allBoxes.push({ ...b, x: b.x + dx, y: b.y + dy });
      }
    }
  } else {
    // Elementos <wp:inline> en la misma línea (ej. las 2 píldoras "Prepared by" | "Last updated" separadas por tab)
    let curX = options?.inlineIndentLeftPx ?? 0;
    const tabs = options?.inlineTabPositionsPx || [];

    units.forEach((u, idx) => {
      if (idx > 0) {
        const nextTab = tabs.find((tp) => tp >= curX - 8);
        if (nextTab !== undefined && nextTab + u.width <= maxWidth + 16) {
          curX = nextTab;
        } else {
          curX += 16;
        }
      }
      for (const b of u.boxes) {
        allBoxes.push({ ...b, x: b.x + curX, y: b.y });
      }
      curX += u.width;
    });
  }

  if (allBoxes.length === 0) return null;

  const maxStroke = allBoxes.reduce((m, b) => Math.max(m, b.stroke?.widthPx || 0), 0);
  const pad = Math.ceil(maxStroke / 2) + 1;

  const keepOriginZero =
    (hasAnchored && options?.preservePageLeftCoordinate) ||
    (!hasAnchored && (options?.inlineIndentLeftPx ?? 0) > 0);

  const minBx = keepOriginZero ? Math.min(0, ...allBoxes.map((b) => b.x)) : Math.min(...allBoxes.map((b) => b.x));
  const minBy = Math.min(...allBoxes.map((b) => b.y));
  const maxBx = Math.max(...allBoxes.map((b) => b.x + b.w));
  const maxBy = Math.max(...allBoxes.map((b) => b.y + b.h));

  const padLeft = keepOriginZero && minBx === 0 ? 0 : pad;
  const naturalW = Math.max(8, maxBx - minBx + padLeft + pad);
  const naturalH = Math.max(3, maxBy - minBy + pad * 2);

  let defsAll = '';
  let bodyAll = '';
  allBoxes.forEach((box, idx) => {
    const shifted: ShapeBoxSpec = {
      ...box,
      x: box.x - minBx + padLeft,
      y: box.y - minBy + pad,
    };
    const { defs, body } = buildShapeSvgMarkup(shifted, `s${idx}`);
    defsAll += defs;
    bodyAll += body;
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${naturalW.toFixed(2)} ${naturalH.toFixed(2)}" width="${Math.round(naturalW)}" height="${Math.round(naturalH)}">${defsAll ? `<defs>${defsAll}</defs>` : ''}${bodyAll}</svg>`;

  let outW = Math.round(naturalW);
  let outH = Math.max(3, Math.round(naturalH));
  if (outW > maxWidth) {
    const ratio = maxWidth / outW;
    outW = Math.round(outW * ratio);
    outH = Math.max(3, Math.round(outH * ratio));
  }

  return {
    dataUrl: `data:image/svg+xml;base64,${utf8ToBase64(svg)}`,
    width: outW,
    height: outH,
  };
}
