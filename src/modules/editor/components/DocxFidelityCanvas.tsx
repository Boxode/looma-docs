import React, { useEffect, useRef, useState } from 'react';
import { renderAsync } from 'docx-preview';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { checkDocumentFonts } from '@/modules/fonts/services/fontCheckService';
import { useProofStore, ProofItem, ProofActions } from '@/modules/spelling/store/useProofStore';
import { useAiMcpStore } from '@/modules/ai-assistant/store/useAiMcpStore';
import { AI_ENABLED } from '@/shared/config/edition';
import { LoomaAppTheme } from '@/modules/document/types';
import { nativeCompute, NativeCaretVisual, NativeDisplayItem, NativeDisplayPage, NativeEditOp, NativeLayoutResult, NativePaintFill, NativeProofMark } from '@/shared/native/nativeCompute';
import { cleanDocxText } from '@/modules/files/docx/docxDrawingRenderer';
import { registerRustSessionHandler } from '../core/rustSessionBridge';
import { DocumentRuler, VerticalDocumentRuler } from './DocumentRuler';
import { EditorContextMenu } from './EditorContextMenu';
import { SuggestionList } from '@/modules/spelling/components/SuggestionList';
import { SpellcheckIssue } from '@/modules/spelling/services/spellcheckService';

/** Trazo ondulado Bezier cuadrático (portado de WordCraft `crates/render/src/lib.rs::wave_path`). */
function buildWavePath(x0: number, y0: number, width: number, amp = 1.35): string {
  if (!Number.isFinite(width) || width < 2) return '';
  const step = amp * 2.2;
  let d = `M ${x0.toFixed(1)} ${y0.toFixed(1)}`;
  let t = 0;
  let up = true;
  while (t < width) {
    const nt = Math.min(t + step, width);
    const mid = (t + nt) * 0.5;
    const cy = y0 + (up ? -amp : amp);
    d += ` Q ${(x0 + mid).toFixed(1)} ${cy.toFixed(1)} ${(x0 + nt).toFixed(1)} ${y0.toFixed(1)}`;
    t = nt;
    up = !up;
  }
  return d;
}

const DESK_CLASSES: Record<LoomaAppTheme, string> = {
  luminous: 'looma-desk-luminous',
  cosmic: 'looma-desk-cosmic',
  graphite: 'looma-desk-graphite',
  ivory: 'looma-desk-ivory',
};

let activeFidelityStyleEl: HTMLDivElement | null = null;
let activeFidelityBodyEl: HTMLDivElement | null = null;
let activeNativeLayout: NativeLayoutResult | null = null;

/** Extrae el texto completo estructurado del documento activo renderizado por el motor Rust. */
export function getDocxFidelityPlainText(): string {
  if (!activeNativeLayout) return '';
  const chunks: string[] = [];
  for (const page of activeNativeLayout.pages) {
    if (page.regions && page.regions.length > 0) {
      for (const reg of page.regions) {
        const t = (reg.text || '').trim();
        if (t) chunks.push(t);
      }
    } else {
      const lineTexts = page.content
        .filter((it): it is Extract<NativeDisplayItem, { type: 'text' }> => it.type === 'text')
        .map((it) => it.text)
        .filter((t) => t.trim().length > 0);
      if (lineTexts.length > 0) chunks.push(lineTexts.join(' '));
    }
  }
  return chunks.join('\n').trim();
}

export function getDocxFidelityPrintMarkup(): { stylesHtml: string; bodyHtml: string } | null {
  if (activeNativeLayout && activeFidelityBodyEl) {
    return {
      stylesHtml: '',
      bodyHtml: activeFidelityBodyEl.innerHTML,
    };
  }
  if (!activeFidelityBodyEl) return null;
  return {
    stylesHtml: activeFidelityStyleEl?.innerHTML || '',
    bodyHtml: activeFidelityBodyEl.innerHTML || '',
  };
}

/**
 * Serializa cada página SVG directamente desde el render vectorial del motor Rust
 * (ocultando únicamente el cursor y overlays de edición) para Vista Previa e Impresión.
 */
export function getDocxFidelityPageSvgDataUrls(): string[] {
  const root = activeFidelityBodyEl || document.querySelector('.looma-docx-wrapper');
  if (!root) return [];
  const svgs = Array.from(root.querySelectorAll('svg.looma-native-svg-page'));
  if (svgs.length === 0) return [];
  const serializer = new XMLSerializer();
  return svgs.map((svg) => {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll('[data-editor-overlay="1"]').forEach((el) => el.remove());
    const raw = serializer.serializeToString(clone);
    const b64 = btoa(unescape(encodeURIComponent(raw)));
    return `data:image/svg+xml;base64,${b64}`;
  });
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function repairPrivateUseGlyphsInDom(root: HTMLElement): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const val = node.nodeValue;
    if (val && /[\uE000-\uF8FF\u02EE\u02BC]/.test(val)) {
      node.nodeValue = cleanDocxText(val);
    }
  }
}

function resolveFillProps(
  fill: NativePaintFill | null | undefined,
  gradId: string,
  defsOut: React.ReactNode[]
): { fill: string; fillOpacity?: number } {
  if (!fill) return { fill: 'none' };
  if (fill.kind === 'solid') {
    return { fill: fill.color, fillOpacity: fill.opacity < 1 ? fill.opacity : undefined };
  }
  const rad = ((fill.angle_deg ?? 90) * Math.PI) / 180;
  const x1 = `${(50 - Math.cos(rad) * 50).toFixed(1)}%`;
  const y1 = `${(50 - Math.sin(rad) * 50).toFixed(1)}%`;
  const x2 = `${(50 + Math.cos(rad) * 50).toFixed(1)}%`;
  const y2 = `${(50 + Math.sin(rad) * 50).toFixed(1)}%`;
  defsOut.push(
    <linearGradient key={gradId} id={gradId} x1={x1} y1={y1} x2={x2} y2={y2}>
      {fill.stops.map((s, idx) => (
        <stop key={idx} offset={`${s.offset}%`} stopColor={s.color} stopOpacity={s.opacity} />
      ))}
    </linearGradient>
  );
  return { fill: `url(#${gradId})` };
}

function renderDisplayItem(
  item: NativeDisplayItem,
  key: string,
  defsOut: React.ReactNode[]
): React.ReactNode {
  switch (item.type) {
    case 'rect': {
      const fp = resolveFillProps(item.fill, `${key}_g`, defsOut);
      return (
        <rect
          key={key}
          x={item.x}
          y={item.y}
          width={item.w}
          height={item.h}
          rx={item.rx > 0 ? item.rx : undefined}
          ry={item.rx > 0 ? item.rx : undefined}
          fill={fp.fill}
          fillOpacity={fp.fillOpacity}
          stroke={item.stroke?.color}
          strokeWidth={item.stroke?.width}
          strokeOpacity={item.stroke?.opacity}
          transform={item.transform || undefined}
        />
      );
    }
    case 'ellipse': {
      const fp = resolveFillProps(item.fill, `${key}_g`, defsOut);
      return (
        <ellipse
          key={key}
          cx={item.cx}
          cy={item.cy}
          rx={item.rx}
          ry={item.ry}
          fill={fp.fill}
          fillOpacity={fp.fillOpacity}
          stroke={item.stroke?.color}
          strokeWidth={item.stroke?.width}
          strokeOpacity={item.stroke?.opacity}
          transform={item.transform || undefined}
        />
      );
    }
    case 'path': {
      const fp = resolveFillProps(item.fill, `${key}_g`, defsOut);
      return (
        <path
          key={key}
          d={item.d}
          fill={fp.fill}
          fillOpacity={fp.fillOpacity}
          stroke={item.stroke?.color}
          strokeWidth={item.stroke?.width}
          strokeOpacity={item.stroke?.opacity}
          strokeLinecap="round"
          strokeLinejoin="round"
          transform={item.transform || undefined}
        />
      );
    }
    case 'line':
      return (
        <line
          key={key}
          x1={item.x1}
          y1={item.y1}
          x2={item.x2}
          y2={item.y2}
          stroke={item.color}
          strokeWidth={item.width}
          strokeDasharray={item.dash || undefined}
        />
      );
    case 'image':
      return (
        <image
          key={key}
          href={item.data_url}
          x={item.x}
          y={item.y}
          width={item.w}
          height={item.h}
          preserveAspectRatio="none"
          transform={item.transform || undefined}
        />
      );
    case 'text': {
      const decos: string[] = [];
      if (item.underline) decos.push('underline');
      if (item.strikeout) decos.push('line-through');
      return (
        <g key={key}>
          {item.highlight && item.max_w && (
            <rect
              x={item.x}
              y={item.y - item.size * 0.85}
              width={item.max_w}
              height={item.size * 1.15}
              fill={item.highlight}
            />
          )}
          <text
            x={item.x}
            y={item.y}
            fontFamily={`${item.font}, Arial, sans-serif`}
            fontSize={item.size}
            fontWeight={item.bold ? 700 : 400}
            fontStyle={item.italic ? 'italic' : 'normal'}
            textDecoration={decos.length > 0 ? decos.join(' ') : undefined}
            fill={item.color}
            xmlSpace="preserve"
          >
            {item.text}
          </text>
        </g>
      );
    }
  }
}

const NativeDisplayPageView: React.FC<{
  page: NativeDisplayPage;
  caret: NativeCaretVisual | null;
  caretVisible: boolean;
  onPagePointer: (
    pageIndex: number,
    x: number,
    y: number,
    doubleClick: boolean,
    clickedMark?: { mark: NativeProofMark; clientX: number; clientY: number } | null
  ) => void;
  onPageContextMenu: (
    pageIndex: number,
    pageX: number,
    pageY: number,
    clientX: number,
    clientY: number,
    mark: NativeProofMark | null
  ) => void;
  onHoverProof: (info: { mark: NativeProofMark; clientX: number; clientY: number } | null) => void;
  onExitHeaderFooter: () => void;
}> = ({
  page,
  caret,
  caretVisible,
  onPagePointer,
  onPageContextMenu,
  onHoverProof,
  onExitHeaderFooter,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const defs: React.ReactNode[] = [];
  const behindNodes = page.behind.map((it, i) =>
    renderDisplayItem(it, `p${page.pageIndex}_b${i}`, defs)
  );
  const contentNodes = page.content.map((it, i) =>
    renderDisplayItem(it, `p${page.pageIndex}_c${i}`, defs)
  );
  const frontNodes = page.front.map((it, i) =>
    renderDisplayItem(it, `p${page.pageIndex}_f${i}`, defs)
  );

  const isHfMode = caret?.zone === 'header' || caret?.zone === 'footer';
  const showCaretHere = caret && caret.pageIndex === page.pageIndex;
  const hdrY = page.headerZoneY || 48;
  const ftrY = page.footerZoneY || page.height - 48;

  const clientToPageCoords = (e: React.MouseEvent<SVGSVGElement>): [number, number] | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((e.clientX - rect.left) / rect.width) * page.width;
    const y = ((e.clientY - rect.top) / rect.height) * page.height;
    return [x, y];
  };

  return (
    <section
      className="looma-docx bg-white relative shrink-0"
      style={{
        width: `${page.width}px`,
        height: `${page.height}px`,
        boxShadow: '0 14px 40px rgba(0, 0, 0, 0.22)',
        marginBottom: '24px',
        overflow: 'hidden',
      }}
    >
      <svg
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${page.width} ${page.height}`}
        width={page.width}
        height={page.height}
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          const pt = clientToPageCoords(e);
          if (!pt) return;
          const hitMark =
            (page.proofMarks || []).find(
              (m) => pt[0] >= m.x - 2 && pt[0] <= m.x + m.w + 2 && pt[1] >= m.y - m.h && pt[1] <= m.y + 6
            ) || null;
          onPagePointer(
            page.pageIndex,
            pt[0],
            pt[1],
            false,
            hitMark ? { mark: hitMark, clientX: e.clientX, clientY: e.clientY } : null
          );
        }}
        onDoubleClick={(e) => {
          e.preventDefault();
          const pt = clientToPageCoords(e);
          if (pt) onPagePointer(page.pageIndex, pt[0], pt[1], true);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          const pt = clientToPageCoords(e);
          if (!pt) return;
          const hitMark =
            (page.proofMarks || []).find(
              (m) => pt[0] >= m.x - 2 && pt[0] <= m.x + m.w + 2 && pt[1] >= m.y - m.h && pt[1] <= m.y + 6
            ) || null;
          onPageContextMenu(page.pageIndex, pt[0], pt[1], e.clientX, e.clientY, hitMark);
        }}
        data-page-index={page.pageIndex}
        className="looma-native-svg-page block w-full h-full cursor-text select-none"
      >
        <defs>
          <clipPath id={`page_clip_${page.pageIndex}`}>
            <rect x={0} y={0} width={page.width} height={page.height} />
          </clipPath>
          {defs}
        </defs>
        <rect x={0} y={0} width={page.width} height={page.height} fill="#FFFFFF" />
        <g clipPath={`url(#page_clip_${page.pageIndex})`}>
          <g data-layer="behind">{behindNodes}</g>
          <g data-layer="content">{contentNodes}</g>
          <g data-layer="front">{frontNodes}</g>

          {/* Subrayados ondulados nativos estilo Word / WordCraft: Rojo = Ortografía, Azul = Acentuación/Gramática */}
          {(page.proofMarks || []).length > 0 && (
            <g data-editor-overlay="1">
              {(page.proofMarks || []).map((m, idx) => {
                const waveY = m.y + 2.4;
                const d = buildWavePath(m.x, waveY, m.w, 1.35);
                const stroke = m.kind === 'grammar' ? '#2563EB' : '#DC2626';
                return (
                  <g
                    key={`pm_${page.pageIndex}_${idx}`}
                    onMouseEnter={(e) =>
                      onHoverProof({ mark: m, clientX: e.clientX, clientY: e.clientY })
                    }
                    onMouseLeave={() => onHoverProof(null)}
                  >
                    <path
                      d={d}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={1.15}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <rect
                      x={m.x}
                      y={m.y - m.h}
                      width={m.w}
                      height={m.h + 5}
                      fill="transparent"
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Resaltado de celda activa y cursor nativo calculados en Rust */}
          {showCaretHere && caret.activeCellRect && (
            <rect
              data-editor-overlay="1"
              x={caret.activeCellRect.x}
              y={caret.activeCellRect.y}
              width={caret.activeCellRect.w}
              height={caret.activeCellRect.h}
              fill="#2F6BFF"
              fillOpacity={0.05}
              stroke="#2F6BFF"
              strokeWidth={1.2}
              strokeOpacity={0.65}
            />
          )}
          {showCaretHere && caretVisible && (
            <line
              data-editor-overlay="1"
              x1={caret.x}
              y1={caret.y}
              x2={caret.x}
              y2={caret.y + caret.height}
              stroke="#2F6BFF"
              strokeWidth={1.6}
            />
          )}

          {/* Líneas punteadas nativas de Encabezado y Pie de página (estilo Word / WordCraft) */}
          {isHfMode && (
            <g data-editor-overlay="1">
              <line
                x1={0}
                y1={hdrY}
                x2={page.width}
                y2={hdrY}
                stroke="#2F6BFF"
                strokeWidth={1}
                strokeDasharray="5 4"
              />
              <rect x={12} y={hdrY} width={78} height={16} fill="#2F6BFF" />
              <text
                x={18}
                y={hdrY + 11.5}
                fill="#FFFFFF"
                fontFamily="Arial, sans-serif"
                fontSize={9.5}
                fontWeight={700}
              >
                ENCABEZADO
              </text>

              <line
                x1={0}
                y1={ftrY}
                x2={page.width}
                y2={ftrY}
                stroke="#2F6BFF"
                strokeWidth={1}
                strokeDasharray="5 4"
              />
              <rect x={12} y={ftrY - 16} width={88} height={16} fill="#2F6BFF" />
              <text
                x={18}
                y={ftrY - 4.5}
                fill="#FFFFFF"
                fontFamily="Arial, sans-serif"
                fontSize={9.5}
                fontWeight={700}
              >
                PIE DE PÁGINA
              </text>
            </g>
          )}
        </g>
      </svg>

      {isHfMode && showCaretHere && (
        <button
          type="button"
          onClick={onExitHeaderFooter}
          style={{ top: `${Math.max(8, ftrY - 22)}px`, right: '14px' }}
          className="absolute z-20 px-2.5 py-0.5 bg-[#2F6BFF] hover:bg-[#1d4ed8] text-white font-mono text-[9.5px] uppercase tracking-wider shadow cursor-pointer"
        >
          Cerrar encabezado y pie (Esc)
        </button>
      )}
    </section>
  );
};

export const DocxFidelityCanvas: React.FC = () => {
  const {
    appTheme,
    metadata,
    setMetadata,
    setPageSetup,
    setFormatting,
    setIsTableActive,
    setHistoryState,
    externalDocxBase64,
    uiLanguage,
  } = useDocumentStore();

  const styleHostRef = useRef<HTMLDivElement>(null);
  const bodyHostRef = useRef<HTMLDivElement>(null);
  const imeInputRef = useRef<HTMLTextAreaElement>(null);
  const [nativeLayout, setNativeLayout] = useState<NativeLayoutResult | null>(null);
  const [caret, setCaret] = useState<NativeCaretVisual | null>(null);
  const [caretVisible, setCaretVisible] = useState(true);
  const [isRendering, setIsRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const isEn = uiLanguage === 'en';

  useEffect(() => {
    activeFidelityStyleEl = styleHostRef.current;
    activeFidelityBodyEl = bodyHostRef.current;
    activeNativeLayout = nativeLayout;
    return () => {
      activeFidelityStyleEl = null;
      activeFidelityBodyEl = null;
      activeNativeLayout = null;
    };
  }, [nativeLayout]);

  // Parpadeo suave del cursor calculado por Rust
  useEffect(() => {
    if (!caret) return;
    setCaretVisible(true);
    const id = setInterval(() => setCaretVisible((v) => !v), 530);
    return () => clearInterval(id);
  }, [caret]);

  // ───────── Revisión ortográfica incremental (estilo Word / Google Docs) ─────────
  // Abrir un documento NO revisa nada. Solo las páginas visibles (y la siguiente) se revisan, de una
  // en una, y las rayas rojas/azules van apareciendo página a página sin frenar la interfaz.
  const scrollRef = useRef<HTMLDivElement>(null);
  const visiblePagesRef = useRef<Set<number>>(new Set());
  const proofedPagesRef = useRef<Set<number>>(new Set());
  const proofWindowRef = useRef<number[]>([]);
  const layoutVersionRef = useRef(0);
  const pumpingRef = useRef(false);
  const pumpTimerRef = useRef<number | null>(null);

  // Marcas por página para el panel lateral y el indicador de la barra de estado.
  const pageMarksRef = useRef<Map<number, NativeProofMark[]>>(new Map());
  const scannedPagesRef = useRef<Set<number>>(new Set());
  const ignoredOnceRef = useRef<Set<string>>(new Set());
  const [, bumpIgnored] = useState(0);
  const markKey = (pageIndex: number, m: NativeProofMark) =>
    `${pageIndex}:${Math.round(m.x)}:${Math.round(m.y)}:${m.word}`;

  const publishProof = (scanning: boolean) => {
    const items: ProofItem[] = [];
    const pages = [...pageMarksRef.current.entries()].sort((a, b) => a[0] - b[0]);
    for (const [pageIndex, marks] of pages) {
      const ordered = [...marks].sort((a, b) => a.y - b.y || a.x - b.x);
      for (const m of ordered) {
        const id = markKey(pageIndex, m);
        if (ignoredOnceRef.current.has(id)) continue;
        items.push({
          id,
          word: m.word,
          suggestion: m.suggestion,
          reason: m.reason,
          kind: m.kind === 'grammar' ? 'grammar' : 'spelling',
          pageIndex,
          x: m.x,
          y: m.y,
        });
      }
    }
    useProofStore.getState().setItems(items, scanning);
  };

  /** Revisa en segundo plano las páginas que aún no se han escaneado (lista del panel y conteo). */
  const scanRemainingPages = async () => {
    for (;;) {
      const layout = activeNativeLayout;
      if (!layout) return;
      const version = layoutVersionRef.current;
      const next = layout.pages.find((pg) => !scannedPagesRef.current.has(pg.pageIndex));
      if (!next) {
        publishProof(false);
        return;
      }
      const res = await nativeCompute.sessionProofScan([next.pageIndex]);
      if (!res) {
        publishProof(false);
        return;
      }
      if (version !== layoutVersionRef.current) return; // el documento cambió: se reprograma solo
      for (const r of res) {
        pageMarksRef.current.set(r.pageIndex, r.marks);
        scannedPagesRef.current.add(r.pageIndex);
      }
      publishProof(true);
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
  };

  const mergeProofMarks = (results: { pageIndex: number; marks: NativeProofMark[] }[]) => {
    const byPage = new Map(results.map((r) => [r.pageIndex, r.marks]));
    setNativeLayout((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        pages: prev.pages.map((pg) => (byPage.has(pg.pageIndex) ? { ...pg, proofMarks: byPage.get(pg.pageIndex)! } : pg)),
      };
      activeNativeLayout = next;
      return next;
    });
  };

  const pumpProofing = async () => {
    if (pumpingRef.current) return;
    pumpingRef.current = true;
    try {
      for (;;) {
        const layout = activeNativeLayout;
        const visible = [...visiblePagesRef.current].sort((a, b) => a - b);
        if (!layout || visible.length === 0) break;
        const total = layout.pages.length;
        const wanted = [visible[0] - 1, ...visible, visible[visible.length - 1] + 1].filter(
          (i, idx, arr) => i >= 0 && i < total && arr.indexOf(i) === idx
        );
        const next = visible.find((i) => !proofedPagesRef.current.has(i)) ??
          wanted.find((i) => !proofedPagesRef.current.has(i));
        const windowChanged = wanted.join(',') !== proofWindowRef.current.join(',');
        if (next === undefined && !windowChanged) {
          void scanRemainingPages();
          break;
        }
        const version = layoutVersionRef.current;
        proofWindowRef.current = wanted;
        const res = await nativeCompute.sessionProofPages(wanted, next === undefined ? [] : [next]);
        if (!res) break; // fuera de Tauri o error: sin revisión nativa
        if (version !== layoutVersionRef.current) continue; // el documento cambió: reevaluar
        for (const r of res) {
          proofedPagesRef.current.add(r.pageIndex);
          scannedPagesRef.current.add(r.pageIndex);
          pageMarksRef.current.set(r.pageIndex, r.marks);
        }
        if (res.length > 0) {
          mergeProofMarks(res);
          publishProof(true);
        }
        // Cede el hilo entre páginas para que escribir y desplazarse siga fluido.
        await new Promise((resolve) => setTimeout(resolve, 24));
      }
    } finally {
      pumpingRef.current = false;
    }
  };

  const schedulePump = (delay = 120) => {
    if (pumpTimerRef.current !== null) window.clearTimeout(pumpTimerRef.current);
    pumpTimerRef.current = window.setTimeout(() => {
      pumpTimerRef.current = null;
      void pumpProofing();
    }, delay);
  };

  const pageCount = nativeLayout?.pages.length ?? 0;
  useEffect(() => {
    const root = scrollRef.current;
    const host = bodyHostRef.current;
    if (!root || !host || pageCount === 0) return;
    visiblePagesRef.current = new Set();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.pageIndex);
          if (Number.isNaN(idx)) continue;
          if (entry.isIntersecting) visiblePagesRef.current.add(idx);
          else visiblePagesRef.current.delete(idx);
        }
        schedulePump();
      },
      { root, rootMargin: '150px 0px', threshold: 0 }
    );
    host.querySelectorAll('svg.looma-native-svg-page').forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      if (pumpTimerRef.current !== null) window.clearTimeout(pumpTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageCount, externalDocxBase64]);

  const applySnapshot = (
    snap: { layout: NativeLayoutResult; caret: NativeCaretVisual },
    markModified = false
  ) => {
    // Rust ya re-reviso (en la edición) las páginas de la ventana visible: se consideran revisadas.
    layoutVersionRef.current += 1;
    proofedPagesRef.current = new Set(proofWindowRef.current);
    // Las páginas de la ventana vienen revisadas en el snapshot; el resto se vuelve a escanear en segundo plano.
    for (const key of [...pageMarksRef.current.keys()]) {
      if (key >= snap.layout.pages.length) pageMarksRef.current.delete(key);
    }
    for (const i of proofWindowRef.current) {
      const pg = snap.layout.pages[i];
      if (pg) pageMarksRef.current.set(i, pg.proofMarks || []);
    }
    scannedPagesRef.current = new Set(proofWindowRef.current);
    schedulePump(250);
    setNativeLayout(snap.layout);
    setCaret(snap.caret);
    setCaretVisible(true);
    activeNativeLayout = snap.layout;
    setHistoryState(snap.caret.canUndo, snap.caret.canRedo);
    if (snap.caret.formatting) {
      const f = snap.caret.formatting;
      setFormatting({
        fontFamily: f.font,
        fontSize: f.size,
        bold: f.bold,
        italic: f.italic,
        underline: f.underline,
        strike: f.strike,
        color: f.color,
        alignment: f.align,
      });
      setIsTableActive(f.inTable);
      if (!f.inTable) {
        const curTab = useDocumentStore.getState().activeTab;
        if (curTab === 'tabla' || curTab === 'tabla-diseno' || curTab === 'tabla-disposicion') {
          useDocumentStore.getState().setActiveTab('inicio');
        }
      }
    }
    setMetadata({
      pageCount: snap.layout.pages.length,
      currentPage: snap.caret.pageIndex + 1,
      wordCount: snap.layout.wordCount,
      characterCount: snap.layout.charCount,
      ...(markModified ? { isModified: true } : {}),
    });
    // Sincronizar reglas horizontal y vertical con las dimensiones y márgenes reales de la página activa
    const activePage = snap.layout.pages[snap.caret.pageIndex] || snap.layout.pages[0];
    if (activePage) {
      setPageSetup({
        width: Math.round(activePage.width),
        height: Math.round(activePage.height),
        orientation: activePage.width > activePage.height ? 'landscape' : 'portrait',
        margins: {
          top: Math.round(activePage.marginTop ?? activePage.headerZoneY ?? 72),
          right: Math.round(activePage.marginRight ?? 72),
          bottom: Math.round(
            activePage.marginBottom ??
              Math.max(36, activePage.height - (activePage.footerZoneY || activePage.height - 72))
          ),
          left: Math.round(activePage.marginLeft ?? 72),
        },
      });
    }
  };

  useEffect(() => {
    registerRustSessionHandler((op, markModified = true) => {
      void nativeCompute.sessionEdit(op).then((snap) => {
        if (snap) applySnapshot(snap, markModified);
      });
    });
    return () => registerRustSessionHandler(null);
  }, []);

  useEffect(() => {
    if (!externalDocxBase64) return;

    let cancelled = false;
    setIsRendering(true);
    setRenderError(null);
    setNativeLayout(null);
    setCaret(null);

    const run = async () => {
      // 1. Abrir sesión interactiva 100% nativa en Rust (`EditorSession`)
      proofWindowRef.current = [];
      proofedPagesRef.current = new Set();
      pageMarksRef.current = new Map();
      scannedPagesRef.current = new Set();
      ignoredOnceRef.current = new Set();
      useProofStore.getState().reset();
      const snap = await nativeCompute.sessionOpenDocx(externalDocxBase64);
      if (cancelled) return;

      if (snap && snap.layout.pages.length > 0) {
        applySnapshot(snap, false);
        setIsRendering(false);
        void checkDocumentFonts(snap.layout.usedFonts || []).then((missing) => {
          if (!cancelled) useDocumentStore.getState().setMissingFonts(missing);
        });
        return;
      }

      // 2. Fallback automático fuera de Tauri (navegador web)
      if (!bodyHostRef.current || !styleHostRef.current) {
        setIsRendering(false);
        return;
      }
      const styleEl = styleHostRef.current;
      const bodyEl = bodyHostRef.current;
      styleEl.innerHTML = '';
      bodyEl.innerHTML = '';

      const bytes = base64ToUint8Array(externalDocxBase64);
      await renderAsync(bytes, bodyEl, styleEl, {
        className: 'looma-docx',
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        ignoreLastRenderedPageBreak: false,
        experimental: true,
        trimXmlDeclaration: true,
        useBase64URL: true,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderEndnotes: true,
      });

      if (cancelled || !bodyHostRef.current) return;
      repairPrivateUseGlyphsInDom(bodyHostRef.current);
      const sections = Array.from(bodyHostRef.current.querySelectorAll('section.looma-docx'));
      const stats = await nativeCompute.analyzeDocument(bodyHostRef.current.innerText || '');
      if (!cancelled) {
        setMetadata({
          pageCount: Math.max(1, sections.length),
          currentPage: 1,
          wordCount: stats.wordCount,
          characterCount: stats.charCount,
        });
      }
    };

    run()
      .catch((err) => {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!cancelled) setIsRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [externalDocxBase64, setMetadata]);

  // «Sustituir por Arial» del aviso de tipografías: se aplica en el motor nativo.
  const applySnapshotRef = useRef(applySnapshot);
  applySnapshotRef.current = applySnapshot;
  useEffect(() => {
    const onReplaceFonts = (ev: Event) => {
      const d = (ev as CustomEvent).detail as {
        fonts: string[];
        fallback: string;
        done: (ok: boolean) => void;
      };
      void (async () => {
        try {
          const snap = await nativeCompute.sessionEdit({ op: 'replaceFonts', fonts: d.fonts, fallback: d.fallback });
          if (snap) applySnapshotRef.current?.(snap, true);
          d.done(Boolean(snap));
        } catch {
          d.done(false);
        }
      })();
    };
    window.addEventListener('looma:replace-fonts', onReplaceFonts);
    return () => window.removeEventListener('looma:replace-fonts', onReplaceFonts);
  }, []);

  const editMemoryBufRef = useRef<string>('');
  const editMemoryTimerRef = useRef<number | null>(null);

  const dispatchEdit = async (op: NativeEditOp, markModified = true) => {
    const snap = await nativeCompute.sessionEdit(op);
    if (snap) applySnapshot(snap, markModified);
    if (op.op === 'insertText' && op.text) {
      editMemoryBufRef.current += op.text;
      if (editMemoryTimerRef.current) window.clearTimeout(editMemoryTimerRef.current);
      editMemoryTimerRef.current = window.setTimeout(() => {
        const snippet = editMemoryBufRef.current.trim();
        editMemoryBufRef.current = '';
        if (AI_ENABLED && snippet.length >= 4) {
          const meta = useDocumentStore.getState().metadata;
          void useAiMcpStore
            .getState()
            .recordDocumentEdit(meta.title, meta.filePath, 'Edición de texto', snippet);
        }
      }, 2200);
    }
  };

  const isComposingRef = useRef(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    mark: NativeProofMark | null;
  } | null>(null);
  const [hoverProof, setHoverProof] = useState<{
    mark: NativeProofMark;
    clientX: number;
    clientY: number;
  } | null>(null);
  const [clickedProof, setClickedProof] = useState<{
    mark: NativeProofMark;
    clientX: number;
    clientY: number;
  } | null>(null);

  // Las sugerencias de diccionario se piden bajo demanda (son lentas); mientras llegan, la marca trae la propia palabra.
  const [resolvedSuggestions, setResolvedSuggestions] = useState<Record<string, string>>({});
  const suggestionFor = (m: NativeProofMark) =>
    m.kind === 'spelling' && m.suggestion === m.word ? resolvedSuggestions[m.word] ?? m.suggestion : m.suggestion;
  // La tarjeta de sugerencias es interactiva: al salir de la palabra se oculta con un pequeño retardo
  // para poder llevar el cursor hasta ella y elegir una de las palabras sugeridas.
  const hoverHideTimer = useRef<number | null>(null);
  const cancelHoverHide = () => {
    if (hoverHideTimer.current !== null) {
      window.clearTimeout(hoverHideTimer.current);
      hoverHideTimer.current = null;
    }
  };
  const scheduleHoverHide = () => {
    cancelHoverHide();
    hoverHideTimer.current = window.setTimeout(() => setHoverProof(null), 380);
  };
  const handleHoverProof = (info: { mark: NativeProofMark; clientX: number; clientY: number } | null) => {
    if (info) {
      cancelHoverHide();
      setHoverProof(info);
    } else {
      scheduleHoverHide();
    }
  };
  const watchedMark = contextMenu?.mark ?? clickedProof?.mark ?? hoverProof?.mark ?? null;
  useEffect(() => {
    if (!watchedMark || watchedMark.kind !== 'spelling' || watchedMark.suggestion !== watchedMark.word) return;
    const word = watchedMark.word;
    if (resolvedSuggestions[word] !== undefined) return;
    let cancelled = false;
    void nativeCompute.suggestWord(word).then((sug) => {
      if (!cancelled && sug) setResolvedSuggestions((prev) => ({ ...prev, [word]: sug }));
    });
    return () => {
      cancelled = true;
    };
  }, [watchedMark, resolvedSuggestions]);

  const handleAddToDictionary = async (word: string) => {
    await nativeCompute.addToDictionary(word);
    setClickedProof(null);
    setHoverProof(null);
    await dispatchEdit({ op: 'refreshLayout' }, false);
  };

  const handleIgnoreProof = async (word: string) => {
    await nativeCompute.ignoreSpellWord(word);
    setClickedProof(null);
    setHoverProof(null);
    await dispatchEdit({ op: 'refreshLayout' }, false);
  };

  // Acciones del panel lateral de ortografía (siempre apuntan a la versión más reciente de las funciones).
  const proofActionsRef = useRef<ProofActions | null>(null);
  proofActionsRef.current = {
    resolveSuggestion: async (item) => {
      if (item.kind === 'grammar' || item.suggestion !== item.word) return item.suggestion;
      return (await nativeCompute.suggestWord(item.word)) ?? item.word;
    },
    change: async (item, replacement) => {
      // Colocar el cursor en el párrafo de la palabra y reemplazar ahí.
      const snap = await nativeCompute.sessionClick(item.pageIndex, item.x + 2, item.y - 2, false);
      if (snap) applySnapshot(snap, false);
      await dispatchEdit({ op: 'replaceWord', word: item.word, replacement }, true);
    },
    changeAll: async (item, replacement) => {
      await dispatchEdit({ op: 'replaceAllWords', word: item.word, replacement }, true);
    },
    ignoreOnce: (item) => {
      ignoredOnceRef.current.add(item.id);
      bumpIgnored((n) => n + 1);
      publishProof(false);
    },
    ignoreAll: async (item) => {
      await nativeCompute.ignoreSpellWord(item.word);
      await dispatchEdit({ op: 'refreshLayout' }, false);
    },
    addToDictionary: async (item) => {
      await nativeCompute.addToDictionary(item.word);
      await dispatchEdit({ op: 'refreshLayout' }, false);
    },
    goTo: async (item) => {
      const root = scrollRef.current;
      const svg = bodyHostRef.current?.querySelector<SVGSVGElement>(
        `svg.looma-native-svg-page[data-page-index="${item.pageIndex}"]`
      );
      const page = activeNativeLayout?.pages[item.pageIndex];
      if (root && svg && page) {
        const k = svg.getBoundingClientRect().height / page.height;
        const top =
          svg.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop + item.y * k - root.clientHeight / 3;
        root.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
      const snap = await nativeCompute.sessionClick(item.pageIndex, item.x + 2, item.y - 2, false);
      if (snap) applySnapshot(snap, false);
    },
  };
  useEffect(() => {
    const stable: ProofActions = {
      resolveSuggestion: (i) => proofActionsRef.current!.resolveSuggestion(i),
      change: (i, r) => proofActionsRef.current!.change(i, r),
      changeAll: (i, r) => proofActionsRef.current!.changeAll(i, r),
      ignoreOnce: (i) => proofActionsRef.current!.ignoreOnce(i),
      ignoreAll: (i) => proofActionsRef.current!.ignoreAll(i),
      addToDictionary: (i) => proofActionsRef.current!.addToDictionary(i),
      goTo: (i) => proofActionsRef.current!.goTo(i),
    };
    useProofStore.getState().registerActions('fidelity', stable);
    return () => {
      useProofStore.getState().registerActions('fidelity', null);
      useProofStore.getState().reset();
    };
  }, []);

  const handlePagePointer = async (
    pageIndex: number,
    x: number,
    y: number,
    doubleClick: boolean,
    clickedMark?: { mark: NativeProofMark; clientX: number; clientY: number } | null
  ) => {
    setContextMenu(null);
    setClickedProof(clickedMark ?? null);
    imeInputRef.current?.focus({ preventScroll: true });
    const snap = await nativeCompute.sessionClick(pageIndex, x, y, doubleClick);
    if (snap) applySnapshot(snap, false);
    requestAnimationFrame(() => {
      imeInputRef.current?.focus({ preventScroll: true });
    });
  };

  const handlePageContextMenu = async (
    pageIndex: number,
    pageX: number,
    pageY: number,
    clientX: number,
    clientY: number,
    mark: NativeProofMark | null
  ) => {
    setHoverProof(null);
    const snap = await nativeCompute.sessionClick(pageIndex, pageX, pageY, false);
    if (snap) applySnapshot(snap, false);
    setContextMenu({ x: clientX, y: clientY, mark });
  };

  const handleImeKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      void dispatchEdit(e.shiftKey ? { op: 'redo' } : { op: 'undo' }, true);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      void dispatchEdit({ op: 'redo' }, true);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      let op: NativeEditOp | null = null;
      if (!e.shiftKey) {
        if (k === 'b') op = { op: 'toggleBold' };
        else if (k === 'i') op = { op: 'toggleItalic' };
        else if (k === 'u') op = { op: 'toggleUnderline' };
        else if (k === 'l') op = { op: 'setAlign', align: 'left' };
        else if (k === 'e') op = { op: 'setAlign', align: 'center' };
        else if (k === 'r') op = { op: 'setAlign', align: 'right' };
        else if (k === 'j') op = { op: 'setAlign', align: 'justify' };
        else if (k === '+' || k === '=') op = { op: 'toggleVertAlign', sup: false };
        else if (k === ' ') op = { op: 'clearFormat' };
      } else if (k === 'x') op = { op: 'toggleStrike' };
      else if (k === '=' || k === '+') op = { op: 'toggleVertAlign', sup: true };
      if (op) {
        e.preventDefault();
        void dispatchEdit(op, true);
        return;
      }
    }
    switch (e.key) {
      case 'Backspace':
        e.preventDefault();
        void dispatchEdit({ op: 'backspace' }, true);
        break;
      case 'Delete':
        e.preventDefault();
        void dispatchEdit({ op: 'delete' }, true);
        break;
      case 'Enter':
        e.preventDefault();
        void dispatchEdit({ op: 'enter' }, true);
        break;
      case 'Tab':
        e.preventDefault();
        void dispatchEdit(e.shiftKey ? { op: 'shiftTab' } : { op: 'tab' }, false);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        void dispatchEdit({ op: 'moveLeft' }, false);
        break;
      case 'ArrowRight':
        e.preventDefault();
        void dispatchEdit({ op: 'moveRight' }, false);
        break;
      case 'Home':
        e.preventDefault();
        void dispatchEdit({ op: 'home' }, false);
        break;
      case 'End':
        e.preventDefault();
        void dispatchEdit({ op: 'end' }, false);
        break;
      case 'Escape':
        if (caret?.zone === 'header' || caret?.zone === 'footer') {
          e.preventDefault();
          void dispatchEdit({ op: 'exitHeaderFooter' }, false);
        }
        break;
    }
  };

  const scale = Math.max(0.5, Math.min(2, (metadata.zoom || 100) / 100));

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        if (!contextMenu) {
          setContextMenu({ x: e.clientX, y: e.clientY, mark: null });
        }
      }}
      className={`flex-1 flex flex-col w-full h-full overflow-hidden ${DESK_CLASSES[appTheme]} relative`}
    >
      {/* Puente IME/Teclado oculto (0px, sin divs editables en la página) que envía todo al core Rust */}
      <textarea
        ref={imeInputRef}
        aria-label="Entrada de texto nativa"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onKeyDown={handleImeKeyDown}
        onCompositionStart={() => {
          isComposingRef.current = true;
        }}
        onCompositionEnd={(e) => {
          isComposingRef.current = false;
          const val = e.currentTarget.value;
          if (val) {
            e.currentTarget.value = '';
            void dispatchEdit({ op: 'insertText', text: val }, true);
          }
        }}
        onInput={(e) => {
          if (isComposingRef.current) return;
          const val = e.currentTarget.value;
          if (val) {
            e.currentTarget.value = '';
            void dispatchEdit({ op: 'insertText', text: val }, true);
          }
        }}
        onPaste={(e) => {
          const text = e.clipboardData?.getData('text/plain');
          if (text) {
            e.preventDefault();
            void dispatchEdit({ op: 'insertText', text }, true);
          }
        }}
        className="fixed opacity-0 pointer-events-none w-px h-px -left-10 -top-10"
      />

      {/* Lienzo desplazable con regla graduada y zoom real */}
      <div ref={scrollRef} className="flex-1 overflow-auto relative">
        <div className="sticky top-0 z-20">
          <DocumentRuler />
        </div>

        {isRendering && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/10 backdrop-blur-[1px] z-20">
            <div className="bg-[var(--looma-surface)] border border-[var(--looma-hairline)] px-4 py-3 flex items-center gap-2.5 shadow-xl">
              <div className="w-4 h-4 border-2 border-[#2F6BFF]/30 border-t-[#2F6BFF] rounded-full animate-spin" />
              <span className="text-xs font-medium text-[var(--looma-text)]">
                {isEn ? 'Loading document...' : 'Cargando documento...'}
              </span>
            </div>
          </div>
        )}

        {renderError && (
          <div className="max-w-lg mx-auto mt-10 p-4 bg-red-500/10 border border-red-500/30 text-red-500 text-xs">
            <div className="font-semibold mb-1">
              {isEn ? 'Could not render document' : 'No se pudo renderizar el documento'}
            </div>
            <div>{renderError}</div>
          </div>
        )}

        <div ref={styleHostRef} className="hidden" />
        <div
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top center',
            width: scale !== 1 ? `${100 / scale}%` : '100%',
            margin: '0 auto',
          }}
        >
          <div ref={bodyHostRef} className="looma-docx-wrapper flex flex-col items-center py-6 pb-16">
            {nativeLayout?.pages.map((page) => {
              const isActivePage = (caret?.pageIndex ?? 0) === page.pageIndex;
              return (
                <div key={page.pageIndex} className="flex items-start">
                  <div className={isActivePage ? 'opacity-100 transition-opacity' : 'opacity-0 pointer-events-none transition-opacity'}>
                    <VerticalDocumentRuler />
                  </div>
                  <NativeDisplayPageView
                    page={
                      ignoredOnceRef.current.size > 0
                        ? {
                            ...page,
                            proofMarks: (page.proofMarks || []).filter(
                              (m) => !ignoredOnceRef.current.has(markKey(page.pageIndex, m))
                            ),
                          }
                        : page
                    }
                    caret={caret}
                    caretVisible={caretVisible}
                    onPagePointer={(pi, x, y, dbl, cm) => void handlePagePointer(pi, x, y, dbl, cm)}
                    onPageContextMenu={(pi, px, py, cx, cy, mark) => {
                      setClickedProof(null);
                      void handlePageContextMenu(pi, px, py, cx, cy, mark);
                    }}
                    onHoverProof={handleHoverProof}
                    onExitHeaderFooter={() => void dispatchEdit({ op: 'exitHeaderFooter' }, false)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tarjeta interactiva al hacer clic (o tooltip al pasar mouse) sobre subrayado rojo o azul */}
      {(clickedProof || hoverProof) && !contextMenu && (() => {
        const active = clickedProof || hoverProof!;
        const isInteractive = Boolean(clickedProof);
        const isGrammar = active.mark.kind === 'grammar';
        return (
          <div
            editor-component="menu"
            style={{
              left: Math.min(active.clientX + 8, window.innerWidth - 290),
              top: Math.max(12, active.clientY + 6),
            }}
            onMouseEnter={cancelHoverHide}
            onMouseLeave={() => {
              if (!clickedProof) scheduleHoverHide();
            }}
            className="fixed z-[105] w-68 bg-[var(--looma-chrome)] text-[var(--looma-text)] border border-[var(--looma-hairline-strong)] shadow-xl p-2.5 text-xs space-y-1.5 pointer-events-auto"
          >
            <div
              className={`font-mono text-[9px] uppercase tracking-[0.14em] ${
                isGrammar ? 'text-[#2563EB]' : 'text-[#DC2626]'
              }`}
            >
              {isGrammar ? 'Gramática, estilo y puntuación' : 'Ortografía'}
            </div>
            {isGrammar ? (
              <button
                type="button"
                onClick={() => {
                  void dispatchEdit(
                    { op: 'replaceWord', word: active.mark.word, replacement: suggestionFor(active.mark) },
                    true
                  );
                  setClickedProof(null);
                }}
                className="w-full px-2 py-1 border border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] hover:brightness-110 flex items-center justify-between text-left cursor-pointer"
              >
                <span className="flex items-center gap-1.5 text-xs">
                  <span className={`line-through ${isGrammar ? 'text-[#2563EB]' : 'text-[#DC2626]'}`}>
                    {active.mark.word}
                  </span>
                  <span className="opacity-60">→</span>
                  <strong className="text-[var(--looma-accent)]">
                    {suggestionFor(active.mark) || '(eliminar)'}
                  </strong>
                </span>
              </button>
            ) : (
              <SuggestionList
                word={active.mark.word}
                primary={suggestionFor(active.mark)}
                compact
                onPick={(replacement) => {
                  void dispatchEdit({ op: 'replaceWord', word: active.mark.word, replacement }, true);
                  setClickedProof(null);
                  setHoverProof(null);
                }}
              />
            )}
            <p className="text-[10.5px] leading-snug text-[var(--looma-muted-strong)]">
              {active.mark.reason}
            </p>
            {isInteractive || !isGrammar ? (
              <div className="flex items-center justify-between pt-1 border-t border-[var(--looma-hairline)]">
                {!isGrammar && (
                  <button
                    type="button"
                    onClick={() => void handleAddToDictionary(active.mark.word)}
                    className="font-mono text-[9.5px] uppercase text-[var(--looma-accent)] hover:underline cursor-pointer"
                  >
                    + Agregar al diccionario
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleIgnoreProof(active.mark.word)}
                  className="font-mono text-[9.5px] uppercase text-[var(--looma-muted)] hover:text-[var(--looma-text)] cursor-pointer"
                >
                  Omitir
                </button>
              </div>
            ) : (
              <div className="font-mono text-[9px] opacity-60">
                Haz clic para corregir o agregar al diccionario
              </div>
            )}
          </div>
        );
      })()}

      {/* Menú contextual nativo estilo Microsoft Word / WordCraft */}
      {contextMenu && (
        <EditorContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          proofKind={contextMenu.mark?.kind ?? 'spelling'}
          spellIssue={
            contextMenu.mark
              ? ({
                  id: `${contextMenu.mark.x}_${contextMenu.mark.y}_${contextMenu.mark.word}`,
                  word: contextMenu.mark.word,
                  suggestion: suggestionFor(contextMenu.mark),
                  reason: contextMenu.mark.reason,
                  startIndex: 0,
                  endIndex: contextMenu.mark.word.length,
                } as SpellcheckIssue)
              : null
          }
          onApplyNativeSpell={(word, suggestion) => {
            void dispatchEdit({ op: 'replaceWord', word, replacement: suggestion }, true);
          }}
          onAddToDictionary={(word) => {
            void handleAddToDictionary(word);
          }}
          onIgnoreNativeSpell={(word) => {
            void handleIgnoreProof(word);
          }}
          onPastePlainText={(text) => {
            void dispatchEdit({ op: 'insertText', text }, true);
          }}
          onClose={() => {
            setContextMenu(null);
            requestAnimationFrame(() => imeInputRef.current?.focus({ preventScroll: true }));
          }}
          onSpellUpdated={() => {}}
        />
      )}
    </div>
  );
};
