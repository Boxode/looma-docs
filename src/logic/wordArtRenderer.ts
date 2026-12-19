/**
 * Generador vectorial SVG de WordArt basado en los 8 estilos oficiales y warps de WordCraft
 * (`wordcraft/crates/doc/src/wordart.rs`: solid, outlined, hollow, gradient, shadowed, glowing, reflected, sunset).
 */

export type WordArtStyleId =
  | 'solid'
  | 'outlined'
  | 'hollow'
  | 'gradient'
  | 'shadowed'
  | 'glowing'
  | 'reflected'
  | 'sunset';

export type WordArtWarpId = 'plain' | 'archUp' | 'archDown' | 'wave' | 'slantUp';

export interface WordArtPreset {
  id: WordArtStyleId;
  label: string;
  previewStyle: React.CSSProperties;
}

export const WORDCRAFT_ART_STYLES: WordArtPreset[] = [
  {
    id: 'solid',
    label: 'Acento sólido',
    previewStyle: { color: '#2F6BFF' },
  },
  {
    id: 'outlined',
    label: 'Claro con contorno',
    previewStyle: {
      color: '#ffffff',
      WebkitTextStroke: '1.5px #2F6BFF',
    },
  },
  {
    id: 'hollow',
    label: 'Contorno hueco',
    previewStyle: {
      color: 'transparent',
      WebkitTextStroke: '1.5px #0f172a',
    },
  },
  {
    id: 'gradient',
    label: 'Degradado Acento',
    previewStyle: {
      background: 'linear-gradient(180deg, #2F6BFF 0%, #06B6D4 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
    },
  },
  {
    id: 'shadowed',
    label: 'Oscuro con sombra',
    previewStyle: {
      color: '#1e293b',
      textShadow: '2px 3px 3px rgba(15, 23, 42, 0.45)',
    },
  },
  {
    id: 'glowing',
    label: 'Resplandor suave',
    previewStyle: {
      color: '#ffffff',
      WebkitTextStroke: '1px #2F6BFF',
      textShadow: '0 0 8px rgba(47, 107, 255, 0.85)',
    },
  },
  {
    id: 'reflected',
    label: 'Acento con reflejo',
    previewStyle: {
      color: '#2F6BFF',
      textShadow: '0 7px 3px rgba(47, 107, 255, 0.28)',
    },
  },
  {
    id: 'sunset',
    label: 'Degradado cálido',
    previewStyle: {
      background: 'linear-gradient(180deg, #F97316 0%, #E11D48 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      WebkitTextStroke: '0.6px #450a0a',
    },
  },
];

export const WORDCRAFT_WARPS: Array<{ id: WordArtWarpId; label: string }> = [
  { id: 'plain', label: 'Normal' },
  { id: 'archUp', label: 'Arco ↑' },
  { id: 'archDown', label: 'Arco ↓' },
  { id: 'wave', label: 'Onda' },
  { id: 'slantUp', label: 'Inclinado' },
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderWordArtToSvgDataUrl(
  rawText: string,
  styleId: WordArtStyleId = 'gradient',
  warp: WordArtWarpId = 'plain'
): { dataUrl: string; width: number; height: number } {
  const text = rawText.trim() || 'Looma Docs';
  const fontSize = 42;
  const estWidth = Math.max(220, Math.min(540, text.length * 24 + 64));
  const hasReflection = styleId === 'reflected';
  const height = warp === 'plain' ? (hasReflection ? 112 : 84) : 136;

  let fill = '#2F6BFF';
  let stroke = 'none';
  let strokeWidth = 0;
  let filter = '';
  let defs = '';

  switch (styleId) {
    case 'solid':
      fill = '#2F6BFF';
      break;
    case 'outlined':
      fill = '#ffffff';
      stroke = '#2F6BFF';
      strokeWidth = 2.2;
      break;
    case 'hollow':
      fill = 'none';
      stroke = '#0f172a';
      strokeWidth = 2.2;
      break;
    case 'gradient':
      defs += `
        <linearGradient id="wa_grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2F6BFF" />
          <stop offset="100%" stop-color="#06B6D4" />
        </linearGradient>`;
      fill = 'url(#wa_grad)';
      break;
    case 'shadowed':
      defs += `
        <filter id="wa_shadow" x="-15%" y="-15%" width="130%" height="145%">
          <feDropShadow dx="3" dy="4" stdDeviation="2.5" flood-color="#0f172a" flood-opacity="0.45" />
        </filter>`;
      fill = '#1e293b';
      filter = 'url(#wa_shadow)';
      break;
    case 'glowing':
      defs += `
        <filter id="wa_glow" x="-20%" y="-25%" width="140%" height="160%">
          <feDropShadow dx="0" dy="0" stdDeviation="4.5" flood-color="#2F6BFF" flood-opacity="0.85" />
        </filter>`;
      fill = '#ffffff';
      stroke = '#2F6BFF';
      strokeWidth = 1.4;
      filter = 'url(#wa_glow)';
      break;
    case 'reflected':
      defs += `
        <linearGradient id="wa_refl_mask" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2F6BFF" stop-opacity="0.38" />
          <stop offset="100%" stop-color="#2F6BFF" stop-opacity="0" />
        </linearGradient>`;
      fill = '#2F6BFF';
      break;
    case 'sunset':
      defs += `
        <linearGradient id="wa_sunset" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#F97316" />
          <stop offset="100%" stop-color="#E11D48" />
        </linearGradient>`;
      fill = 'url(#wa_sunset)';
      stroke = '#450a0a';
      strokeWidth = 1.0;
      break;
  }

  const escaped = escapeXml(text);
  const cx = estWidth / 2;
  let bodyMarkup = '';

  if (warp === 'plain') {
    const baseY = hasReflection ? 56 : 56;
    bodyMarkup = `
      <text x="${cx}" y="${baseY}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="${fontSize}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" paint-order="stroke" ${filter ? `filter="${filter}"` : ''}>${escaped}</text>`;
    if (hasReflection) {
      bodyMarkup += `
        <g transform="translate(0, ${baseY * 2 + 4}) scale(1, -0.62)">
          <text x="${cx}" y="${baseY}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="${fontSize}" fill="url(#wa_refl_mask)">${escaped}</text>
        </g>`;
    }
  } else {
    let pathD = '';
    if (warp === 'archUp') {
      pathD = `M 24 ${height - 26} Q ${cx} 12 ${estWidth - 24} ${height - 26}`;
    } else if (warp === 'archDown') {
      pathD = `M 24 38 Q ${cx} ${height - 6} ${estWidth - 24} 38`;
    } else if (warp === 'wave') {
      pathD = `M 20 ${height * 0.56} Q ${estWidth * 0.28} 18 ${cx} ${height * 0.56} T ${estWidth - 20} ${height * 0.56}`;
    } else {
      // slantUp
      pathD = `M 24 ${height - 28} L ${estWidth - 24} 42`;
    }
    defs += `<path id="wa_path" d="${pathD}" fill="none" />`;
    bodyMarkup = `
      <text font-family="Arial, sans-serif" font-weight="800" font-size="${fontSize - 4}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" paint-order="stroke" ${filter ? `filter="${filter}"` : ''}>
        <textPath href="#wa_path" startOffset="50%" text-anchor="middle">${escaped}</textPath>
      </text>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${estWidth}" height="${height}" viewBox="0 0 ${estWidth} ${height}">
    <defs>${defs}</defs>
    ${bodyMarkup}
  </svg>`;

  const base64 = btoa(unescape(encodeURIComponent(svg)));
  return {
    dataUrl: `data:image/svg+xml;base64,${base64}`,
    width: Math.round(estWidth * 0.85),
    height: Math.round(height * 0.85),
  };
}
