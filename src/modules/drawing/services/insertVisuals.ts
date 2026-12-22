/**
 * Generadores de gráficos vectoriales SVG (Formas, Iconos, SmartArt y Gráficos)
 * que se insertan como imágenes nítidas en el lienzo de Looma Docs.
 */

const svgToDataUrl = (svg: string): string => {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
};

export interface ShapePreset {
  id: string;
  name: string;
  preview: string;
  width: number;
  height: number;
  svg: string;
}

export const SHAPE_PRESETS: ShapePreset[] = [
  {
    id: 'rect',
    name: 'Rectángulo',
    preview: '▭',
    width: 180,
    height: 100,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="100" viewBox="0 0 180 100"><rect x="4" y="4" width="172" height="92" rx="4" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'rounded',
    name: 'Rectángulo redondeado',
    preview: '▢',
    width: 180,
    height: 100,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="100" viewBox="0 0 180 100"><rect x="4" y="4" width="172" height="92" rx="22" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'circle',
    name: 'Elipse / Círculo',
    preview: '●',
    width: 120,
    height: 120,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'triangle',
    name: 'Triángulo',
    preview: '▲',
    width: 130,
    height: 115,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="130" height="115" viewBox="0 0 130 115"><polygon points="65,6 124,108 6,108" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'diamond',
    name: 'Rombo (Decisión)',
    preview: '◆',
    width: 130,
    height: 115,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="130" height="115" viewBox="0 0 130 115"><polygon points="65,5 124,57 65,110 6,57" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'arrow-right',
    name: 'Flecha derecha',
    preview: '➔',
    width: 170,
    height: 76,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="170" height="76" viewBox="0 0 170 76"><polygon points="8,24 114,24 114,8 164,38 114,68 114,52 8,52" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'callout',
    name: 'Globo de llamada',
    preview: '💬',
    width: 190,
    height: 115,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="115" viewBox="0 0 190 115"><path d="M18 8h154a10 10 0 0 1 10 10v62a10 10 0 0 1-10 10H68l-26 18 6-18H18a10 10 0 0 1-10-10V18A10 10 0 0 1 18 8z" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'star',
    name: 'Estrella',
    preview: '★',
    width: 120,
    height: 120,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><polygon points="60,8 75,42 112,46 84,71 92,108 60,89 28,108 36,71 8,46 45,42" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  },
];

export const buildShapeDataUrl = (preset: ShapePreset): string => svgToDataUrl(preset.svg);

export interface VectorSticker {
  id: string;
  label: string;
  path: string;
}

export const VECTOR_ICON_STICKERS: VectorSticker[] = [
  { id: 'check', label: 'Aprobado', path: '<circle cx="24" cy="24" r="18" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5"/><path d="M16 24.5l5.5 5.5 11-11.5" fill="none" stroke="#2F6BFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' },
  { id: 'idea', label: 'Idea', path: '<circle cx="24" cy="20" r="10" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5"/><path d="M19 32h10M20 36h8M24 6v2M10 20h2M36 20h2" stroke="#2F6BFF" stroke-width="2.5" stroke-linecap="round"/>' },
  { id: 'target', label: 'Objetivo', path: '<circle cx="24" cy="24" r="16" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.2"/><circle cx="24" cy="24" r="10" fill="none" stroke="#2F6BFF" stroke-width="2.2"/><circle cx="24" cy="24" r="4" fill="#2F6BFF"/>' },
  { id: 'shield', label: 'Seguridad', path: '<path d="M24 6l14 5v11c0 9-6 15-14 19-8-4-14-10-14-19V11l14-5z" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 24l4 4 8-8" fill="none" stroke="#2F6BFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' },
  { id: 'rocket', label: 'Lanzamiento', path: '<path d="M24 6c7 4 10 12 10 20l-10 6-10-6c0-8 3-16 10-20z" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5" stroke-linejoin="round"/><circle cx="24" cy="19" r="3" fill="#2F6BFF"/><path d="M19 34l5 6 5-6" fill="none" stroke="#22D3EE" stroke-width="2.5" stroke-linecap="round"/>' },
  { id: 'globe', label: 'Global', path: '<circle cx="24" cy="24" r="16" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5"/><ellipse cx="24" cy="24" rx="7" ry="16" fill="none" stroke="#2F6BFF" stroke-width="2"/><path d="M9 19h30M9 29h30" stroke="#2F6BFF" stroke-width="2"/>' },
  { id: 'users', label: 'Equipo', path: '<circle cx="18" cy="17" r="5" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.2"/><circle cx="31" cy="19" r="4" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.2"/><path d="M9 36c0-5 4-9 9-9s9 4 9 9M27 36c0-3.5 2.5-6.5 6-6.5s6 3 6 6.5" fill="none" stroke="#2F6BFF" stroke-width="2.2" stroke-linecap="round"/>' },
  { id: 'calendar', label: 'Agenda', path: '<rect x="8" y="11" width="32" height="28" rx="4" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2.5"/><path d="M8 19h32M16 7v7M32 7v7" stroke="#2F6BFF" stroke-width="2.5" stroke-linecap="round"/>' },
];

export const buildStickerDataUrl = (sticker: VectorSticker): string =>
  svgToDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 48 48">${sticker.path}</svg>`
  );

export type SmartArtType = 'process' | 'cycle' | 'hierarchy' | 'matrix';

export const buildSmartArtDataUrl = (type: SmartArtType): { dataUrl: string; width: number; height: number } => {
  if (type === 'process') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="120" viewBox="0 0 520 120">
      <rect x="8" y="20" width="142" height="80" rx="12" fill="#2F6BFF"/>
      <text x="79" y="54" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="13" font-weight="700">1. Análisis</text>
      <text x="79" y="74" text-anchor="middle" fill="#DBEAFE" font-family="Segoe UI, Arial" font-size="10">Definir objetivos</text>
      <path d="M158 60h22m-6-7l7 7-7 7" fill="none" stroke="#2F6BFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="189" y="20" width="142" height="80" rx="12" fill="#1D4ED8"/>
      <text x="260" y="54" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="13" font-weight="700">2. Desarrollo</text>
      <text x="260" y="74" text-anchor="middle" fill="#DBEAFE" font-family="Segoe UI, Arial" font-size="10">Ejecución clave</text>
      <path d="M339 60h22m-6-7l7 7-7 7" fill="none" stroke="#2F6BFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="370" y="20" width="142" height="80" rx="12" fill="#0F172A"/>
      <text x="441" y="54" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="13" font-weight="700">3. Entrega</text>
      <text x="441" y="74" text-anchor="middle" fill="#94A3B8" font-family="Segoe UI, Arial" font-size="10">Validación final</text>
    </svg>`;
    return { dataUrl: svgToDataUrl(svg), width: 520, height: 120 };
  }

  if (type === 'hierarchy') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="190" viewBox="0 0 520 190">
      <rect x="185" y="12" width="150" height="46" rx="10" fill="#0F172A"/>
      <text x="260" y="40" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Dirección General</text>
      <path d="M260 58v26M95 84h330M95 84v24M260 84v24M425 84v24" fill="none" stroke="#94A3B8" stroke-width="2"/>
      <rect x="25" y="108" width="140" height="58" rx="10" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2"/>
      <text x="95" y="135" text-anchor="middle" fill="#0F172A" font-family="Segoe UI, Arial" font-size="12" font-weight="700">Operaciones</text>
      <text x="95" y="152" text-anchor="middle" fill="#475569" font-family="Segoe UI, Arial" font-size="10">Gestión y procesos</text>
      <rect x="190" y="108" width="140" height="58" rx="10" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2"/>
      <text x="260" y="135" text-anchor="middle" fill="#0F172A" font-family="Segoe UI, Arial" font-size="12" font-weight="700">Producto</text>
      <text x="260" y="152" text-anchor="middle" fill="#475569" font-family="Segoe UI, Arial" font-size="10">Diseño e ingeniería</text>
      <rect x="355" y="108" width="140" height="58" rx="10" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2"/>
      <text x="425" y="135" text-anchor="middle" fill="#0F172A" font-family="Segoe UI, Arial" font-size="12" font-weight="700">Comercial</text>
      <text x="425" y="152" text-anchor="middle" fill="#475569" font-family="Segoe UI, Arial" font-size="10">Ventas y clientes</text>
    </svg>`;
    return { dataUrl: svgToDataUrl(svg), width: 520, height: 190 };
  }

  if (type === 'cycle') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220" viewBox="0 0 420 220">
      <circle cx="210" cy="110" r="68" fill="none" stroke="#CBD5E1" stroke-width="3" stroke-dasharray="6 5"/>
      <rect x="150" y="14" width="120" height="40" rx="20" fill="#2F6BFF"/>
      <text x="210" y="39" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="12" font-weight="700">Planificar</text>
      <rect x="282" y="90" width="120" height="40" rx="20" fill="#1D4ED8"/>
      <text x="342" y="115" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="12" font-weight="700">Ejecutar</text>
      <rect x="150" y="166" width="120" height="40" rx="20" fill="#0F172A"/>
      <text x="210" y="191" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="12" font-weight="700">Evaluar</text>
      <rect x="18" y="90" width="120" height="40" rx="20" fill="#0EA5E9"/>
      <text x="78" y="115" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial" font-size="12" font-weight="700">Optimizar</text>
    </svg>`;
    return { dataUrl: svgToDataUrl(svg), width: 420, height: 220 };
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="210" viewBox="0 0 460 210">
    <rect x="12" y="12" width="212" height="88" rx="12" fill="#EEF4FF" stroke="#2F6BFF" stroke-width="2"/>
    <text x="28" y="40" fill="#1D4ED8" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Fortalezas</text>
    <text x="28" y="62" fill="#475569" font-family="Segoe UI, Arial" font-size="11">Ventajas internas clave</text>
    <rect x="236" y="12" width="212" height="88" rx="12" fill="#F0FDFA" stroke="#0D9488" stroke-width="2"/>
    <text x="252" y="40" fill="#0F766E" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Oportunidades</text>
    <text x="252" y="62" fill="#475569" font-family="Segoe UI, Arial" font-size="11">Tendencias de crecimiento</text>
    <rect x="12" y="110" width="212" height="88" rx="12" fill="#FEF3C7" stroke="#D97706" stroke-width="2"/>
    <text x="28" y="138" fill="#B45309" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Debilidades</text>
    <text x="28" y="160" fill="#475569" font-family="Segoe UI, Arial" font-size="11">Áreas de mejora prioritarias</text>
    <rect x="236" y="110" width="212" height="88" rx="12" fill="#FFF1F2" stroke="#E11D48" stroke-width="2"/>
    <text x="252" y="138" fill="#BE123C" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Amenazas</text>
    <text x="252" y="160" fill="#475569" font-family="Segoe UI, Arial" font-size="11">Riesgos del entorno</text>
  </svg>`;
  return { dataUrl: svgToDataUrl(svg), width: 460, height: 210 };
};

export type ChartType = 'bar' | 'line' | 'pie';

export const buildChartDataUrl = (type: ChartType): { dataUrl: string; width: number; height: number } => {
  if (type === 'bar') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="230" viewBox="0 0 460 230">
      <rect x="1" y="1" width="458" height="228" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
      <text x="24" y="30" fill="#0F172A" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Rendimiento Trimestral</text>
      <path d="M44 60h390M44 100h390M44 140h390M44 180h390" stroke="#F1F5F9" stroke-width="1.5"/>
      <rect x="74" y="112" width="46" height="68" rx="6" fill="#2F6BFF"/>
      <rect x="164" y="84" width="46" height="96" rx="6" fill="#3B82F6"/>
      <rect x="254" y="64" width="46" height="116" rx="6" fill="#22D3EE"/>
      <rect x="344" y="48" width="46" height="132" rx="6" fill="#1D4ED8"/>
      <text x="97" y="202" text-anchor="middle" fill="#64748B" font-family="Segoe UI, Arial" font-size="11">T1</text>
      <text x="187" y="202" text-anchor="middle" fill="#64748B" font-family="Segoe UI, Arial" font-size="11">T2</text>
      <text x="277" y="202" text-anchor="middle" fill="#64748B" font-family="Segoe UI, Arial" font-size="11">T3</text>
      <text x="367" y="202" text-anchor="middle" fill="#64748B" font-family="Segoe UI, Arial" font-size="11">T4</text>
    </svg>`;
    return { dataUrl: svgToDataUrl(svg), width: 460, height: 230 };
  }

  if (type === 'line') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="230" viewBox="0 0 460 230">
      <rect x="1" y="1" width="458" height="228" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
      <text x="24" y="30" fill="#0F172A" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Tendencia de Crecimiento</text>
      <path d="M44 65h390M44 105h390M44 145h390M44 185h390" stroke="#F1F5F9" stroke-width="1.5"/>
      <polyline points="64,162 150,136 236,112 322,78 408,58" fill="none" stroke="#2F6BFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="64" cy="162" r="5" fill="#2F6BFF"/><circle cx="150" cy="136" r="5" fill="#2F6BFF"/>
      <circle cx="236" cy="112" r="5" fill="#2F6BFF"/><circle cx="322" cy="78" r="5" fill="#2F6BFF"/>
      <circle cx="408" cy="58" r="5" fill="#22D3EE"/>
      <text x="64" y="206" text-anchor="middle" fill="#64748B" font-family="Segoe UI, Arial" font-size="11">Ene</text>
      <text x="150" y="206" text-anchor="middle" fill="#64748B" font-family="Segoe UI, Arial" font-size="11">Feb</text>
      <text x="236" y="206" text-anchor="middle" fill="#64748B" font-family="Segoe UI, Arial" font-size="11">Mar</text>
      <text x="322" y="206" text-anchor="middle" fill="#64748B" font-family="Segoe UI, Arial" font-size="11">Abr</text>
      <text x="408" y="206" text-anchor="middle" fill="#64748B" font-family="Segoe UI, Arial" font-size="11">May</text>
    </svg>`;
    return { dataUrl: svgToDataUrl(svg), width: 460, height: 230 };
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220" viewBox="0 0 420 220">
    <rect x="1" y="1" width="418" height="218" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
    <text x="24" y="30" fill="#0F172A" font-family="Segoe UI, Arial" font-size="13" font-weight="700">Distribución Porcentual</text>
    <circle cx="135" cy="122" r="64" fill="#EEF4FF"/>
    <path d="M135 122 L135 58 A64 64 0 0 1 196 142 Z" fill="#2F6BFF"/>
    <path d="M135 122 L196 142 A64 64 0 0 1 82 158 Z" fill="#22D3EE"/>
    <path d="M135 122 L82 158 A64 64 0 0 1 135 58 Z" fill="#0F172A"/>
    <rect x="240" y="84" width="12" height="12" rx="3" fill="#2F6BFF"/><text x="260" y="94" fill="#334155" font-family="Segoe UI, Arial" font-size="11">Segmento A (44%)</text>
    <rect x="240" y="114" width="12" height="12" rx="3" fill="#22D3EE"/><text x="260" y="124" fill="#334155" font-family="Segoe UI, Arial" font-size="11">Segmento B (32%)</text>
    <rect x="240" y="144" width="12" height="12" rx="3" fill="#0F172A"/><text x="260" y="154" fill="#334155" font-family="Segoe UI, Arial" font-size="11">Segmento C (24%)</text>
  </svg>`;
  return { dataUrl: svgToDataUrl(svg), width: 420, height: 220 };
};
