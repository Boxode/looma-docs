import JSZip from 'jszip';
import {
  ElementType,
  IElement,
  PaperDirection,
  RowFlex,
  TableBorder,
  TdBorder,
  TitleLevel,
  VerticalAlign,
} from '@hufe921/canvas-editor';
import { getEditorInstance, refreshCatalog } from '@/modules/editor/core/editorRef';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { PagePaperSize } from '@/modules/document/types';
import { checkDocumentFonts } from '@/modules/fonts/services/fontCheckService';
import {
  cleanDocxText,
  DrawingColorContext,
  DrawingStyleLookup,
  ExtractedDrawingUnit,
  extractDrawingShapeUnit,
  renderDrawingUnitsToSvg,
} from './docxDrawingRenderer';

type ITr = NonNullable<IElement['trList']>[number];
type ITd = ITr['tdList'][number];

interface ParsedStyleDef {
  id: string;
  basedOn?: string;
  font?: string;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikeout?: boolean;
  color?: string;
  rowFlex?: RowFlex;
  rowMargin?: number;
  spacingBefore?: number;
  spacingAfter?: number;
  indentLeft?: number;
  indentRight?: number;
  indentFirstLine?: number;
  headingLevel?: TitleLevel;
  hasBottomBorder?: boolean;
}

interface NumberingLevelDef {
  numFmt: string;
  lvlText: string;
  start: number;
  isHollowBullet: boolean;
  indentLeftPx?: number;
  hangingPx?: number;
  color?: string;
  sizePx?: number;
}

interface DocxParseContext {
  mediaByRId: Record<string, string>;
  stylesById: Record<string, ParsedStyleDef>;
  defaultParagraphStyleId: string | null;
  defaultFont: string;
  defaultSize: number;
  defaultColor?: string;
  majorFont: string;
  minorFont: string;
  themeColors: Record<string, string>;
  numberingByNumId: Record<string, Record<number, NumberingLevelDef>>;
  numberingCounters: Record<string, number>;
  pageMarginLeft: number;
  pageMarginTop: number;
  maxImageWidth: number;
  usedFonts: Set<string>;
  lastTablePlainText: string;
}

interface ParagraphInspection {
  el: Element;
  hasVisibleText: boolean;
  hasSectionBreak: boolean;
  sectionBreakIsNextPage: boolean;
  sectionTopMarginPx: number | null;
  hasExplicitPageBreak: boolean;
  estimatedEmptyHeightPx: number;
  wrapNoneUnits: ExtractedDrawingUnit[];
  onlyWrapNoneGraphics: boolean;
}

const WORD_HIGHLIGHT_MAP: Record<string, string> = {
  yellow: '#FEF08A',
  green: '#86EFAC',
  cyan: '#A5F3FC',
  magenta: '#F5D0FE',
  blue: '#BFDBFE',
  red: '#FECACA',
  darkBlue: '#1E3A8A',
  darkCyan: '#155E75',
  darkGreen: '#166534',
  darkMagenta: '#701A75',
  darkRed: '#991B1B',
  darkYellow: '#A16207',
  darkGray: '#64748B',
  lightGray: '#E2E8F0',
  black: '#0F172A',
};

function base64ToUtf8(base64: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

/** Convierte medios puntos OpenXML (w:sz) a píxeles CSS a 96 DPI (pt * 96 / 72) */
function halfPointsToPx(halfPts: number): number {
  const pts = halfPts / 2;
  return Math.max(8, Math.min(120, Math.round(pts * (96 / 72))));
}

function twipsToPx(twips: number): number {
  return Math.round(twips / 15);
}

function localTagName(node: Node): string {
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const raw = el.localName || el.nodeName;
  const idx = raw.indexOf(':');
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}

function getDirectChild(parent: Element, name: string): Element | null {
  for (let i = 0; i < parent.childNodes.length; i++) {
    const child = parent.childNodes[i];
    if (child.nodeType === 1 && localTagName(child) === name) {
      return child as Element;
    }
  }
  return null;
}

function getDirectChildren(parent: Element, name: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i++) {
    const child = parent.childNodes[i];
    if (child.nodeType === 1 && localTagName(child) === name) {
      out.push(child as Element);
    }
  }
  return out;
}

function getFirstDescendant(parent: Element, name: string): Element | null {
  const stack: Element[] = [parent];
  while (stack.length > 0) {
    const cur = stack.shift()!;
    for (let i = 0; i < cur.childNodes.length; i++) {
      const child = cur.childNodes[i];
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      const tag = localTagName(el);
      if (tag === name) return el;
      if (tag !== 'Fallback') {
        stack.push(el);
      }
    }
  }
  return null;
}

function getAllDescendants(parent: Element, name: string): Element[] {
  const results: Element[] = [];
  const walk = (node: Element) => {
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i];
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      const tag = localTagName(el);
      if (tag === 'Fallback') continue;
      if (tag === name) {
        results.push(el);
      }
      walk(el);
    }
  };
  walk(parent);
  return results;
}

function getAttr(el: Element | null, attrName: string): string | null {
  if (!el) return null;
  const direct =
    el.getAttribute(`w:${attrName}`) ??
    el.getAttribute(`r:${attrName}`) ??
    el.getAttribute(`a:${attrName}`) ??
    el.getAttribute(`wp:${attrName}`) ??
    el.getAttribute(attrName);
  if (direct !== null) return direct;
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes[i];
    const local = a.name.includes(':') ? a.name.split(':')[1] : a.name;
    if (local === attrName) return a.value;
  }
  return null;
}

function normalizeHexColor(val: string | null | undefined): string | undefined {
  if (!val) return undefined;
  const clean = val.trim().replace(/^#/, '');
  if (!clean || clean.toLowerCase() === 'auto' || clean.toLowerCase() === 'none') {
    return undefined;
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  return undefined;
}

function applyHexTint(hex: string, tintHex: string | null): string {
  if (!tintHex) return hex;
  const tintByte = parseInt(tintHex, 16);
  if (isNaN(tintByte) || tintByte >= 255) return hex;
  const factor = tintByte / 255;
  const clean = hex.replace('#', '');
  const r = Math.round(parseInt(clean.slice(0, 2), 16) * factor + 255 * (1 - factor));
  const g = Math.round(parseInt(clean.slice(2, 4), 16) * factor + 255 * (1 - factor));
  const b = Math.round(parseInt(clean.slice(4, 6), 16) * factor + 255 * (1 - factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}

function resolveThemeFont(rawFont: string | null | undefined, ctx: DocxParseContext): string | undefined {
  if (!rawFont) return undefined;
  const trimmed = rawFont.trim();
  if (!trimmed) return undefined;
  if (trimmed === '+mj-lt' || trimmed === '+mj-ea' || trimmed === '+mj-cs') {
    return ctx.majorFont;
  }
  if (trimmed === '+mn-lt' || trimmed === '+mn-ea' || trimmed === '+mn-cs') {
    return ctx.minorFont;
  }
  return trimmed;
}

function parseColorElement(colorEl: Element | null, themeColors: Record<string, string>): string | undefined {
  if (!colorEl) return undefined;
  const direct = normalizeHexColor(getAttr(colorEl, 'val'));
  if (direct) return direct;
  const themeKey = getAttr(colorEl, 'themeColor');
  if (themeKey && themeColors[themeKey]) {
    return applyHexTint(themeColors[themeKey], getAttr(colorEl, 'themeTint'));
  }
  return undefined;
}

function parseShadingColor(shdEl: Element | null, themeColors: Record<string, string>): string | undefined {
  if (!shdEl) return undefined;
  const direct = normalizeHexColor(getAttr(shdEl, 'fill'));
  if (direct && direct !== '#FFFFFF') return direct;
  const themeFill = getAttr(shdEl, 'themeFill');
  if (themeFill && themeColors[themeFill]) {
    const tinted = applyHexTint(themeColors[themeFill], getAttr(shdEl, 'themeFillTint'));
    if (tinted !== '#FFFFFF') return tinted;
  }
  return undefined;
}

function parseRunProps(rPr: Element | null, ctx: DocxParseContext): Partial<ParsedStyleDef> & {
  highlight?: string;
  vertAlign?: 'superscript' | 'subscript';
} {
  const out: Partial<ParsedStyleDef> & {
    highlight?: string;
    vertAlign?: 'superscript' | 'subscript';
  } = {};
  if (!rPr) return out;

  const bTag = getDirectChild(rPr, 'b');
  if (bTag) {
    const v = getAttr(bTag, 'val');
    out.bold = v !== '0' && v !== 'false';
  }

  const iTag = getDirectChild(rPr, 'i');
  if (iTag) {
    const v = getAttr(iTag, 'val');
    out.italic = v !== '0' && v !== 'false';
  }

  const uTag = getDirectChild(rPr, 'u');
  if (uTag) {
    const v = getAttr(uTag, 'val');
    out.underline = v !== 'none' && v !== '0' && v !== 'false';
  }

  const strikeTag = getDirectChild(rPr, 'strike') || getDirectChild(rPr, 'dstrike');
  if (strikeTag) {
    const v = getAttr(strikeTag, 'val');
    out.strikeout = v !== '0' && v !== 'false';
  }

  const rFonts = getDirectChild(rPr, 'rFonts');
  if (rFonts) {
    const asciiTheme = getAttr(rFonts, 'asciiTheme') || getAttr(rFonts, 'hAnsiTheme');
    const explicit =
      getAttr(rFonts, 'ascii') ||
      getAttr(rFonts, 'hAnsi') ||
      getAttr(rFonts, 'cs') ||
      getAttr(rFonts, 'eastAsia');
    if (explicit) {
      out.font = resolveThemeFont(explicit, ctx);
    } else if (asciiTheme) {
      out.font = asciiTheme.startsWith('major') ? ctx.majorFont : ctx.minorFont;
    }
  }

  const szTag = getDirectChild(rPr, 'sz') || getDirectChild(rPr, 'szCs');
  const szVal = getAttr(szTag, 'val');
  if (szVal && !isNaN(Number(szVal))) {
    out.size = halfPointsToPx(Number(szVal));
  }

  const colorTag = getDirectChild(rPr, 'color');
  const parsedColor = parseColorElement(colorTag, ctx.themeColors);
  if (parsedColor) out.color = parsedColor;

  const hlTag = getDirectChild(rPr, 'highlight');
  const hlVal = getAttr(hlTag, 'val');
  if (hlVal && hlVal !== 'none' && WORD_HIGHLIGHT_MAP[hlVal]) {
    out.highlight = WORD_HIGHLIGHT_MAP[hlVal];
  } else {
    const shdFill = parseShadingColor(getDirectChild(rPr, 'shd'), ctx.themeColors);
    if (shdFill) out.highlight = shdFill;
  }

  const vertTag = getDirectChild(rPr, 'vertAlign');
  const vertVal = getAttr(vertTag, 'val');
  if (vertVal === 'superscript' || vertVal === 'subscript') {
    out.vertAlign = vertVal;
  }

  return out;
}

function parseParagraphIndentAndSpacing(pPr: Element | null): {
  spacingBefore?: number;
  spacingAfter?: number;
  rowMargin?: number;
  indentLeft?: number;
  indentRight?: number;
  indentFirstLine?: number;
} {
  const res: {
    spacingBefore?: number;
    spacingAfter?: number;
    rowMargin?: number;
    indentLeft?: number;
    indentRight?: number;
    indentFirstLine?: number;
  } = {};
  if (!pPr) return res;

  const spacing = getDirectChild(pPr, 'spacing');
  if (spacing) {
    const beforeVal = getAttr(spacing, 'before');
    const afterVal = getAttr(spacing, 'after');
    const lineVal = getAttr(spacing, 'line');
    const lineRule = getAttr(spacing, 'lineRule') || 'auto';

    if (beforeVal !== null && !isNaN(Number(beforeVal))) {
      res.spacingBefore = Math.max(0, Math.min(120, twipsToPx(Number(beforeVal))));
    }
    if (afterVal !== null && !isNaN(Number(afterVal))) {
      res.spacingAfter = Math.max(0, Math.min(120, twipsToPx(Number(afterVal))));
    }
    if (lineVal !== null && !isNaN(Number(lineVal)) && Number(lineVal) > 0) {
      if (lineRule === 'auto') {
        // canvas-editor multiplica defaultBasicRowMarginHeight (8px) * rowMargin,
        // donde rowMargin=1 equivale a interlineado sencillo (~1.15x de Word)
        const wordMultiple = Number(lineVal) / 240;
        res.rowMargin = Number(Math.max(0.75, Math.min(3.0, wordMultiple * 0.92)).toFixed(2));
      }
    }
  }

  const ind = getDirectChild(pPr, 'ind');
  if (ind) {
    const leftVal = getAttr(ind, 'left') ?? getAttr(ind, 'start');
    const rightVal = getAttr(ind, 'right') ?? getAttr(ind, 'end');
    const firstLineVal = getAttr(ind, 'firstLine');
    const hangingVal = getAttr(ind, 'hanging');

    if (leftVal !== null && !isNaN(Number(leftVal))) {
      res.indentLeft = Math.max(0, twipsToPx(Number(leftVal)));
    }
    if (rightVal !== null && !isNaN(Number(rightVal))) {
      res.indentRight = Math.max(0, twipsToPx(Number(rightVal)));
    }
    if (hangingVal !== null && !isNaN(Number(hangingVal)) && Number(hangingVal) > 0) {
      res.indentFirstLine = -twipsToPx(Number(hangingVal));
    } else if (firstLineVal !== null && !isNaN(Number(firstLineVal))) {
      res.indentFirstLine = twipsToPx(Number(firstLineVal));
    }
  }

  return res;
}

function resolveStyleChain(styleId: string | null, ctx: DocxParseContext): ParsedStyleDef {
  const effectiveId = styleId || ctx.defaultParagraphStyleId;
  if (!effectiveId || !ctx.stylesById[effectiveId]) {
    return {
      id: '',
      font: ctx.defaultFont,
      size: ctx.defaultSize,
      color: ctx.defaultColor,
    };
  }
  const chain: ParsedStyleDef[] = [];
  const visited = new Set<string>();
  let curId: string | undefined = effectiveId;
  while (curId && ctx.stylesById[curId] && !visited.has(curId)) {
    visited.add(curId);
    chain.unshift(ctx.stylesById[curId]);
    curId = ctx.stylesById[curId].basedOn;
  }
  const merged: ParsedStyleDef = {
    id: effectiveId,
    font: ctx.defaultFont,
    size: ctx.defaultSize,
    color: ctx.defaultColor,
  };
  for (const s of chain) {
    if (s.font !== undefined) merged.font = s.font;
    if (s.size !== undefined) merged.size = s.size;
    if (s.bold !== undefined) merged.bold = s.bold;
    if (s.italic !== undefined) merged.italic = s.italic;
    if (s.underline !== undefined) merged.underline = s.underline;
    if (s.strikeout !== undefined) merged.strikeout = s.strikeout;
    if (s.color !== undefined) merged.color = s.color;
    if (s.rowFlex !== undefined) merged.rowFlex = s.rowFlex;
    if (s.rowMargin !== undefined) merged.rowMargin = s.rowMargin;
    if (s.spacingBefore !== undefined) merged.spacingBefore = s.spacingBefore;
    if (s.spacingAfter !== undefined) merged.spacingAfter = s.spacingAfter;
    if (s.indentLeft !== undefined) merged.indentLeft = s.indentLeft;
    if (s.indentRight !== undefined) merged.indentRight = s.indentRight;
    if (s.indentFirstLine !== undefined) merged.indentFirstLine = s.indentFirstLine;
    if (s.headingLevel !== undefined) merged.headingLevel = s.headingLevel;
    if (s.hasBottomBorder !== undefined) merged.hasBottomBorder = s.hasBottomBorder;
  }
  return merged;
}

function makeDrawingColorContext(ctx: DocxParseContext): DrawingColorContext {
  return {
    themeColors: ctx.themeColors,
    mediaByRId: ctx.mediaByRId,
    defaultFont: ctx.defaultFont,
    defaultSizePx: ctx.defaultSize,
    majorFont: ctx.majorFont,
    minorFont: ctx.minorFont,
    usedFonts: ctx.usedFonts,
    resolveStyle: (styleId: string | null): DrawingStyleLookup => {
      const st = resolveStyleChain(styleId, ctx);
      return {
        font: st.font,
        sizePx: st.size,
        bold: st.bold,
        italic: st.italic,
        color: st.color,
        indentLeftPx: st.indentLeft,
        indentRightPx: st.indentRight,
        spaceBeforePx: st.spacingBefore,
        spaceAfterPx: st.spacingAfter,
      };
    },
  };
}

function clampImageDimensions(
  rawWidth: number,
  rawHeight: number,
  maxWidth: number
): { width: number; height: number } {
  let width = Math.max(12, Math.round(rawWidth));
  let height = Math.max(12, Math.round(rawHeight));
  if (width > maxWidth) {
    const ratio = maxWidth / width;
    width = Math.round(width * ratio);
    height = Math.max(12, Math.round(height * ratio));
  }
  return { width, height };
}

function parseCssSizeToPx(styleStr: string, prop: 'width' | 'height'): number | null {
  const regex = new RegExp(`${prop}\\s*:\\s*([0-9.]+)\\s*(pt|px|in|cm|mm)?`, 'i');
  const match = styleStr.match(regex);
  if (!match) return null;
  const val = parseFloat(match[1]);
  if (isNaN(val) || val <= 0) return null;
  const unit = (match[2] || 'pt').toLowerCase();
  if (unit === 'pt') return Math.round((val * 96) / 72);
  if (unit === 'in') return Math.round(val * 96);
  if (unit === 'cm') return Math.round((val * 96) / 2.54);
  if (unit === 'mm') return Math.round((val * 96) / 25.4);
  return Math.round(val);
}

function parseGraphicNode(
  graphicEl: Element,
  ctx: DocxParseContext,
  rowFlex: RowFlex,
  collectedShapeUnits: ExtractedDrawingUnit[]
): IElement[] {
  const out: IElement[] = [];

  if (localTagName(graphicEl) === 'drawing') {
    const unit = extractDrawingShapeUnit(graphicEl, makeDrawingColorContext(ctx), true);
    if (unit) {
      collectedShapeUnits.push(unit);
      return out;
    }
  } else {
    const innerDrawing = getFirstDescendant(graphicEl, 'drawing');
    if (innerDrawing) {
      const unit = extractDrawingShapeUnit(innerDrawing, makeDrawingColorContext(ctx), true);
      if (unit) {
        collectedShapeUnits.push(unit);
        return out;
      }
    }
  }

  // Imágenes <wp:inline><pic:pic> directas
  const seenRIds = new Set<string>();
  const blips = getAllDescendants(graphicEl, 'blip');
  for (const blip of blips) {
    const rId = getAttr(blip, 'embed') || getAttr(blip, 'link');
    if (!rId || seenRIds.has(rId) || !ctx.mediaByRId[rId]) continue;
    seenRIds.add(rId);

    let width = 360;
    let height = 220;
    const extent = getFirstDescendant(graphicEl, 'extent') || getFirstDescendant(graphicEl, 'ext');
    if (extent) {
      const cx = Number(getAttr(extent, 'cx'));
      const cy = Number(getAttr(extent, 'cy'));
      if (cx > 0 && cy > 0) {
        width = cx / 9525;
        height = cy / 9525;
      }
    }

    const clamped = clampImageDimensions(width, height, ctx.maxImageWidth);
    out.push({
      type: ElementType.IMAGE,
      value: ctx.mediaByRId[rId],
      width: clamped.width,
      height: clamped.height,
      rowFlex,
    });
  }

  // Imágenes VML (<v:imagedata>)
  const vmlImages = getAllDescendants(graphicEl, 'imagedata');
  for (const vImg of vmlImages) {
    const rId = getAttr(vImg, 'id') || getAttr(vImg, 'relid');
    if (!rId || seenRIds.has(rId) || !ctx.mediaByRId[rId]) continue;
    seenRIds.add(rId);

    let width = 360;
    let height = 220;
    const styleStr = vImg.parentElement?.getAttribute('style') || '';
    const cssW = parseCssSizeToPx(styleStr, 'width');
    const cssH = parseCssSizeToPx(styleStr, 'height');
    if (cssW) width = cssW;
    if (cssH) height = cssH;

    const clamped = clampImageDimensions(width, height, ctx.maxImageWidth);
    out.push({
      type: ElementType.IMAGE,
      value: ctx.mediaByRId[rId],
      width: clamped.width,
      height: clamped.height,
      rowFlex,
    });
  }

  if (out.length === 0 && seenRIds.size === 0) {
    const txbxList = getAllDescendants(graphicEl, 'txbxContent');
    for (const txbx of txbxList) {
      out.push(...parseBlockContainer(txbx, ctx));
    }
  }

  return out;
}

interface ParagraphLayoutAttrs {
  rowFlex: RowFlex;
  rowMargin?: number;
  spacingBefore?: number;
  spacingAfter?: number;
  indentLeft?: number;
  indentRight?: number;
  indentFirstLine?: number;
}

function applyParagraphAttrsToElement(el: IElement, attrs: ParagraphLayoutAttrs): IElement {
  el.rowFlex = attrs.rowFlex;
  if (attrs.rowMargin !== undefined) el.rowMargin = attrs.rowMargin;
  if (attrs.spacingBefore !== undefined && attrs.spacingBefore > 0) {
    el.spacingBefore = attrs.spacingBefore;
  }
  if (attrs.spacingAfter !== undefined && attrs.spacingAfter > 0) {
    el.spacingAfter = attrs.spacingAfter;
  }
  if (attrs.indentLeft !== undefined && attrs.indentLeft > 0) {
    el.indentLeft = attrs.indentLeft;
  }
  if (attrs.indentRight !== undefined && attrs.indentRight > 0) {
    el.indentRight = attrs.indentRight;
  }
  if (attrs.indentFirstLine !== undefined && attrs.indentFirstLine !== 0) {
    el.indentFirstLine = attrs.indentFirstLine;
  }
  return el;
}

function parseRunNode(
  rNode: Element,
  baseStyle: ParsedStyleDef,
  paraAttrs: ParagraphLayoutAttrs,
  ctx: DocxParseContext,
  collectedShapeUnits: ExtractedDrawingUnit[]
): IElement[] {
  const result: IElement[] = [];

  const rPr = getDirectChild(rNode, 'rPr');
  const rStyleId = getAttr(rPr ? getDirectChild(rPr, 'rStyle') : null, 'val');
  const charStyle = rStyleId ? resolveStyleChain(rStyleId, ctx) : null;
  const localProps = parseRunProps(rPr, ctx);

  const font = localProps.font || charStyle?.font || baseStyle.font || ctx.defaultFont;
  const size = localProps.size ?? charStyle?.size ?? baseStyle.size ?? ctx.defaultSize;
  const bold = localProps.bold ?? charStyle?.bold ?? baseStyle.bold ?? false;
  const italic = localProps.italic ?? charStyle?.italic ?? baseStyle.italic ?? false;
  const underline = localProps.underline ?? charStyle?.underline ?? baseStyle.underline ?? false;
  const strikeout = localProps.strikeout ?? charStyle?.strikeout ?? baseStyle.strikeout ?? false;
  const color = localProps.color ?? charStyle?.color ?? baseStyle.color;
  const highlight = localProps.highlight;
  const vertAlign = localProps.vertAlign;

  if (font) {
    ctx.usedFonts.add(font);
  }

  for (let i = 0; i < rNode.childNodes.length; i++) {
    const child = rNode.childNodes[i];
    if (child.nodeType !== 1) continue;
    const el = child as Element;
    const name = localTagName(el);

    if (name === 'rPr' || name === 'instrText') continue;

    if (name === 'drawing' || name === 'pict') {
      result.push(...parseGraphicNode(el, ctx, paraAttrs.rowFlex, collectedShapeUnits));
    } else if (name === 'AlternateContent') {
      const choice = getDirectChild(el, 'Choice');
      const fallback = getDirectChild(el, 'Fallback');
      const beforeCount = collectedShapeUnits.length;
      const choiceEls = choice
        ? parseGraphicNode(choice, ctx, paraAttrs.rowFlex, collectedShapeUnits)
        : [];
      if (choiceEls.length > 0 || collectedShapeUnits.length > beforeCount) {
        result.push(...choiceEls);
      } else if (fallback) {
        result.push(...parseGraphicNode(fallback, ctx, paraAttrs.rowFlex, collectedShapeUnits));
      }
    } else if (name === 'br') {
      const brType = getAttr(el, 'type');
      if (brType === 'page') {
        result.push({ type: ElementType.PAGE_BREAK, value: '' });
      } else {
        result.push(applyParagraphAttrsToElement({ type: ElementType.TEXT, value: '\n' }, paraAttrs));
      }
    } else if (name === 'tab') {
      result.push(
        applyParagraphAttrsToElement(
          {
            type: ElementType.TEXT,
            value: '    ',
            font,
            size,
          },
          paraAttrs
        )
      );
    } else if (name === 't') {
      const text = cleanDocxText(el.textContent || '');
      if (text.length > 0) {
        const elementType =
          vertAlign === 'superscript'
            ? ElementType.SUPERSCRIPT
            : vertAlign === 'subscript'
            ? ElementType.SUBSCRIPT
            : ElementType.TEXT;

        result.push(
          applyParagraphAttrsToElement(
            {
              type: elementType,
              value: text,
              font,
              size,
              bold,
              italic,
              underline,
              strikeout,
              color,
              highlight,
            },
            paraAttrs
          )
        );
      }
    }
  }

  return result;
}

function formatListMarker(levelDef: NumberingLevelDef, count: number): string {
  if (levelDef.numFmt === 'bullet') {
    return levelDef.isHollowBullet ? '○  ' : '●  ';
  }
  if (levelDef.numFmt === 'lowerLetter') {
    const ch = String.fromCharCode(97 + ((count - 1) % 26));
    return `${ch}.  `;
  }
  if (levelDef.numFmt === 'upperLetter') {
    const ch = String.fromCharCode(65 + ((count - 1) % 26));
    return `${ch}.  `;
  }
  const tpl = levelDef.lvlText || '%1.';
  if (tpl.includes('%')) {
    return `${tpl.replace(/%\d+/g, String(count))}  `;
  }
  return `${count}.  `;
}

function isGhostDuplicateShapeUnit(unit: ExtractedDrawingUnit, ctx: DocxParseContext): boolean {
  // Descartar cuadros de texto fantasma con desplazamiento vertical muy negativo (hacia la página anterior)
  // sin relleno ni borde que duplican texto de la tabla precedente (ej. artefactos de conversión PDF→DOCX)
  if (unit.isAnchored && unit.behindDoc && !unit.hasVisualFrame && unit.posY < -80) {
    if (!unit.plainText) return true;
    const probe = unit.plainText.slice(0, 28).toLowerCase();
    if (probe && ctx.lastTablePlainText.includes(probe)) {
      return true;
    }
    return true;
  }
  return false;
}

function parseParagraphNode(
  pNode: Element,
  ctx: DocxParseContext,
  extraMergedUnits: ExtractedDrawingUnit[] = [],
  extraTopSpacingPx = 0
): IElement[] {
  const elements: IElement[] = [];

  const pPr = getDirectChild(pNode, 'pPr');
  const pStyleId = getAttr(pPr ? getDirectChild(pPr, 'pStyle') : null, 'val');
  const styleDef = resolveStyleChain(pStyleId, ctx);
  const localIndSp = parseParagraphIndentAndSpacing(pPr);

  let rowFlex: RowFlex = styleDef.rowFlex ?? RowFlex.LEFT;
  const rowMargin = localIndSp.rowMargin ?? styleDef.rowMargin;
  let spacingBefore = (localIndSp.spacingBefore ?? styleDef.spacingBefore ?? 0) + extraTopSpacingPx;
  const spacingAfter = localIndSp.spacingAfter ?? styleDef.spacingAfter;
  let indentLeft = localIndSp.indentLeft ?? styleDef.indentLeft;
  const indentRight = localIndSp.indentRight ?? styleDef.indentRight;
  let indentFirstLine = localIndSp.indentFirstLine ?? styleDef.indentFirstLine;

  let headingLevel: TitleLevel | undefined = styleDef.headingLevel;
  let hasBottomBorder = Boolean(styleDef.hasBottomBorder);
  let numId: string | null = null;
  let ilvl = 0;
  let pageBreakBefore = false;
  let paragraphDefaultSize = styleDef.size || ctx.defaultSize;
  const tabPositionsPx: number[] = [];

  if (pPr) {
    const jcVal = getAttr(getDirectChild(pPr, 'jc'), 'val');
    if (jcVal === 'center') rowFlex = RowFlex.CENTER;
    else if (jcVal === 'right' || jcVal === 'end') rowFlex = RowFlex.RIGHT;
    else if (jcVal === 'both' || jcVal === 'distribute') rowFlex = RowFlex.ALIGNMENT;
    else if (jcVal === 'left' || jcVal === 'start') rowFlex = RowFlex.LEFT;

    const pBdr = getDirectChild(pPr, 'pBdr');
    if (pBdr) {
      const bottomB = getDirectChild(pBdr, 'bottom');
      const bVal = getAttr(bottomB, 'val');
      if (bottomB && bVal && bVal !== 'none' && bVal !== 'nil') {
        hasBottomBorder = true;
      }
    }

    const outlineLvl = getDirectChild(pPr, 'outlineLvl');
    const lvlVal = getAttr(outlineLvl, 'val');
    if (lvlVal !== null && !isNaN(Number(lvlVal))) {
      const n = Number(lvlVal);
      if (n === 0) headingLevel = TitleLevel.FIRST;
      else if (n === 1) headingLevel = TitleLevel.SECOND;
      else if (n === 2) headingLevel = TitleLevel.THIRD;
    }

    const numPr = getDirectChild(pPr, 'numPr');
    if (numPr) {
      const rawNumId = getAttr(getDirectChild(numPr, 'numId'), 'val');
      const rawIlvl = Number(getAttr(getDirectChild(numPr, 'ilvl'), 'val') || '0');
      if (rawNumId && rawNumId !== '0') {
        numId = rawNumId;
        ilvl = isNaN(rawIlvl) ? 0 : Math.max(0, rawIlvl);
      }
    }

    const tabsEl = getDirectChild(pPr, 'tabs');
    if (tabsEl) {
      for (const tb of getDirectChildren(tabsEl, 'tab')) {
        const pos = Number(getAttr(tb, 'pos'));
        if (!isNaN(pos) && pos > 0) {
          tabPositionsPx.push(twipsToPx(pos));
        }
      }
    }

    const pRPr = getDirectChild(pPr, 'rPr');
    if (pRPr) {
      const pSz = Number(getAttr(getDirectChild(pRPr, 'sz') || getDirectChild(pRPr, 'szCs'), 'val'));
      if (!isNaN(pSz) && pSz > 0) {
        paragraphDefaultSize = halfPointsToPx(pSz);
      }
    }

    if (getDirectChild(pPr, 'pageBreakBefore')) {
      pageBreakBefore = true;
    }
  }

  // Ajustar sangría izquierda con respecto al margen izquierdo global de la hoja
  if (indentLeft !== undefined) {
    indentLeft = Math.max(0, indentLeft - ctx.pageMarginLeft);
  }

  // Aplicar geometría de lista numerada/viñeta (numId, ilvl) con sangría francesa exacta
  let listPrefixElement: IElement | null = null;
  if (numId) {
    const levelDef =
      ctx.numberingByNumId[numId]?.[ilvl] ||
      ctx.numberingByNumId[numId]?.[0] || {
        numFmt: 'bullet',
        lvlText: '•',
        start: 1,
        isHollowBullet: ilvl > 0,
      };

    if (indentLeft === undefined && levelDef.indentLeftPx !== undefined) {
      indentLeft = Math.max(0, levelDef.indentLeftPx - ctx.pageMarginLeft);
    }
    if (indentFirstLine === undefined && levelDef.hangingPx !== undefined) {
      indentFirstLine = -levelDef.hangingPx;
    }

    // Reiniciar subniveles más profundos cuando avanza un nivel padre
    for (let deeper = ilvl + 1; deeper <= 8; deeper++) {
      delete ctx.numberingCounters[`${numId}:${deeper}`];
    }
    const counterKey = `${numId}:${ilvl}`;
    const nextVal =
      ctx.numberingCounters[counterKey] !== undefined
        ? ctx.numberingCounters[counterKey] + 1
        : levelDef.start;
    ctx.numberingCounters[counterKey] = nextVal;

    const markerText = formatListMarker(levelDef, nextVal);
    listPrefixElement = {
      type: ElementType.TEXT,
      value: markerText,
      font: styleDef.font || ctx.defaultFont,
      size: levelDef.numFmt === 'bullet' ? Math.max(10, paragraphDefaultSize - 2) : paragraphDefaultSize,
      color: levelDef.color || styleDef.color || '#0E1A37',
    };
  }

  if (!headingLevel && pStyleId) {
    const s = pStyleId.toLowerCase();
    if (s.includes('heading1') || s.includes('titulo1') || s.includes('ttulo1') || s === '1') {
      headingLevel = TitleLevel.FIRST;
    } else if (s.includes('heading2') || s.includes('titulo2') || s.includes('ttulo2') || s === '2') {
      headingLevel = TitleLevel.SECOND;
    } else if (s.includes('heading3') || s.includes('titulo3') || s.includes('ttulo3') || s === '3') {
      headingLevel = TitleLevel.THIRD;
    }
  }

  if (pageBreakBefore) {
    elements.push({ type: ElementType.PAGE_BREAK, value: '' });
    spacingBefore = Math.max(spacingBefore, 24);
  }

  const paraAttrs: ParagraphLayoutAttrs = {
    rowFlex,
    rowMargin,
    spacingBefore: spacingBefore > 0 ? spacingBefore : undefined,
    spacingAfter,
    indentLeft,
    indentRight,
    indentFirstLine,
  };

  const runElements: IElement[] = [];
  const rawShapeUnits: ExtractedDrawingUnit[] = [];

  const processInlineNodes = (parent: Element) => {
    for (let i = 0; i < parent.childNodes.length; i++) {
      const child = parent.childNodes[i];
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      const name = localTagName(el);

      if (name === 'r') {
        runElements.push(...parseRunNode(el, styleDef, paraAttrs, ctx, rawShapeUnits));
      } else if (name === 'hyperlink') {
        const innerRuns = getAllDescendants(el, 'r');
        for (const r of innerRuns) {
          const parsed = parseRunNode(r, styleDef, paraAttrs, ctx, rawShapeUnits);
          parsed.forEach((p) => {
            if (p.type === ElementType.TEXT) {
              p.color = p.color || '#185ABD';
              p.underline = true;
            }
          });
          runElements.push(...parsed);
        }
      } else if (name === 'ins' || name === 'smartTag') {
        processInlineNodes(el);
      } else if (name === 'sdt') {
        const sdtContent = getDirectChild(el, 'sdtContent');
        if (sdtContent) processInlineNodes(sdtContent);
      } else if (name === 'AlternateContent') {
        const choice = getDirectChild(el, 'Choice');
        const fallback = getDirectChild(el, 'Fallback');
        const beforeCount = rawShapeUnits.length;
        const choiceEls = choice
          ? parseGraphicNode(choice, ctx, paraAttrs.rowFlex, rawShapeUnits)
          : [];
        if (choiceEls.length > 0 || rawShapeUnits.length > beforeCount) {
          runElements.push(...choiceEls);
        } else if (fallback) {
          runElements.push(...parseGraphicNode(fallback, ctx, paraAttrs.rowFlex, rawShapeUnits));
        }
      }
    }
  };

  processInlineNodes(pNode);

  const validShapeUnits = [...rawShapeUnits, ...extraMergedUnits].filter(
    (u) => !isGhostDuplicateShapeUnit(u, ctx)
  );

  const hasVisibleBodyText = runElements.some(
    (r) =>
      (r.type === ElementType.TEXT ||
        r.type === ElementType.SUPERSCRIPT ||
        r.type === ElementType.SUBSCRIPT) &&
      typeof r.value === 'string' &&
      r.value.trim().length > 0
  );

  // Si es una lista con texto real, anteponer el marcador exacto (1., 2., ●, ○)
  if (listPrefixElement && hasVisibleBodyText) {
    // Quitar tabulación inicial redundante tras el marcador de lista
    if (
      runElements.length > 0 &&
      runElements[0].type === ElementType.TEXT &&
      runElements[0].value === '    '
    ) {
      runElements.shift();
    }
    runElements.unshift(applyParagraphAttrsToElement(listPrefixElement, paraAttrs));
  }

  let renderedShapeImage: IElement | null = null;
  if (validShapeUnits.length > 0) {
    const rendered = renderDrawingUnitsToSvg(validShapeUnits, ctx.maxImageWidth, {
      preservePageLeftCoordinate: ctx.pageMarginLeft <= 8,
      inlineTabPositionsPx: tabPositionsPx,
      inlineIndentLeftPx: indentLeft ?? 0,
    });
    if (rendered) {
      renderedShapeImage = {
        type: ElementType.IMAGE,
        value: rendered.dataUrl,
        width: rendered.width,
        height: rendered.height,
        rowFlex: RowFlex.LEFT,
      };
    }
  }

  // Caso A: Párrafo exclusivamente gráfico (ej. banner hero, tarjetas 01/02/03, píldoras, línea divisoria 1px)
  if (!hasVisibleBodyText && renderedShapeImage) {
    const isThinDivider = (renderedShapeImage.height || 0) <= 10;
    elements.push(renderedShapeImage);
    elements.push({
      type: ElementType.TEXT,
      value: '\n',
      font: styleDef.font || ctx.defaultFont,
      size: isThinDivider ? 6 : 8,
      rowFlex: RowFlex.LEFT,
      rowMargin: isThinDivider ? 0.35 : 0.5,
    });
    return elements;
  }

  // Caso B: Párrafo con texto (con o sin imagen adicional debajo)
  runElements.push(
    applyParagraphAttrsToElement(
      {
        type: ElementType.TEXT,
        value: '\n',
        font: styleDef.font || ctx.defaultFont,
        size: paragraphDefaultSize,
      },
      paraAttrs
    )
  );

  const containsInlineImage = runElements.some((r) => r.type === ElementType.IMAGE);
  if (headingLevel && hasVisibleBodyText && !containsInlineImage) {
    const defaultTitleSize =
      headingLevel === TitleLevel.FIRST ? 28 : headingLevel === TitleLevel.SECOND ? 19 : 16;
    runElements.forEach((r) => {
      if (!r.size) r.size = defaultTitleSize;
    });
    elements.push({
      type: ElementType.TITLE,
      value: '',
      level: headingLevel,
      rowFlex,
      valueList: runElements,
    });
  } else {
    elements.push(...runElements);
  }

  if (renderedShapeImage) {
    elements.push(renderedShapeImage);
    elements.push({
      type: ElementType.TEXT,
      value: '\n',
      font: styleDef.font || ctx.defaultFont,
      size: 8,
      rowMargin: 0.5,
    });
  }

  if (hasBottomBorder) {
    elements.push({
      type: ElementType.SEPARATOR,
      value: '',
    });
  }

  return elements;
}

function parseSingleBorderSide(
  bordersEl: Element | null,
  side: 'top' | 'right' | 'bottom' | 'left' | 'insideH' | 'insideV',
  themeColors: Record<string, string>
): { active: boolean; color?: string } {
  if (!bordersEl) return { active: false };
  const sideEl = getDirectChild(bordersEl, side);
  if (!sideEl) return { active: false };
  const val = (getAttr(sideEl, 'val') || '').toLowerCase();
  if (!val || val === 'none' || val === 'nil') return { active: false };

  const hex = parseColorElement(sideEl, themeColors);
  // Ignorar bordes blancos invisibles sobre hoja blanca
  if (hex === '#FFFFFF') return { active: false };
  return { active: true, color: hex };
}

function parseTableNode(tblNode: Element, ctx: DocxParseContext): IElement {
  const trList: ITr[] = [];
  const trNodes = getDirectChildren(tblNode, 'tr');
  const tablePlainChunks: string[] = [];

  // 1. Sangría izquierda de la tabla (<w:tblInd>) y bordes globales (<w:tblBorders>)
  let tableTranslateX = 0;
  let globalTop = false;
  let globalBottom = false;
  let globalLeft = false;
  let globalRight = false;
  let globalInsideH = false;
  let globalInsideV = false;
  let tableBorderColor = '#0E1A37';
  let hasAnyGlobalVisibleBorder = false;

  const tblPr = getDirectChild(tblNode, 'tblPr');
  if (tblPr) {
    const tblInd = getDirectChild(tblPr, 'tblInd');
    const indW = Number(getAttr(tblInd, 'w'));
    if (!isNaN(indW) && indW > 0) {
      tableTranslateX = Math.max(0, twipsToPx(indW) - ctx.pageMarginLeft);
    }

    const tblBorders = getDirectChild(tblPr, 'tblBorders');
    if (tblBorders) {
      const bTop = parseSingleBorderSide(tblBorders, 'top', ctx.themeColors);
      const bRight = parseSingleBorderSide(tblBorders, 'right', ctx.themeColors);
      const bBottom = parseSingleBorderSide(tblBorders, 'bottom', ctx.themeColors);
      const bLeft = parseSingleBorderSide(tblBorders, 'left', ctx.themeColors);
      const bInH = parseSingleBorderSide(tblBorders, 'insideH', ctx.themeColors);
      const bInV = parseSingleBorderSide(tblBorders, 'insideV', ctx.themeColors);

      globalTop = bTop.active;
      globalRight = bRight.active;
      globalBottom = bBottom.active;
      globalLeft = bLeft.active;
      globalInsideH = bInH.active;
      globalInsideV = bInV.active;

      const firstColor =
        bTop.color || bBottom.color || bInH.color || bInV.color || bLeft.color || bRight.color;
      if (firstColor) tableBorderColor = firstColor;
      hasAnyGlobalVisibleBorder =
        globalTop || globalRight || globalBottom || globalLeft || globalInsideH || globalInsideV;
    }
  }

  // 2. Anchos exactos de columnas (<w:tblGrid><w:gridCol w:w="..."/>) respetando <w:tblW> y márgenes simétricos
  const colgroup: Array<{ width: number }> = [];
  const maxTableW = Math.max(280, ctx.maxImageWidth - tableTranslateX);
  let targetTableW: number | null = null;
  if (tblPr) {
    const tblW = getDirectChild(tblPr, 'tblW');
    if (tblW) {
      const wType = getAttr(tblW, 'type') || 'dxa';
      const wVal = Number(getAttr(tblW, 'w'));
      if (wVal > 0) {
        if (wType === 'pct') {
          targetTableW = Math.max(120, Math.min(maxTableW, maxTableW * (wVal / 5000)));
        } else if (wType === 'dxa') {
          targetTableW = Math.max(120, Math.min(maxTableW, wVal / 15));
        }
      }
    }
  }

  const tblGrid = getDirectChild(tblNode, 'tblGrid');
  if (tblGrid) {
    const gridCols = getDirectChildren(tblGrid, 'gridCol');
    const rawWidths = gridCols.map((gc) => {
      const wTwips = Number(getAttr(gc, 'w'));
      return wTwips > 0 ? wTwips / 15 : 120;
    });
    const totalRaw = rawWidths.reduce((a, b) => a + b, 0);
    if (totalRaw > 0) {
      // Si la tabla es de ancho completo (pct 100% o >=80% del ancho imprimible), ajustarla al margen derecho exacto
      const desiredW =
        targetTableW !== null
          ? targetTableW
          : totalRaw > maxTableW || totalRaw >= maxTableW * 0.8
          ? maxTableW
          : totalRaw;
      const scale = desiredW / totalRaw;
      let acc = 0;
      rawWidths.forEach((w, idx) => {
        const isLast = idx === rawWidths.length - 1;
        const colW = isLast
          ? Math.max(36, Math.round(desiredW - acc))
          : Math.max(36, Math.round(w * scale));
        acc += colW;
        colgroup.push({ width: colW });
      });
    }
  }

  const activeVMergeByCol: Record<number, ITd> = {};
  let hasPerCellBorders = false;

  trNodes.forEach((trNode, rowIdx) => {
    const tdList: ITd[] = [];
    const tcNodes = getDirectChildren(trNode, 'tc');
    const isFirstRow = rowIdx === 0;
    const isLastRow = rowIdx === trNodes.length - 1;

    let rowHeight = 36;
    const trPr = getDirectChild(trNode, 'trPr');
    if (trPr) {
      const trHeight = getDirectChild(trPr, 'trHeight');
      const hVal = Number(getAttr(trHeight, 'val'));
      if (hVal > 0) {
        rowHeight = Math.max(26, Math.min(420, twipsToPx(hVal)));
      }
    }

    let colCursor = 0;

    tcNodes.forEach((tcNode, tcIdx) => {
      let colspan = 1;
      let backgroundColor: string | undefined = undefined;
      let verticalAlign: VerticalAlign | undefined = VerticalAlign.MIDDLE;
      let vMergeMode: 'restart' | 'continue' | null = null;
      const borderTypes: TdBorder[] = [];
      let cellBorderColor: string | undefined = undefined;

      const isFirstCol = tcIdx === 0;
      const isLastCol = tcIdx === tcNodes.length - 1;

      const tcPr = getDirectChild(tcNode, 'tcPr');
      if (tcPr) {
        const gridSpan = getDirectChild(tcPr, 'gridSpan');
        const spanVal = getAttr(gridSpan, 'val');
        if (spanVal && !isNaN(Number(spanVal))) {
          colspan = Math.max(1, Number(spanVal));
        }

        const vMerge = getDirectChild(tcPr, 'vMerge');
        if (vMerge) {
          const vmVal = getAttr(vMerge, 'val');
          vMergeMode = vmVal === 'restart' ? 'restart' : 'continue';
        }

        backgroundColor = parseShadingColor(getDirectChild(tcPr, 'shd'), ctx.themeColors);

        const vAlign = getDirectChild(tcPr, 'vAlign');
        const vaVal = getAttr(vAlign, 'val');
        if (vaVal === 'center') verticalAlign = VerticalAlign.MIDDLE;
        else if (vaVal === 'bottom') verticalAlign = VerticalAlign.BOTTOM;
        else if (vaVal === 'top') verticalAlign = VerticalAlign.TOP;

        const tcBorders = getDirectChild(tcPr, 'tcBorders');
        if (tcBorders) {
          hasPerCellBorders = true;
          const bt = parseSingleBorderSide(tcBorders, 'top', ctx.themeColors);
          const br = parseSingleBorderSide(tcBorders, 'right', ctx.themeColors);
          const bb = parseSingleBorderSide(tcBorders, 'bottom', ctx.themeColors);
          const bl = parseSingleBorderSide(tcBorders, 'left', ctx.themeColors);

          if (bt.active) borderTypes.push(TdBorder.TOP);
          if (br.active) borderTypes.push(TdBorder.RIGHT);
          if (bb.active) borderTypes.push(TdBorder.BOTTOM);
          if (bl.active) borderTypes.push(TdBorder.LEFT);

          cellBorderColor = bt.color || bb.color || br.color || bl.color;
        }
      }

      // Si no tenía tcBorders explícitos pero la tabla tiene tblBorders parciales, heredarlos por celda
      if (borderTypes.length === 0 && hasAnyGlobalVisibleBorder) {
        if ((isFirstRow && globalTop) || (!isFirstRow && globalInsideH)) {
          borderTypes.push(TdBorder.TOP);
        }
        if ((isLastRow && globalBottom) || (!isLastRow && globalInsideH)) {
          borderTypes.push(TdBorder.BOTTOM);
        }
        if ((isFirstCol && globalLeft) || (!isFirstCol && globalInsideV)) {
          borderTypes.push(TdBorder.LEFT);
        }
        if ((isLastCol && globalRight) || (!isLastCol && globalInsideV)) {
          borderTypes.push(TdBorder.RIGHT);
        }
        if (borderTypes.length > 0) {
          cellBorderColor = tableBorderColor;
        }
      }

      if (vMergeMode === 'continue' && activeVMergeByCol[colCursor]) {
        activeVMergeByCol[colCursor].rowspan = (activeVMergeByCol[colCursor].rowspan || 1) + 1;
        colCursor += colspan;
        return;
      }

      const colWidth =
        colgroup[colCursor]?.width || Math.round(maxTableW / Math.max(1, tcNodes.length));
      // Dentro de celdas de tabla, pageMarginLeft es relativo a la celda (0)
      const cellCtx: DocxParseContext = {
        ...ctx,
        pageMarginLeft: 0,
        maxImageWidth: Math.max(90, colWidth - 16),
      };
      const cellElements = parseBlockContainer(tcNode, cellCtx);

      // Limpiar sangrías excesivas y salto de línea final dentro de celdas
      while (
        cellElements.length > 0 &&
        cellElements[cellElements.length - 1].type === ElementType.TEXT &&
        cellElements[cellElements.length - 1].value === '\n'
      ) {
        cellElements.pop();
      }
      for (const ce of cellElements) {
        if (ce.indentLeft && ce.indentLeft > 16) ce.indentLeft = 6;
        if (ce.spacingBefore && ce.spacingBefore > 10) ce.spacingBefore = 4;
        if (typeof ce.value === 'string' && ce.value.trim()) {
          tablePlainChunks.push(ce.value.trim());
        }
      }

      const td: ITd = {
        colspan,
        rowspan: 1,
        backgroundColor,
        verticalAlign,
        borderTypes: borderTypes.length > 0 ? borderTypes : undefined,
        borderColor: cellBorderColor || (borderTypes.length > 0 ? tableBorderColor : undefined),
        value:
          cellElements.length > 0
            ? cellElements
            : [{ type: ElementType.TEXT, value: '', font: ctx.defaultFont, size: ctx.defaultSize }],
      };

      if (vMergeMode === 'restart') {
        activeVMergeByCol[colCursor] = td;
      } else {
        delete activeVMergeByCol[colCursor];
      }

      tdList.push(td);
      colCursor += colspan;
    });

    if (tdList.length > 0) {
      trList.push({
        height: rowHeight,
        tdList,
      });
    }
  });

  ctx.lastTablePlainText = tablePlainChunks.join(' ').toLowerCase();

  const useCellBordersOnly = hasPerCellBorders || !hasAnyGlobalVisibleBorder;

  return {
    type: ElementType.TABLE,
    value: '',
    translateX: tableTranslateX > 0 ? tableTranslateX : undefined,
    borderColor: tableBorderColor,
    borderType: useCellBordersOnly ? TableBorder.EMPTY : TableBorder.ALL,
    colgroup: colgroup.length > 0 ? colgroup : undefined,
    trList,
  };
}

/**
 * Inspecciona rápidamente un <w:p> para detectar:
 * - Si está vacío de texto visible (párrafo espaciador bajo banners wrapNone o final de sección)
 * - Si contiene formas wrapNone que deban componerse con el banner precedente
 * - Si cierra una sección con salto de página (<w:pPr><w:sectPr>)
 */
function inspectParagraph(pNode: Element, ctx: DocxParseContext): ParagraphInspection {
  const pPr = getDirectChild(pNode, 'pPr');
  const pStyleId = getAttr(pPr ? getDirectChild(pPr, 'pStyle') : null, 'val');
  const styleDef = resolveStyleChain(pStyleId, ctx);
  const localIndSp = parseParagraphIndentAndSpacing(pPr);

  let fontSize = styleDef.size || ctx.defaultSize;
  let hasSectionBreak = false;
  let sectionBreakIsNextPage = false;
  let sectionTopMarginPx: number | null = null;
  let hasExplicitPageBreak = false;

  if (pPr) {
    const pRPr = getDirectChild(pPr, 'rPr');
    if (pRPr) {
      const sz = Number(getAttr(getDirectChild(pRPr, 'sz') || getDirectChild(pRPr, 'szCs'), 'val'));
      if (!isNaN(sz) && sz > 0) fontSize = halfPointsToPx(sz);
    }
    if (getDirectChild(pPr, 'pageBreakBefore')) {
      hasExplicitPageBreak = true;
    }
    const sectPr = getDirectChild(pPr, 'sectPr');
    if (sectPr) {
      hasSectionBreak = true;
      const typeVal = getAttr(getDirectChild(sectPr, 'type'), 'val') || 'nextPage';
      sectionBreakIsNextPage = typeVal !== 'continuous';
      const pgMar = getDirectChild(sectPr, 'pgMar');
      const topTwips = Number(getAttr(pgMar, 'top'));
      if (pgMar && !isNaN(topTwips) && topTwips >= 0) {
        sectionTopMarginPx = twipsToPx(topTwips);
      }
    }
  }

  let hasVisibleText = false;
  let hasNonWrapNoneGraphic = false;
  const wrapNoneUnits: ExtractedDrawingUnit[] = [];

  const scanRuns = (parent: Element) => {
    for (let i = 0; i < parent.childNodes.length; i++) {
      const c = parent.childNodes[i];
      if (c.nodeType !== 1) continue;
      const el = c as Element;
      const tag = localTagName(el);
      if (tag === 'Fallback' || tag === 'pPr' || tag === 'instrText') continue;

      if (tag === 't') {
        if (cleanDocxText(el.textContent || '').trim().length > 0) {
          hasVisibleText = true;
        }
      } else if (tag === 'br') {
        if (getAttr(el, 'type') === 'page') hasExplicitPageBreak = true;
      } else if (tag === 'drawing') {
        const unit = extractDrawingShapeUnit(el, makeDrawingColorContext(ctx), true);
        if (unit) {
          if (!isGhostDuplicateShapeUnit(unit, ctx)) {
            if (unit.wrapMode === 'wrapNone' && unit.isAnchored) {
              wrapNoneUnits.push(unit);
            } else {
              hasNonWrapNoneGraphic = true;
            }
          }
        } else if (getAllDescendants(el, 'blip').length > 0) {
          hasNonWrapNoneGraphic = true;
        }
      } else if (tag === 'AlternateContent') {
        const choice = getDirectChild(el, 'Choice');
        if (choice) scanRuns(choice);
      } else {
        scanRuns(el);
      }
    }
  };

  scanRuns(pNode);

  const spaceBefore = localIndSp.spacingBefore ?? styleDef.spacingBefore ?? 0;
  const spaceAfter = localIndSp.spacingAfter ?? styleDef.spacingAfter ?? 0;
  const estimatedEmptyHeightPx = Math.max(14, Math.round(fontSize * 1.25 + spaceBefore + spaceAfter));

  return {
    el: pNode,
    hasVisibleText,
    hasSectionBreak,
    sectionBreakIsNextPage,
    sectionTopMarginPx,
    hasExplicitPageBreak,
    estimatedEmptyHeightPx,
    wrapNoneUnits,
    onlyWrapNoneGraphics: !hasVisibleText && !hasNonWrapNoneGraphic && wrapNoneUnits.length > 0,
  };
}

function isEmptyTrailingSpacerElement(el: IElement): boolean {
  return (
    el.type === ElementType.TEXT &&
    el.value === '\n'
  );
}

function trimTrailingEmptyParagraphs(list: IElement[], maxToTrim = 20): void {
  let trimmed = 0;
  while (list.length > 0 && trimmed < maxToTrim && isEmptyTrailingSpacerElement(list[list.length - 1])) {
    // Asegurar que el elemento anterior también sea un salto de párrafo (es decir, era una línea en blanco real)
    if (list.length >= 2 && list[list.length - 2].type !== ElementType.TEXT) {
      // Si viene justo después de TABLE o IMAGE, conservar el único '\n' separador
      break;
    }
    if (
      list.length >= 2 &&
      list[list.length - 2].type === ElementType.TEXT &&
      list[list.length - 2].value !== '\n'
    ) {
      // Es el '\n' que cierra un párrafo con texto real: NO recortar
      break;
    }
    list.pop();
    trimmed++;
  }
}

function parseBlockContainer(container: Element, ctx: DocxParseContext): IElement[] {
  const out: IElement[] = [];
  const children: Element[] = [];

  for (let i = 0; i < container.childNodes.length; i++) {
    const node = container.childNodes[i];
    if (node.nodeType === 1) children.push(node as Element);
  }

  let pendingNextPageTopPadPx = 0;
  let idx = 0;

  while (idx < children.length) {
    const el = children[idx];
    const name = localTagName(el);

    if (name === 'p') {
      const info = inspectParagraph(el, ctx);
      const extraMergedUnits: ExtractedDrawingUnit[] = [];

      // Si este párrafo es una escena flotante wrapNone (ej. banner de portada o fila de 3 tarjetas),
      // fusionar capas wrapNone de párrafos vacíos adyacentes y consumir los párrafos espaciadores vacíos
      // que Word usaba para reservar la altura del gráfico wrapNone.
      if (info.onlyWrapNoneGraphics && !info.hasSectionBreak) {
        const sceneMaxBottom = Math.max(...info.wrapNoneUnits.map((u) => u.posY + u.height));
        let consumedHeight = info.estimatedEmptyHeightPx;
        let look = idx + 1;

        while (look < children.length && consumedHeight < sceneMaxBottom - 4) {
          const nextEl = children[look];
          if (localTagName(nextEl) !== 'p') break;
          const nextInfo = inspectParagraph(nextEl, ctx);

          if (nextInfo.hasVisibleText || nextInfo.hasExplicitPageBreak) break;
          if (!nextInfo.onlyWrapNoneGraphics && nextInfo.wrapNoneUnits.length === 0) {
            // Párrafo espaciador completamente vacío
            consumedHeight += nextInfo.estimatedEmptyHeightPx;
            const hadBreak = nextInfo.sectionBreakIsNextPage;
            const nextSecTop = nextInfo.sectionTopMarginPx;
            look++;
            if (hadBreak) {
              trimTrailingEmptyParagraphs(out);
              out.push(...parseParagraphNode(el, ctx, extraMergedUnits, pendingNextPageTopPadPx));
              out.push({ type: ElementType.PAGE_BREAK, value: '' });
              pendingNextPageTopPadPx =
                nextSecTop !== null ? Math.max(0, nextSecTop - ctx.pageMarginTop) : 28;
              idx = look;
              continue;
            }
            continue;
          }

          if (nextInfo.onlyWrapNoneGraphics) {
            // Fusionar capa superpuesta (ej. icono Byte en p2 sobre el banner de p1)
            for (const u of nextInfo.wrapNoneUnits) {
              extraMergedUnits.push({
                ...u,
                posY: u.posY + consumedHeight,
              });
            }
            consumedHeight += nextInfo.estimatedEmptyHeightPx;
            look++;
            if (nextInfo.hasSectionBreak) break;
            continue;
          }

          break;
        }

        out.push(...parseParagraphNode(el, ctx, extraMergedUnits, pendingNextPageTopPadPx));
        pendingNextPageTopPadPx = 0;
        idx = look;
        continue;
      }

      // Párrafo normal (con o sin salto de sección al final)
      const isPureEmptyPara =
        !info.hasVisibleText &&
        info.wrapNoneUnits.length === 0 &&
        getAllDescendants(el, 'drawing').length === 0 &&
        getAllDescendants(el, 'pict').length === 0;

      if (!(isPureEmptyPara && info.sectionBreakIsNextPage)) {
        out.push(...parseParagraphNode(el, ctx, [], pendingNextPageTopPadPx));
        if (!isPureEmptyPara) {
          pendingNextPageTopPadPx = 0;
        }
      }

      if (info.sectionBreakIsNextPage) {
        trimTrailingEmptyParagraphs(out);
        // Solo insertar salto de página si aún queda contenido real más adelante en el documento
        const hasMoreContent = children.slice(idx + 1).some((rem) => {
          const rTag = localTagName(rem);
          if (rTag === 'tbl') return true;
          if (rTag === 'p') {
            const ri = inspectParagraph(rem, ctx);
            return (
              ri.hasVisibleText ||
              ri.wrapNoneUnits.length > 0 ||
              getAllDescendants(rem, 'drawing').length > 0
            );
          }
          return false;
        });

        if (hasMoreContent) {
          out.push({ type: ElementType.PAGE_BREAK, value: '' });
          pendingNextPageTopPadPx =
            info.sectionTopMarginPx !== null
              ? Math.max(0, info.sectionTopMarginPx - ctx.pageMarginTop)
              : 28;
        }
      }

      idx++;
    } else if (name === 'tbl') {
      out.push(parseTableNode(el, ctx));
      pendingNextPageTopPadPx = 0;
      idx++;
    } else if (name === 'sdt') {
      const sdtContent = getDirectChild(el, 'sdtContent');
      if (sdtContent) {
        out.push(...parseBlockContainer(sdtContent, ctx));
      }
      idx++;
    } else if (name === 'customXml' || name === 'ins') {
      out.push(...parseBlockContainer(el, ctx));
      idx++;
    } else {
      idx++;
    }
  }

  trimTrailingEmptyParagraphs(out, 10);
  return out;
}

async function loadThemeData(
  zip: JSZip,
  parser: DOMParser
): Promise<{ majorFont: string; minorFont: string; themeColors: Record<string, string> }> {
  let majorFont = 'Arial';
  let minorFont = 'Arial';
  const themeColors: Record<string, string> = {};

  const themeFile = zip.file('word/theme/theme1.xml');
  if (!themeFile) return { majorFont, minorFont, themeColors };

  try {
    const xmlText = await themeFile.async('text');
    const doc = parser.parseFromString(xmlText, 'application/xml');

    const majorEl = getFirstDescendant(doc.documentElement, 'majorFont');
    if (majorEl) {
      const tf = getAttr(getDirectChild(majorEl, 'latin'), 'typeface');
      if (tf) majorFont = tf;
    }

    const minorEl = getFirstDescendant(doc.documentElement, 'minorFont');
    if (minorEl) {
      const tf = getAttr(getDirectChild(minorEl, 'latin'), 'typeface');
      if (tf) minorFont = tf;
    }

    const clrScheme = getFirstDescendant(doc.documentElement, 'clrScheme');
    if (clrScheme) {
      const colorKeys = [
        'dk1',
        'lt1',
        'dk2',
        'lt2',
        'accent1',
        'accent2',
        'accent3',
        'accent4',
        'accent5',
        'accent6',
        'hlink',
      ];
      for (const key of colorKeys) {
        const node = getDirectChild(clrScheme, key);
        if (!node) continue;
        const srgb = getDirectChild(node, 'srgbClr');
        const sys = getDirectChild(node, 'sysClr');
        const hex = normalizeHexColor(getAttr(srgb, 'val') || getAttr(sys, 'lastClr'));
        if (hex) {
          themeColors[key] = hex;
          if (key === 'dk1') {
            themeColors['text1'] = hex;
            themeColors['tx1'] = hex;
          }
          if (key === 'lt1') {
            themeColors['background1'] = hex;
            themeColors['bg1'] = hex;
          }
          if (key === 'dk2') {
            themeColors['text2'] = hex;
            themeColors['tx2'] = hex;
          }
          if (key === 'lt2') {
            themeColors['background2'] = hex;
            themeColors['bg2'] = hex;
          }
        }
      }
    }
  } catch {
    // Continuar con valores por defecto
  }

  return { majorFont, minorFont, themeColors };
}

async function loadStylesData(
  zip: JSZip,
  parser: DOMParser,
  ctx: DocxParseContext
): Promise<void> {
  const stylesFile = zip.file('word/styles.xml');
  if (!stylesFile) return;

  try {
    const xmlText = await stylesFile.async('text');
    const doc = parser.parseFromString(xmlText, 'application/xml');

    const docDefaults = getDirectChild(doc.documentElement, 'docDefaults');
    if (docDefaults) {
      const rPrDef = getDirectChild(docDefaults, 'rPrDefault');
      const rPr = rPrDef ? getDirectChild(rPrDef, 'rPr') : null;
      const defProps = parseRunProps(rPr, ctx);
      if (defProps.font) ctx.defaultFont = defProps.font;
      if (defProps.size) ctx.defaultSize = defProps.size;
      if (defProps.color) ctx.defaultColor = defProps.color;
    }

    const styleNodes = getDirectChildren(doc.documentElement, 'style');
    for (const st of styleNodes) {
      const id = getAttr(st, 'styleId');
      if (!id) continue;

      const stType = getAttr(st, 'type');
      const isDefault = getAttr(st, 'default') === '1' || getAttr(st, 'default') === 'true';
      if (stType === 'paragraph' && isDefault) {
        ctx.defaultParagraphStyleId = id;
      }

      const basedOn = getAttr(getDirectChild(st, 'basedOn'), 'val') || undefined;
      const rPr = getDirectChild(st, 'rPr');
      const pPr = getDirectChild(st, 'pPr');
      const rProps = parseRunProps(rPr, ctx);
      const pIndSp = parseParagraphIndentAndSpacing(pPr);

      let rowFlex: RowFlex | undefined;
      let headingLevel: TitleLevel | undefined;
      let hasBottomBorder: boolean | undefined;

      if (pPr) {
        const jcVal = getAttr(getDirectChild(pPr, 'jc'), 'val');
        if (jcVal === 'center') rowFlex = RowFlex.CENTER;
        else if (jcVal === 'right' || jcVal === 'end') rowFlex = RowFlex.RIGHT;
        else if (jcVal === 'both' || jcVal === 'distribute') rowFlex = RowFlex.ALIGNMENT;
        else if (jcVal === 'left' || jcVal === 'start') rowFlex = RowFlex.LEFT;

        const pBdr = getDirectChild(pPr, 'pBdr');
        if (pBdr) {
          const bottomB = getDirectChild(pBdr, 'bottom');
          const bVal = getAttr(bottomB, 'val');
          if (bottomB && bVal && bVal !== 'none' && bVal !== 'nil') {
            hasBottomBorder = true;
          }
        }

        const outlineLvl = getDirectChild(pPr, 'outlineLvl');
        const lvlVal = getAttr(outlineLvl, 'val');
        if (lvlVal !== null && !isNaN(Number(lvlVal))) {
          const n = Number(lvlVal);
          if (n === 0) headingLevel = TitleLevel.FIRST;
          else if (n === 1) headingLevel = TitleLevel.SECOND;
          else if (n === 2) headingLevel = TitleLevel.THIRD;
        }
      }

      ctx.stylesById[id] = {
        id,
        basedOn,
        font: rProps.font,
        size: rProps.size,
        bold: rProps.bold,
        italic: rProps.italic,
        underline: rProps.underline,
        strikeout: rProps.strikeout,
        color: rProps.color,
        rowFlex,
        rowMargin: pIndSp.rowMargin,
        spacingBefore: pIndSp.spacingBefore,
        spacingAfter: pIndSp.spacingAfter,
        indentLeft: pIndSp.indentLeft,
        indentRight: pIndSp.indentRight,
        indentFirstLine: pIndSp.indentFirstLine,
        headingLevel,
        hasBottomBorder,
      };
    }
  } catch {
    // Continuar con valores por defecto
  }
}

async function loadNumberingData(
  zip: JSZip,
  parser: DOMParser,
  themeColors: Record<string, string>
): Promise<Record<string, Record<number, NumberingLevelDef>>> {
  const result: Record<string, Record<number, NumberingLevelDef>> = {};
  const numFile = zip.file('word/numbering.xml');
  if (!numFile) return result;

  try {
    const xmlText = await numFile.async('text');
    const doc = parser.parseFromString(xmlText, 'application/xml');

    const abstractLevels: Record<string, Record<number, NumberingLevelDef>> = {};
    const absNodes = getDirectChildren(doc.documentElement, 'abstractNum');

    for (const abs of absNodes) {
      const absId = getAttr(abs, 'abstractNumId');
      if (!absId) continue;
      abstractLevels[absId] = {};

      for (const lvl of getDirectChildren(abs, 'lvl')) {
        const ilvl = Number(getAttr(lvl, 'ilvl') || '0');
        const numFmt = getAttr(getDirectChild(lvl, 'numFmt'), 'val') || 'bullet';
        const lvlText = getAttr(getDirectChild(lvl, 'lvlText'), 'val') || '•';
        const start = Number(getAttr(getDirectChild(lvl, 'start'), 'val') || '1') || 1;
        const picBulletVal = getAttr(getDirectChild(lvl, 'lvlPicBulletId'), 'val');

        const isHollowBullet =
          ilvl === 1 ||
          picBulletVal === '1' ||
          lvlText === 'o' ||
          lvlText === '○' ||
          lvlText === '\uF06F';

        const pPr = getDirectChild(lvl, 'pPr');
        const ind = pPr ? getDirectChild(pPr, 'ind') : null;
        const leftVal = ind ? Number(getAttr(ind, 'left') ?? getAttr(ind, 'start')) : NaN;
        const hangVal = ind ? Number(getAttr(ind, 'hanging')) : NaN;

        const rPr = getDirectChild(lvl, 'rPr');
        const color = rPr ? parseColorElement(getDirectChild(rPr, 'color'), themeColors) : undefined;
        const szVal = rPr ? Number(getAttr(getDirectChild(rPr, 'sz'), 'val')) : NaN;

        abstractLevels[absId][ilvl] = {
          numFmt,
          lvlText,
          start,
          isHollowBullet,
          indentLeftPx: !isNaN(leftVal) ? twipsToPx(leftVal) : undefined,
          hangingPx: !isNaN(hangVal) && hangVal > 0 ? twipsToPx(hangVal) : undefined,
          color,
          sizePx: !isNaN(szVal) && szVal > 0 ? halfPointsToPx(szVal) : undefined,
        };
      }
    }

    for (const num of getDirectChildren(doc.documentElement, 'num')) {
      const numId = getAttr(num, 'numId');
      const absId = getAttr(getDirectChild(num, 'abstractNumId'), 'val');
      if (numId && absId && abstractLevels[absId]) {
        result[numId] = abstractLevels[absId];
      }
    }
  } catch {
    // Fallback silencioso
  }

  return result;
}

interface ParsedRels {
  mediaByRId: Record<string, string>;
  targetByRId: Record<string, string>;
}

async function loadRels(zip: JSZip, parser: DOMParser, relsPath: string): Promise<ParsedRels> {
  const mediaByRId: Record<string, string> = {};
  const targetByRId: Record<string, string> = {};
  const relsFile = zip.file(relsPath);
  if (!relsFile) return { mediaByRId, targetByRId };

  const zipKeysLower: Record<string, string> = {};
  for (const key of Object.keys(zip.files)) {
    zipKeysLower[key.toLowerCase()] = key;
  }

  try {
    const relsXml = await relsFile.async('text');
    const relsDoc = parser.parseFromString(relsXml, 'application/xml');
    const relNodes = Array.from(relsDoc.getElementsByTagName('Relationship'));

    for (const rel of relNodes) {
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target');
      const targetMode = rel.getAttribute('TargetMode');
      if (!id || !target || targetMode === 'External') continue;

      let normalized = target.replace(/\\/g, '/').replace(/^\/+/, '');
      if (normalized.startsWith('../')) {
        normalized = normalized.replace(/^\.\.\//, '');
      }
      if (!normalized.toLowerCase().startsWith('word/')) {
        normalized = `word/${normalized}`;
      }

      const realKey = zipKeysLower[normalized.toLowerCase()];
      if (!realKey) continue;

      targetByRId[id] = realKey;

      const ext = realKey.split('.').pop()?.toLowerCase() || '';
      const mimeMap: Record<string, string> = {
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        gif: 'image/gif',
        webp: 'image/webp',
        bmp: 'image/bmp',
        svg: 'image/svg+xml',
      };
      const mime = mimeMap[ext];
      if (!mime) continue;

      const imgFile = zip.file(realKey);
      if (!imgFile) continue;
      const imgBase64 = await imgFile.async('base64');
      mediaByRId[id] = `data:${mime};base64,${imgBase64}`;
    }
  } catch {
    // Ignorar errores puntuales de relaciones
  }

  return { mediaByRId, targetByRId };
}

function detectStandardPaperSize(widthPx: number, heightPx: number): PagePaperSize {
  const shortSide = Math.min(widthPx, heightPx);
  const longSide = Math.max(widthPx, heightPx);
  if (Math.abs(shortSide - 816) <= 16 && Math.abs(longSide - 1056) <= 16) return 'letter';
  if (Math.abs(shortSide - 794) <= 16 && Math.abs(longSide - 1123) <= 16) return 'a4';
  if (Math.abs(shortSide - 816) <= 16 && Math.abs(longSide - 1344) <= 16) return 'legal';
  if (Math.abs(shortSide - 696) <= 16 && Math.abs(longSide - 1008) <= 16) return 'executive';
  if (Math.abs(shortSide - 559) <= 16 && Math.abs(longSide - 794) <= 16) return 'a5';
  return 'custom';
}

function collectFontsFromElements(elements: IElement[], out: Set<string>): void {
  for (const el of elements) {
    if (el.font) out.add(el.font);
    if (el.valueList) collectFontsFromElements(el.valueList, out);
    if (el.trList) {
      for (const tr of el.trList) {
        for (const td of tr.tdList) {
          if (td.value) collectFontsFromElements(td.value, out);
        }
      }
    }
  }
}

export const docxImporter = {
  async importDocxFromBase64(
    base64Content: string,
    fileName: string,
    filePath: string | null = null
  ): Promise<void> {
    // Archivos .looma y .txt abren directamente en el editor nativo Looma Canvas
    if (fileName.toLowerCase().endsWith('.looma') || fileName.toLowerCase().endsWith('.txt')) {
      useDocumentStore.getState().setExternalDocx(null);
      await this.importDocxIntoCanvas(base64Content, fileName, filePath);
      return;
    }

    // Todo archivo .docx se abre directamente en el motor nativo Rust (EditorSession),
    // garantizando tablas exactas, bordes por lado/dashed, márgenes simétricos,
    // encabezados/pies de página y edición interactiva real en Rust.
    const cleanTitle = fileName.replace(/\.(docx|looma|txt)$/i, '');
    useDocumentStore.getState().setMetadata({
      title: `${cleanTitle} - Looma Docs`,
      filePath,
      isModified: false,
    });
    useDocumentStore.getState().setExternalDocx(base64Content, fileName);

    // Las tipografías faltantes se calculan con las que el motor nativo realmente usa (ver DocxFidelityCanvas);
    // fontTable.xml lista fuentes que el texto no usa (p. ej. MS 明朝 / MS ゴシック) y daba avisos falsos.
    useDocumentStore.getState().setMissingFonts([]);
  },

  async importDocxIntoCanvas(
    base64Content: string,
    fileName: string,
    filePath: string | null = null
  ): Promise<void> {
    const editor = getEditorInstance();
    if (!editor) throw new Error('El motor del editor no está listo.');

    // 1. Archivo nativo .looma (JSON)
    if (fileName.toLowerCase().endsWith('.looma')) {
      const jsonText = base64ToUtf8(base64Content);
      const parsed = JSON.parse(jsonText);
      if (parsed.pageSetup) {
        useDocumentStore.getState().setPageSetup(parsed.pageSetup);
        if (parsed.pageSetup.width && parsed.pageSetup.height) {
          editor.command.executePaperSize(parsed.pageSetup.width, parsed.pageSetup.height);
        }
        if (parsed.pageSetup.orientation) {
          editor.command.executePaperDirection(
            parsed.pageSetup.orientation === 'landscape'
              ? PaperDirection.HORIZONTAL
              : PaperDirection.VERTICAL
          );
        }
      }
      const usedFonts = new Set<string>();
      if (parsed.editorData) {
        if (Array.isArray(parsed.editorData.main)) {
          collectFontsFromElements(parsed.editorData.main, usedFonts);
        }
        editor.command.executeSetValue(parsed.editorData);
      }
      await this.finalizeImport(fileName, filePath, Array.from(usedFonts));
      return;
    }

    // 2. Archivo de texto plano .txt
    if (fileName.toLowerCase().endsWith('.txt')) {
      const plainText = base64ToUtf8(base64Content).replace(/\r\n/g, '\n');
      editor.command.executeSetValue({
        main: [
          {
            type: ElementType.TEXT,
            value: plainText,
            font: 'Arial',
            size: 15,
          },
        ],
      });
      await this.finalizeImport(fileName, filePath, ['Arial']);
      return;
    }

    // 3. Archivo OpenXML (.docx)
    const zip = await JSZip.loadAsync(base64Content, { base64: true });
    const xmlParser = new DOMParser();

    const docXmlFile = zip.file('word/document.xml');
    if (!docXmlFile) {
      throw new Error('El archivo .docx no contiene un word/document.xml válido.');
    }

    const [theme, docRels, docXmlText] = await Promise.all([
      loadThemeData(zip, xmlParser),
      loadRels(zip, xmlParser, 'word/_rels/document.xml.rels'),
      docXmlFile.async('text'),
    ]);

    const numberingByNumId = await loadNumberingData(zip, xmlParser, theme.themeColors);

    const xmlDoc = xmlParser.parseFromString(docXmlText, 'application/xml');
    const bodyNode =
      getFirstDescendant(xmlDoc.documentElement, 'body') ||
      xmlDoc.getElementsByTagName('w:body')[0] ||
      xmlDoc.getElementsByTagName('body')[0];

    // Extraer configuración de página (<w:sectPr>): respetar márgenes 0 para banners full-bleed
    let pageWidth = 816;
    let pageHeight = 1056;
    let marginTop = 96;
    let marginRight = 96;
    let marginBottom = 96;
    let marginLeft = 96;
    let orientation: 'portrait' | 'landscape' = 'portrait';

    // Usar la primera sección del documento (que define la portada y el flujo inicial) o la sección final
    const firstSectPr = bodyNode ? getFirstDescendant(bodyNode, 'sectPr') : null;
    const bodySectPr = bodyNode ? getDirectChild(bodyNode, 'sectPr') : null;
    const activeSectPr = firstSectPr || bodySectPr;

    if (activeSectPr) {
      const pgSz = getDirectChild(activeSectPr, 'pgSz');
      if (pgSz) {
        const wTwips = Number(getAttr(pgSz, 'w'));
        const hTwips = Number(getAttr(pgSz, 'h'));
        const orient = getAttr(pgSz, 'orient');
        if (wTwips > 0 && hTwips > 0) {
          pageWidth = twipsToPx(wTwips);
          pageHeight = twipsToPx(hTwips);
        }
        if (orient === 'landscape' || pageWidth > pageHeight) {
          orientation = 'landscape';
        }
      }
      const pgMar = getDirectChild(activeSectPr, 'pgMar');
      if (pgMar) {
        const t = Number(getAttr(pgMar, 'top'));
        const r = Number(getAttr(pgMar, 'right'));
        const b = Number(getAttr(pgMar, 'bottom'));
        const l = Number(getAttr(pgMar, 'left'));
        if (t >= 0 && !isNaN(t)) marginTop = Math.max(0, twipsToPx(t));
        if (r >= 0 && !isNaN(r)) marginRight = Math.max(0, twipsToPx(r));
        if (b >= 0 && !isNaN(b)) marginBottom = Math.max(0, twipsToPx(b));
        if (l >= 0 && !isNaN(l)) marginLeft = Math.max(0, twipsToPx(l));
      }
    }

    const usableWidth = Math.max(320, pageWidth - marginLeft - marginRight);

    const ctx: DocxParseContext = {
      mediaByRId: docRels.mediaByRId,
      stylesById: {},
      defaultParagraphStyleId: null,
      defaultFont: theme.minorFont || 'Arial',
      defaultSize: 15,
      majorFont: theme.majorFont,
      minorFont: theme.minorFont,
      themeColors: theme.themeColors,
      numberingByNumId,
      numberingCounters: {},
      pageMarginLeft: marginLeft,
      pageMarginTop: marginTop,
      maxImageWidth: usableWidth,
      usedFonts: new Set<string>(),
      lastTablePlainText: '',
    };

    await loadStylesData(zip, xmlParser, ctx);

    // Cargar encabezado / pie de página si existen referencias explícitas
    let headerElements: IElement[] = [];
    let footerElements: IElement[] = [];
    const hfSectPr = bodySectPr || activeSectPr;

    if (hfSectPr) {
      const hdrRefs = getDirectChildren(hfSectPr, 'headerReference');
      const primaryHdr = hdrRefs.find((h) => getAttr(h, 'type') === 'default') || hdrRefs[0];
      const hdrRId = primaryHdr ? getAttr(primaryHdr, 'id') : null;
      const hdrTarget = hdrRId ? docRels.targetByRId[hdrRId] : null;
      if (hdrTarget && zip.file(hdrTarget)) {
        const hdrName = hdrTarget.split('/').pop()!;
        const hdrRels = await loadRels(zip, xmlParser, `word/_rels/${hdrName}.rels`);
        const hdrXml = await zip.file(hdrTarget)!.async('text');
        const hdrDoc = xmlParser.parseFromString(hdrXml, 'application/xml');
        const hdrCtx: DocxParseContext = {
          ...ctx,
          mediaByRId: { ...ctx.mediaByRId, ...hdrRels.mediaByRId },
        };
        const parsedHdr = parseBlockContainer(hdrDoc.documentElement, hdrCtx);
        if (parsedHdr.some((e) => e.type !== ElementType.TEXT || (e.value && e.value.trim()))) {
          headerElements = parsedHdr;
        }
      }

      const ftrRefs = getDirectChildren(hfSectPr, 'footerReference');
      const primaryFtr = ftrRefs.find((f) => getAttr(f, 'type') === 'default') || ftrRefs[0];
      const ftrRId = primaryFtr ? getAttr(primaryFtr, 'id') : null;
      const ftrTarget = ftrRId ? docRels.targetByRId[ftrRId] : null;
      if (ftrTarget && zip.file(ftrTarget)) {
        const ftrName = ftrTarget.split('/').pop()!;
        const ftrRels = await loadRels(zip, xmlParser, `word/_rels/${ftrName}.rels`);
        const ftrXml = await zip.file(ftrTarget)!.async('text');
        const ftrDoc = xmlParser.parseFromString(ftrXml, 'application/xml');
        const ftrCtx: DocxParseContext = {
          ...ctx,
          mediaByRId: { ...ctx.mediaByRId, ...ftrRels.mediaByRId },
        };
        const parsedFtr = parseBlockContainer(ftrDoc.documentElement, ftrCtx);
        if (parsedFtr.some((e) => e.type !== ElementType.TEXT || (e.value && e.value.trim()))) {
          footerElements = parsedFtr;
        }
      }
    }

    const mainElements: IElement[] = bodyNode ? parseBlockContainer(bodyNode, ctx) : [];

    if (mainElements.length === 0) {
      mainElements.push({
        type: ElementType.TEXT,
        value: '',
        font: ctx.defaultFont || 'Arial',
        size: ctx.defaultSize || 15,
      });
    }

    const detectedPaperSize = detectStandardPaperSize(pageWidth, pageHeight);

    useDocumentStore.getState().setPageSetup({
      paperSize: detectedPaperSize,
      width: pageWidth,
      height: pageHeight,
      orientation,
      margins: {
        top: marginTop,
        right: marginRight,
        bottom: marginBottom,
        left: marginLeft,
      },
    });
    editor.command.executePaperSize(pageWidth, pageHeight);
    editor.command.executePaperDirection(
      orientation === 'landscape' ? PaperDirection.HORIZONTAL : PaperDirection.VERTICAL
    );
    editor.command.executeSetPaperMargin([marginTop, marginRight, marginBottom, marginLeft]);
    editor.command.executeUpdateOptions({
      header: {
        disabled: headerElements.length === 0 && marginTop < 24,
        top: marginTop < 24 ? 0 : 20,
      },
      footer: {
        disabled: footerElements.length === 0 && marginBottom < 24,
        bottom: marginBottom < 24 ? 0 : 20,
      },
    });

    editor.command.executeSetValue({
      header: headerElements,
      main: mainElements,
      footer: footerElements,
    });

    await this.finalizeImport(fileName, filePath, Array.from(ctx.usedFonts));
  },

  async finalizeImport(
    fileName: string,
    filePath: string | null,
    usedFonts: string[] = []
  ): Promise<void> {
    const editor = getEditorInstance();
    const wordCount = editor ? await editor.command.getWordCount() : 0;
    const cleanTitle = fileName.replace(/\.(docx|looma|txt)$/i, '');

    useDocumentStore.getState().setMetadata({
      title: `${cleanTitle} - Looma Docs`,
      filePath,
      isModified: false,
      wordCount,
      characterCount: Math.round(wordCount * 5.5),
    });

    if (usedFonts.length > 0) {
      const missing = await checkDocumentFonts(usedFonts);
      useDocumentStore.getState().setMissingFonts(missing);
    } else {
      useDocumentStore.getState().setMissingFonts([]);
    }

    await refreshCatalog();
  },
};
