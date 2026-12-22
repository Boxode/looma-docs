import { ElementType, IElement, ListStyle, ListType, RowFlex, TitleLevel, TabStopLeader, TabStopType } from '@hufe921/canvas-editor';
import type { UiLanguage } from '@/shared/i18n/translations';

/**
 * Catálogo de plantillas profesionales de Looma Docs.
 * Cada plantilla se construye con un pequeño DSL (títulos reales para el índice, tablas con formato,
 * listas, encabezado y pie) y existe en español e inglés. Las zonas editables van entre [corchetes].
 */

export type TemplateLayout =
  | 'report'
  | 'letter'
  | 'memo'
  | 'minutes'
  | 'invoice'
  | 'proposal'
  | 'project'
  | 'academic'
  | 'lab'
  | 'cv'
  | 'cover'
  | 'tech'
  | 'incident'
  | 'readme'
  | 'plan';

export interface TemplateMeta {
  id: string;
  layout: TemplateLayout;
  accent: string;
  category: 'corporate' | 'academic' | 'personal' | 'tech' | 'management';
  title: { es: string; en: string };
  description: { es: string; en: string };
  keywords: string;
  /** Con la plantilla se aplican márgenes distintos (px a 96 dpi: top, right, bottom, left). */
  margins?: [number, number, number, number];
}

export interface CatalogBuild {
  title: string;
  elements: IElement[];
  header?: IElement[];
  footer?: IElement[];
}

export const CATEGORY_LABEL: Record<TemplateMeta['category'], { es: string; en: string }> = {
  corporate: { es: 'Corporativo', en: 'Corporate' },
  academic: { es: 'Académico', en: 'Academic' },
  personal: { es: 'Personal', en: 'Personal' },
  tech: { es: 'Tecnología', en: 'Technology' },
  management: { es: 'Gestión', en: 'Management' },
};

// ─────────────────────────────── Paleta ───────────────────────────────
const INK = '#111827';
const BODY = '#1F2937';
const MUTED = '#6B7280';
const RULE = '#CBD5E1';
const SOFT = '#F1F5F9';
const NAVY = '#0B2545';
const PLACEHOLDER = '#64748B';

// ─────────────────────────────── DSL ───────────────────────────────
interface TxtOpts {
  font?: string;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
  before?: number;
  after?: number;
  indent?: number;
  letter?: number;
  highlight?: string;
  underline?: boolean;
}

const FLEX: Record<NonNullable<TxtOpts['align']>, RowFlex> = {
  left: RowFlex.LEFT,
  center: RowFlex.CENTER,
  right: RowFlex.RIGHT,
  justify: RowFlex.ALIGNMENT,
};

function style(o: TxtOpts, base: { font: string; size: number; color: string }): Partial<IElement> {
  const el: Partial<IElement> = {
    font: o.font ?? base.font,
    size: o.size ?? base.size,
    color: o.color ?? base.color,
  };
  if (o.bold) el.bold = true;
  if (o.italic) el.italic = true;
  if (o.underline) el.underline = true;
  if (o.align) el.rowFlex = FLEX[o.align];
  if (o.before !== undefined) el.spacingBefore = o.before;
  if (o.after !== undefined) el.spacingAfter = o.after;
  if (o.indent !== undefined) el.indentFirstLine = o.indent;
  if (o.letter !== undefined) el.letterSpacing = o.letter;
  if (o.highlight) el.highlight = o.highlight;
  return el;
}

class Doc {
  readonly els: IElement[] = [];
  constructor(
    private readonly font: string,
    private readonly size: number,
    private readonly color: string = BODY,
    private readonly headFont: string = font
  ) {}

  /** Texto en línea (sin salto de párrafo). */
  run(value: string, o: TxtOpts = {}): this {
    this.els.push({ value, ...style(o, { font: this.font, size: this.size, color: this.color }) } as IElement);
    return this;
  }
  /** Párrafo (termina con salto de línea). */
  p(value: string, o: TxtOpts = {}): this {
    return this.run(`${value}\n`, { after: 6, ...o });
  }
  /** Marcador editable: gris y entre corchetes. */
  ph(value: string, o: TxtOpts = {}): this {
    return this.p(`[${value}]`, { color: PLACEHOLDER, ...o });
  }
  blank(size = 6): this {
    return this.run('\n', { size });
  }
  /** Título real (aparece en el índice y la navegación). */
  h(level: 1 | 2 | 3, text: string, o: TxtOpts = {}): this {
    const sizes = { 1: 20, 2: 14, 3: 12 } as const;
    const lv = level === 1 ? TitleLevel.FIRST : level === 2 ? TitleLevel.SECOND : TitleLevel.THIRD;
    this.els.push({
      type: ElementType.TITLE,
      level: lv,
      value: '',
      valueList: [
        {
          value: `${text}\n`,
          font: o.font ?? this.headFont,
          size: o.size ?? sizes[level],
          bold: o.bold ?? true,
          color: o.color ?? NAVY,
          ...(o.before !== undefined ? { spacingBefore: o.before } : { spacingBefore: level === 1 ? 14 : 10 }),
          spacingAfter: o.after ?? 4,
          ...(o.align ? { rowFlex: FLEX[o.align] } : {}),
          ...(o.letter !== undefined ? { letterSpacing: o.letter } : {}),
        } as IElement,
      ],
    } as IElement);
    return this;
  }
  list(items: string[], kind: 'ul' | 'ol' = 'ul', o: TxtOpts = {}): this {
    this.els.push({
      type: ElementType.LIST,
      listType: kind === 'ul' ? ListType.UL : ListType.OL,
      listStyle: kind === 'ul' ? ListStyle.DISC : ListStyle.DECIMAL,
      value: '',
      valueList: [
        { value: items.join('\n'), ...style(o, { font: this.font, size: this.size, color: this.color }) } as IElement,
      ],
    } as IElement);
    return this;
  }
  rule(color = RULE): this {
    this.els.push({ type: ElementType.SEPARATOR, value: '', color } as IElement);
    return this;
  }
  pageBreak(): this {
    this.els.push({ type: ElementType.PAGE_BREAK, value: '\n' });
    return this;
  }
  /** Tabulación con línea de puntos al margen derecho (índice, firmas). */
  leader(left: string, right: string, o: TxtOpts = {}, dots = true): this {
    this.els.push({
      value: `${left}\t${right}\n`,
      tabStops: [{ position: 624, type: TabStopType.RIGHT, leader: dots ? TabStopLeader.DOT : TabStopLeader.NONE }],
      ...style(o, { font: this.font, size: this.size, color: this.color }),
    } as IElement);
    return this;
  }
  /** Tabla con cabecera de color y filas alternas. */
  table(
    widths: number[],
    header: string[] | null,
    rows: string[][],
    o: { headBg?: string; headColor?: string; zebra?: boolean; size?: number; firstColBold?: boolean; border?: string; height?: number } = {}
  ): this {
    const size = o.size ?? this.size - 1;
    const border = o.border ?? RULE;
    const mkCell = (text: string, bg: string, color: string, bold: boolean): any => ({
      colspan: 1,
      rowspan: 1,
      backgroundColor: bg,
      borderColor: border,
      value: [{ value: text, font: this.font, size, color, ...(bold ? { bold: true } : {}) }],
    });
    const trList: any[] = [];
    if (header) {
      trList.push({
        height: (o.height ?? 30) + 2,
        tdList: header.map((h) => mkCell(h, o.headBg ?? NAVY, o.headColor ?? '#FFFFFF', true)),
      });
    }
    rows.forEach((row, i) =>
      trList.push({
        height: o.height ?? 28,
        tdList: row.map((c, ci) =>
          mkCell(
            c,
            o.zebra === false ? '#FFFFFF' : i % 2 === 1 ? SOFT : '#FFFFFF',
            ci === 0 && o.firstColBold ? INK : this.color,
            Boolean(ci === 0 && o.firstColBold)
          )
        ),
      })
    );
    this.els.push({
      type: ElementType.TABLE,
      value: '',
      colgroup: widths.map((width) => ({ width })),
      trList,
      borderColor: border,
    } as IElement);
    this.blank(8);
    return this;
  }
  /** Ficha de datos: etiqueta sombreada + valor. */
  facts(widths: [number, number], rows: Array<[string, string]>, labelBg = SOFT): this {
    const cell = (text: string, bg: string, bold: boolean, color: string): any => ({
      colspan: 1,
      rowspan: 1,
      backgroundColor: bg,
      borderColor: RULE,
      value: [{ value: text, font: this.font, size: this.size - 1, color, ...(bold ? { bold: true } : {}) }],
    });
    this.els.push({
      type: ElementType.TABLE,
      value: '',
      colgroup: widths.map((width) => ({ width })),
      borderColor: RULE,
      trList: rows.map(([k, v]) => ({
        height: 28,
        tdList: [cell(k, labelBg, true, INK), cell(v, '#FFFFFF', false, v.startsWith('[') ? PLACEHOLDER : this.color)],
      })),
    } as IElement);
    this.blank(8);
    return this;
  }

  /** Portada corporativa: banda a ancho completo con etiqueta, título y subtítulo. */
  banner(kicker: string, title: string, sub: string, bg = NAVY, kickerColor = '#93C5FD', height = 128): this {
    this.els.push({
      type: ElementType.TABLE,
      value: '',
      colgroup: [{ width: 624 }],
      borderColor: bg,
      trList: [
        {
          height,
          tdList: [
            {
              colspan: 1,
              rowspan: 1,
              backgroundColor: bg,
              borderColor: bg,
              verticalAlign: 'middle',
              value: [
                { value: `${kicker}\n`, font: this.headFont, size: 9.5, bold: true, color: kickerColor, letterSpacing: 2.5, spacingAfter: 6 },
                { value: `${title}\n`, font: this.headFont, size: 26, bold: true, color: '#FFFFFF', spacingAfter: 4 },
                { value: sub, font: this.font, size: 11, color: '#CBD5E1' },
              ],
            } as any,
          ],
        },
      ],
    } as IElement);
    this.blank(10);
    return this;
  }
  /** Fila de indicadores: cifra grande + etiqueta. */
  kpis(items: Array<[string, string]>, color = NAVY, bg = SOFT): this {
    const w = Math.floor(624 / items.length);
    const widths = items.map((_, i) => (i === items.length - 1 ? 624 - w * (items.length - 1) : w));
    this.els.push({
      type: ElementType.TABLE,
      value: '',
      colgroup: widths.map((width) => ({ width })),
      borderColor: '#FFFFFF',
      trList: [
        {
          height: 70,
          tdList: items.map(([val, label]) => ({
            colspan: 1,
            rowspan: 1,
            backgroundColor: bg,
            borderColor: '#FFFFFF',
            verticalAlign: 'middle',
            value: [
              { value: `${val}\n`, font: this.headFont, size: 20, bold: true, color, rowFlex: RowFlex.CENTER },
              { value: label, font: this.font, size: 9, color: MUTED, rowFlex: RowFlex.CENTER },
            ],
          })) as any,
        },
      ],
    } as IElement);
    this.blank(8);
    return this;
  }
  /** Llamada (cuadro destacado de una celda). */
  callout(title: string, text: string, color = '#1D4ED8', bg = '#EFF6FF'): this {
    this.els.push({
      type: ElementType.TABLE,
      value: '',
      colgroup: [{ width: 624 }],
      borderColor: color,
      trList: [
        {
          height: 46,
          tdList: [
            {
              colspan: 1,
              rowspan: 1,
              backgroundColor: bg,
              borderColor: color,
              value: [
                { value: `${title}\n`, font: this.font, size: this.size - 1, bold: true, color },
                { value: text, font: this.font, size: this.size - 0.5, color: this.color },
              ],
            } as any,
          ],
        },
      ],
    } as IElement);
    this.blank(8);
    return this;
  }
}

function headerFooter(
  font: string,
  left: string,
  right: string,
  footerText: string,
  color = MUTED
): { header: IElement[]; footer: IElement[] } {
  return {
    header: [
      {
        value: `${[left, right].filter(Boolean).join('   ·   ')}\n`,
        font,
        size: 8.5,
        color,
      } as IElement,
    ],
    footer: [{ value: footerText, font, size: 8, color, rowFlex: RowFlex.CENTER } as IElement],
  };
}

// ─────────────────────────────── Catálogo ───────────────────────────────
export const TEMPLATE_CATALOG: TemplateMeta[] = [
  { id: 'ejecutivo', layout: 'report', accent: '#0B2545', category: 'corporate', title: { es: 'Informe Ejecutivo', en: 'Executive Report' }, description: { es: 'Resumen, hallazgos, indicadores y recomendaciones para dirección.', en: 'Summary, findings, KPIs and recommendations for leadership.' }, keywords: 'informe reporte ejecutivo dirección kpi report' },
  { id: 'propuesta', layout: 'proposal', accent: '#0F766E', category: 'corporate', title: { es: 'Propuesta Comercial', en: 'Business Proposal' }, description: { es: 'Alcance, entregables, cronograma e inversión.', en: 'Scope, deliverables, timeline and investment.' }, keywords: 'propuesta comercial cotizacion ventas proposal' },
  { id: 'carta', layout: 'letter', accent: '#1D4ED8', category: 'corporate', title: { es: 'Carta Membretada', en: 'Letterhead Letter' }, description: { es: 'Carta formal con membrete, destinatario y firma.', en: 'Formal letter with letterhead, recipient and signature.' }, keywords: 'carta membrete oficial formal letter' },
  { id: 'memo', layout: 'memo', accent: '#475569', category: 'corporate', title: { es: 'Memorándum Interno', en: 'Internal Memo' }, description: { es: 'Comunicado breve con asunto, acciones y fecha límite.', en: 'Short notice with subject, actions and deadline.' }, keywords: 'memorandum memo comunicado interno circular' },
  { id: 'factura', layout: 'invoice', accent: '#B45309', category: 'corporate', title: { es: 'Cotización / Factura', en: 'Quote / Invoice' }, description: { es: 'Conceptos, impuestos, total y datos de pago.', en: 'Line items, taxes, total and payment details.' }, keywords: 'factura cotizacion presupuesto invoice quote' },
  { id: 'acta', layout: 'minutes', accent: '#047857', category: 'management', title: { es: 'Minuta y Acta de Reunión', en: 'Meeting Minutes' }, description: { es: 'Asistentes, acuerdos, responsables y fechas.', en: 'Attendees, decisions, owners and dates.' }, keywords: 'minuta acta reunion acuerdos meeting minutes' },
  { id: 'proyecto', layout: 'project', accent: '#6D28D9', category: 'management', title: { es: 'Plan de Proyecto', en: 'Project Plan' }, description: { es: 'Objetivos, hitos, riesgos, RACI y presupuesto.', en: 'Objectives, milestones, risks, RACI and budget.' }, keywords: 'proyecto plan gestion hitos riesgos project' },
  { id: 'negocio', layout: 'plan', accent: '#9F1239', category: 'management', title: { es: 'Plan de Negocios', en: 'Business Plan' }, description: { es: 'Mercado, modelo, estrategia y proyecciones financieras.', en: 'Market, model, strategy and financial projections.' }, keywords: 'plan de negocios startup emprendimiento business plan' },
  { id: 'academico', layout: 'academic', accent: '#7C2D12', category: 'academic', title: { es: 'Tesis / Artículo APA 7', en: 'Thesis / APA 7 Paper' }, description: { es: 'Portada, resumen, capítulos y referencias en formato APA 7.', en: 'Title page, abstract, chapters and APA 7 references.' }, keywords: 'tesis articulo apa academico trabajo universidad thesis paper', margins: [96, 96, 96, 96] },
  { id: 'laboratorio', layout: 'lab', accent: '#0369A1', category: 'academic', title: { es: 'Reporte de Laboratorio', en: 'Lab Report' }, description: { es: 'Hipótesis, método, datos, análisis y conclusiones.', en: 'Hypothesis, method, data, analysis and conclusions.' }, keywords: 'laboratorio practica ciencia experimento lab' },
  { id: 'curriculum', layout: 'cv', accent: '#0F172A', category: 'personal', title: { es: 'Currículum Vitae', en: 'Résumé / CV' }, description: { es: 'Formato limpio optimizado para ATS.', en: 'Clean layout, ATS-friendly.' }, keywords: 'curriculum cv resume hoja de vida empleo', margins: [72, 80, 72, 80] },
  { id: 'presentacion', layout: 'cover', accent: '#334155', category: 'personal', title: { es: 'Carta de Presentación', en: 'Cover Letter' }, description: { es: 'Carta de motivación para postular a una vacante.', en: 'Motivation letter to apply for a role.' }, keywords: 'carta presentacion motivacion empleo cover letter' },
  { id: 'tecnico', layout: 'tech', accent: '#1E40AF', category: 'tech', title: { es: 'Documento de Diseño Técnico', en: 'Technical Design Doc' }, description: { es: 'Contexto, arquitectura, alternativas, riesgos y plan.', en: 'Context, architecture, alternatives, risks and plan.' }, keywords: 'diseño tecnico arquitectura rfc adr programadores design doc' },
  { id: 'incidente', layout: 'incident', accent: '#B91C1C', category: 'tech', title: { es: 'Informe de Incidente (Post-mortem)', en: 'Incident Post-mortem' }, description: { es: 'Línea de tiempo, causa raíz y acciones correctivas.', en: 'Timeline, root cause and corrective actions.' }, keywords: 'incidente postmortem post-mortem caida outage sre' },
  { id: 'readme', layout: 'readme', accent: '#166534', category: 'tech', title: { es: 'Documentación de Proyecto / API', en: 'Project / API Docs' }, description: { es: 'Instalación, uso, endpoints, errores y contribución.', en: 'Install, usage, endpoints, errors and contributing.' }, keywords: 'readme documentacion api desarrollo software programadores docs' },
];

/** Alias de identificadores heredados (pantalla de inicio y versiones previas). */
export const TEMPLATE_ALIASES: Record<string, string> = {
  report: 'ejecutivo',
  meeting: 'acta',
  resume: 'curriculum',
};

export function findTemplateMeta(id: string): TemplateMeta | undefined {
  const real = TEMPLATE_ALIASES[id] ?? id;
  return TEMPLATE_CATALOG.find((t) => t.id === real);
}

// ─────────────────────────────── Constructores ───────────────────────────────
type Build = (ctx: { L: (es: string, en: string) => string; today: string; author: string }) => CatalogBuild;

// Nunca se rellena con el nombre de la cuenta: siempre un marcador editable.
const who = (_author: string, L: (es: string, en: string) => string) => L('[Nombre y apellido]', '[Full name]');

const BUILDERS: Record<string, Build> = {
  // ───────── Informe ejecutivo ─────────
  ejecutivo: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY, 'Calibri');
    d.banner(L('INFORME EJECUTIVO', 'EXECUTIVE REPORT'), L('[Título del informe]', '[Report title]'), L('[Periodo o proyecto evaluado] · Documento confidencial', '[Period or project assessed] · Confidential document'), NAVY, '#93C5FD')
      .facts([150, 474], [
        [L('Preparado por', 'Prepared by'), who(author, L)],
        [L('Dirigido a', 'Prepared for'), L('[Cargo / Comité directivo]', '[Role / Steering committee]')],
        [L('Fecha', 'Date'), today],
        [L('Versión', 'Version'), '1.0'],
      ])
      .h(1, L('1. Resumen ejecutivo', '1. Executive summary'))
      .p(L('En un párrafo, responde: ¿qué se evaluó?, ¿qué se encontró?, ¿qué se recomienda? Un lector con 60 segundos debe poder decidir con esta sección.', 'In one paragraph answer: what was assessed, what was found, what is recommended. A reader with 60 seconds should be able to decide from this section alone.'), { color: PLACEHOLDER, italic: true })
      .callout(L('Decisión requerida', 'Decision required'), L('[Qué debe aprobar la dirección, con qué fecha límite y con qué impacto si no se decide.]', '[What leadership must approve, by when, and the impact of not deciding.]'))
      .h(1, L('2. Indicadores clave', '2. Key indicators'))
      .kpis([['[$ 0]', L('Ingresos', 'Revenue')], ['[0 %]', L('Margen operativo', 'Operating margin')], ['[0]', 'NPS'], ['[0 %]', L('Cumplimiento', 'Delivery')]], NAVY, '#EFF6FF')
      .table([220, 100, 100, 100, 104], [L('Indicador', 'Indicator'), L('Meta', 'Target'), L('Real', 'Actual'), L('Variación', 'Variance'), L('Estado', 'Status')], [
        [L('Ingresos', 'Revenue'), '[$ 0]', '[$ 0]', '[+0 %]', '●'],
        [L('Margen operativo', 'Operating margin'), '[0 %]', '[0 %]', '[+0 pp]', '●'],
        [L('Satisfacción de clientes (NPS)', 'Customer satisfaction (NPS)'), '[0]', '[0]', '[+0]', '●'],
        [L('Cumplimiento del plan', 'Plan delivery'), '[100 %]', '[0 %]', '[−0 pp]', '●'],
      ], { firstColBold: true })
      .h(1, L('3. Hallazgos principales', '3. Key findings'))
      .list([
        L('[Hallazgo 1: dato concreto + causa + impacto]', '[Finding 1: concrete fact + cause + impact]'),
        L('[Hallazgo 2: dato concreto + causa + impacto]', '[Finding 2: concrete fact + cause + impact]'),
        L('[Hallazgo 3: dato concreto + causa + impacto]', '[Finding 3: concrete fact + cause + impact]'),
      ], 'ol')
      .h(1, L('4. Análisis', '4. Analysis'))
      .h(2, L('4.1 Contexto y alcance', '4.1 Context and scope'))
      .ph(L('Explica el periodo, las áreas involucradas y la metodología usada para obtener los datos.', 'Explain the period, the areas involved and the method used to obtain the data.'))
      .h(2, L('4.2 Resultados', '4.2 Results'))
      .ph(L('Inserta aquí gráficos o tablas (Insertar > Gráfico) con una frase que diga qué debe notar el lector.', 'Insert charts or tables here (Insert > Chart) with one sentence on what the reader should notice.'))
      .h(1, L('5. Riesgos y mitigación', '5. Risks and mitigation'))
      .table([200, 90, 90, 244], [L('Riesgo', 'Risk'), L('Probabilidad', 'Likelihood'), L('Impacto', 'Impact'), L('Mitigación', 'Mitigation')], [
        ['[Riesgo 1]', L('[Alta]', '[High]'), L('[Alto]', '[High]'), L('[Acción y responsable]', '[Action and owner]')],
        ['[Riesgo 2]', L('[Media]', '[Medium]'), L('[Medio]', '[Medium]'), L('[Acción y responsable]', '[Action and owner]')],
      ], { firstColBold: true })
      .h(1, L('6. Recomendaciones y próximos pasos', '6. Recommendations and next steps'))
      .table([40, 280, 150, 154], ['#', L('Acción', 'Action'), L('Responsable', 'Owner'), L('Fecha límite', 'Due date')], [
        ['1', L('[Acción concreta y medible]', '[Concrete, measurable action]'), '[ ]', '[dd/mm/aaaa]'],
        ['2', L('[Acción concreta y medible]', '[Concrete, measurable action]'), '[ ]', '[dd/mm/aaaa]'],
        ['3', L('[Acción concreta y medible]', '[Concrete, measurable action]'), '[ ]', '[dd/mm/aaaa]'],
      ])
      .h(1, L('Anexos', 'Appendices'))
      .ph(L('Datos de soporte, glosario y fuentes.', 'Supporting data, glossary and sources.'));
    return { title: L('Informe Ejecutivo', 'Executive Report'), elements: d.els, ...headerFooter('Calibri', L('Informe Ejecutivo', 'Executive Report'), L('Confidencial', 'Confidential'), L('Uso interno · No distribuir sin autorización', 'Internal use · Do not distribute without authorization')) };
  },

  // ───────── Propuesta comercial ─────────
  propuesta: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.banner(L('PROPUESTA COMERCIAL', 'BUSINESS PROPOSAL'), L('[Nombre de la propuesta]', '[Proposal name]'), L('Preparada para [Cliente] · ', 'Prepared for [Client] · ') + today, '#134E4A', '#5EEAD4')
      .facts([150, 474], [
        [L('Presentada por', 'Presented by'), who(author, L) + ' · [' + L('Empresa', 'Company') + ']'],
        [L('Contacto', 'Contact'), '[correo@empresa.com] · [+00 000 000 0000]'],
        [L('Vigencia', 'Valid until'), L('[30 días naturales desde la fecha de emisión]', '[30 calendar days from issue date]')],
      ], '#F0FDFA')
      .h(1, L('1. Entendimiento de la necesidad', '1. Understanding your need'), { color: '#134E4A' })
      .ph(L('Resume el problema o la oportunidad del cliente con sus propias palabras y el impacto en su negocio.', "Summarize the client's problem or opportunity in their own words and the business impact."))
      .h(1, L('2. Solución propuesta', '2. Proposed solution'), { color: '#134E4A' })
      .ph(L('Describe el enfoque, por qué es el adecuado y qué lo diferencia de otras alternativas.', 'Describe the approach, why it fits and what sets it apart from alternatives.'))
      .h(1, L('3. Alcance y entregables', '3. Scope and deliverables'), { color: '#134E4A' })
      .table([40, 250, 200, 134], ['#', L('Entregable', 'Deliverable'), L('Criterio de aceptación', 'Acceptance criterion'), L('Fecha', 'Date')], [
        ['1', '[Entregable]', '[Criterio medible]', '[dd/mm]'],
        ['2', '[Entregable]', '[Criterio medible]', '[dd/mm]'],
        ['3', '[Entregable]', '[Criterio medible]', '[dd/mm]'],
      ], { headBg: '#0F766E' })
      .h(2, L('Fuera de alcance', 'Out of scope'), { color: '#134E4A' })
      .list([L('[Elemento no incluido]', '[Item not included]'), L('[Elemento no incluido]', '[Item not included]')])
      .h(1, L('4. Cronograma', '4. Timeline'), { color: '#134E4A' })
      .table([160, 150, 150, 164], [L('Fase', 'Phase'), L('Inicio', 'Start'), L('Fin', 'End'), L('Hito', 'Milestone')], [
        [L('Descubrimiento', 'Discovery'), '[ ]', '[ ]', '[ ]'],
        [L('Ejecución', 'Delivery'), '[ ]', '[ ]', '[ ]'],
        [L('Cierre y soporte', 'Close-out and support'), '[ ]', '[ ]', '[ ]'],
      ], { headBg: '#0F766E', firstColBold: true })
      .h(1, L('5. Inversión', '5. Investment'), { color: '#134E4A' })
      .table([300, 80, 120, 124], [L('Concepto', 'Item'), L('Cant.', 'Qty'), L('Precio unit.', 'Unit price'), L('Importe', 'Amount')], [
        ['[Servicio / producto]', '1', '$ 0.00', '$ 0.00'],
        ['[Servicio / producto]', '1', '$ 0.00', '$ 0.00'],
        [L('Subtotal', 'Subtotal'), '', '', '$ 0.00'],
        [L('Impuestos', 'Taxes'), '', '', '$ 0.00'],
        [L('TOTAL', 'TOTAL'), '', '', '$ 0.00'],
      ], { headBg: '#0F766E', zebra: false })
      .p(L('Condiciones de pago: [50 % al aceptar · 50 % contra entrega]. Precios en [moneda].', 'Payment terms: [50% on acceptance · 50% on delivery]. Prices in [currency].'), { size: 10, color: MUTED })
      .h(1, L('6. Por qué nosotros', '6. Why us'), { color: '#134E4A' })
      .list([L('[Experiencia relevante con casos similares]', '[Relevant experience with similar cases]'), L('[Equipo y certificaciones]', '[Team and certifications]'), L('[Garantía o nivel de servicio]', '[Warranty or service level]')])
      .h(1, L('7. Aceptación', '7. Acceptance'), { color: '#134E4A' })
      .p(L('Al firmar, ambas partes aceptan el alcance, la inversión y las condiciones descritas.', 'By signing, both parties accept the scope, investment and terms described.'))
      .table([312, 312], [L('Por el cliente', 'For the client'), L('Por el proveedor', 'For the provider')], [
        ['\n\n' + L('Nombre: [ ]   Fecha: [ ]', 'Name: [ ]   Date: [ ]'), '\n\n' + L('Nombre: [ ]   Fecha: [ ]', 'Name: [ ]   Date: [ ]')],
      ], { headBg: '#134E4A', zebra: false, height: 70 });
    return { title: L('Propuesta Comercial', 'Business Proposal'), elements: d.els, ...headerFooter('Calibri', L('Propuesta Comercial', 'Business Proposal'), '[Empresa]', L('Confidencial · Propiedad del emisor', 'Confidential · Property of the issuer')) };
  },

  // ───────── Carta membretada ─────────
  carta: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.run('[NOMBRE DE LA EMPRESA]\n', { size: 18, bold: true, color: NAVY, letter: 1.5, after: 0 })
      .p(L('[Lema o giro de la empresa]', '[Tagline or line of business]'), { size: 9.5, color: MUTED, after: 2 })
      .p('[Calle y número] · [Ciudad, CP] · [+00 000 000 0000] · [contacto@empresa.com] · [www.empresa.com]', { size: 9, color: MUTED, after: 4 })
      .rule('#1D4ED8')
      .blank(10)
      .p(`[${L('Ciudad', 'City')}], ${today}`, { align: 'right', after: 14 })
      .p(L('Ref.: [Número de oficio o referencia]', 'Ref.: [Letter or reference number]'), { size: 10, color: MUTED, after: 14 })
      .p('[Nombre del destinatario]', { bold: true, color: INK, after: 0 })
      .p(L('[Cargo]', '[Title]'), { after: 0 })
      .p(L('[Empresa u organización]', '[Company or organization]'), { after: 0 })
      .p(L('[Dirección]', '[Address]'), { after: 14 })
      .p(L('Asunto: [Resumen del asunto en una línea]', 'Subject: [One-line summary]'), { bold: true, color: INK, after: 12 })
      .p(L('Estimado/a [Nombre]:', 'Dear [Name]:'), { after: 8 })
      .p(L('Por medio de la presente me permito [objetivo de la carta en una frase clara]. Lo anterior con motivo de [contexto o antecedente].', 'I am writing to [state the purpose of the letter in one clear sentence]. This follows [context or background].'), { align: 'justify', after: 8 })
      .p(L('[Segundo párrafo: detalles, fechas, cifras o argumentos que respalden la solicitud o el comunicado.]', '[Second paragraph: details, dates, figures or arguments that support the request or notice.]'), { align: 'justify', color: PLACEHOLDER, after: 8 })
      .p(L('[Tercer párrafo: acción que espera del destinatario y plazo.] Quedo atento/a a su respuesta y a su disposición para cualquier aclaración.', '[Third paragraph: the action you expect and by when.] I look forward to your reply and remain available for any clarification.'), { align: 'justify', after: 14 })
      .p(L('Atentamente,', 'Sincerely,'), { after: 40 })
      .p(who(author, L), { bold: true, color: INK, after: 0 })
      .p(L('[Cargo] · [Empresa]', '[Title] · [Company]'), { after: 12 })
      .p(L('c.c.p. [Nombre, cargo]  ·  Anexos: [n documentos]', 'cc: [Name, title]  ·  Enclosures: [n documents]'), { size: 9, color: MUTED });
    return { title: L('Carta Membretada', 'Letterhead Letter'), elements: d.els, ...headerFooter('Calibri', '', '', '[Empresa] · [www.empresa.com]') };
  },

  // ───────── Memorándum ─────────
  memo: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.run(L('MEMORÁNDUM\n', 'MEMORANDUM\n'), { size: 24, bold: true, color: '#334155', letter: 3, after: 2 })
      .p('[Nombre de la empresa]', { size: 10, color: MUTED, after: 6 })
      .rule('#334155')
      .facts([110, 514], [
        [L('PARA', 'TO'), L('[Destinatario o área]', '[Recipient or team]')],
        [L('DE', 'FROM'), who(author, L)],
        [L('CC', 'CC'), '[ ]'],
        [L('FECHA', 'DATE'), today],
        [L('ASUNTO', 'SUBJECT'), L('[Asunto claro y específico]', '[Clear, specific subject]')],
      ])
      .h(2, L('Propósito', 'Purpose'), { color: '#334155' })
      .ph(L('En dos frases: qué comunicas y por qué ahora.', 'In two sentences: what you are communicating and why now.'))
      .h(2, L('Contexto', 'Background'), { color: '#334155' })
      .ph(L('Datos o antecedentes necesarios para entender la decisión.', 'Facts or background needed to understand the decision.'))
      .h(2, L('Acciones requeridas', 'Required actions'), { color: '#334155' })
      .table([300, 170, 154], [L('Acción', 'Action'), L('Responsable', 'Owner'), L('Fecha límite', 'Deadline')], [
        ['[ ]', '[ ]', '[dd/mm]'],
        ['[ ]', '[ ]', '[dd/mm]'],
      ], { headBg: '#334155' })
      .p(L('Para dudas, contactar a [nombre] en [extensión / correo].', 'For questions, contact [name] at [extension / email].'), { size: 10, color: MUTED });
    return { title: L('Memorándum', 'Memorandum'), elements: d.els, ...headerFooter('Calibri', L('Memorándum interno', 'Internal memo'), L('Confidencial', 'Confidential'), L('Distribución restringida', 'Restricted distribution')) };
  },

  // ───────── Cotización / Factura ─────────
  factura: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.run(L('COTIZACIÓN\n', 'QUOTE\n'), { size: 28, bold: true, color: '#B45309', letter: 3, after: 2 })
      .p(`${L('Folio', 'No.')} [0001]  ·  ${L('Fecha', 'Date')}: ${today}  ·  ${L('Vigencia', 'Valid')}: [15 ${L('días', 'days')}]`, { size: 10, color: MUTED, after: 8 })
      .rule('#B45309')
      .table([312, 312], [L('EMISOR', 'FROM'), L('CLIENTE', 'BILL TO')], [
        ['[Razón social]\n[RFC / NIF / Tax ID]\n[Dirección]\n[Teléfono · correo]', '[Razón social del cliente]\n[RFC / NIF / Tax ID]\n[Dirección]\n[Contacto]'],
      ], { headBg: '#B45309', zebra: false, height: 90, size: 10 })
      .table([30, 270, 60, 110, 154], ['#', L('Descripción', 'Description'), L('Cant.', 'Qty'), L('Precio unit.', 'Unit price'), L('Importe', 'Amount')], [
        ['1', '[Producto o servicio]', '1', '$ 0.00', '$ 0.00'],
        ['2', '[Producto o servicio]', '1', '$ 0.00', '$ 0.00'],
        ['3', '[Producto o servicio]', '1', '$ 0.00', '$ 0.00'],
        ['', '', '', L('Subtotal', 'Subtotal'), '$ 0.00'],
        ['', '', '', L('Descuento', 'Discount'), '$ 0.00'],
        ['', '', '', L('IVA / Impuestos [16 %]', 'VAT / Taxes [16%]'), '$ 0.00'],
        ['', '', '', L('TOTAL', 'TOTAL'), '$ 0.00'],
      ], { headBg: '#B45309', zebra: false })
      .h(3, L('Datos de pago', 'Payment details'), { color: '#92400E' })
      .facts([150, 474], [
        [L('Banco', 'Bank'), '[ ]'],
        [L('Cuenta / CLABE / IBAN', 'Account / IBAN'), '[ ]'],
        [L('Beneficiario', 'Beneficiary'), '[ ]'],
        [L('Referencia', 'Reference'), '[ ]'],
      ], '#FFFBEB')
      .h(3, L('Términos y condiciones', 'Terms and conditions'), { color: '#92400E' })
      .list([L('[Condiciones de pago: ej. 50 % anticipo, 50 % contra entrega.]', '[Payment terms: e.g. 50% upfront, 50% on delivery.]'), L('[Tiempo de entrega estimado.]', '[Estimated delivery time.]'), L('[Garantía y política de cambios.]', '[Warranty and returns policy.]')], 'ul', { size: 10 })
      .p(`${L('Gracias por su preferencia.', 'Thank you for your business.')}  ·  ${who(author, L)}`, { size: 10, color: MUTED, align: 'center', before: 10 });
    return { title: L('Cotización', 'Quote'), elements: d.els, ...headerFooter('Calibri', '[Empresa]', L('Cotización [0001]', 'Quote [0001]'), '[Empresa] · [www.empresa.com] · [contacto@empresa.com]') };
  },

  // ───────── Acta / minuta ─────────
  acta: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.banner(L('MINUTA DE REUNIÓN', 'MEETING MINUTES'), L('[Nombre de la reunión o proyecto]', '[Meeting or project name]'), `${today} · [ACTA-001]`, '#064E3B', '#6EE7B7', 108)
      .facts([140, 484], [
        [L('Fecha y hora', 'Date and time'), `${today} · [00:00 – 00:00]`],
        [L('Lugar / enlace', 'Location / link'), L('[Sala o enlace de videollamada]', '[Room or video link]')],
        [L('Convoca', 'Organizer'), who(author, L)],
        [L('Redacta', 'Note taker'), '[ ]'],
        [L('Folio', 'Minute no.'), '[ACTA-001]'],
      ], '#ECFDF5')
      .h(2, L('Asistentes', 'Attendees'), { color: '#064E3B' })
      .table([200, 190, 120, 114], [L('Nombre', 'Name'), L('Área / cargo', 'Team / role'), L('Asistencia', 'Attendance'), L('Firma', 'Sign')], [
        ['[ ]', '[ ]', L('Presente', 'Present'), ''],
        ['[ ]', '[ ]', L('Presente', 'Present'), ''],
        ['[ ]', '[ ]', L('Ausente', 'Absent'), ''],
      ], { headBg: '#047857' })
      .h(2, L('Orden del día', 'Agenda'), { color: '#064E3B' })
      .list([L('[Punto 1]', '[Item 1]'), L('[Punto 2]', '[Item 2]'), L('[Asuntos generales]', '[Any other business]')], 'ol')
      .h(2, L('Desarrollo y acuerdos', 'Discussion and decisions'), { color: '#064E3B' })
      .ph(L('Resume la discusión de cada punto en 2–3 líneas. Registra decisiones, no conversaciones.', 'Summarize the discussion of each item in 2–3 lines. Record decisions, not conversations.'))
      .h(2, L('Compromisos', 'Action items'), { color: '#064E3B' })
      .table([40, 270, 140, 174], ['#', L('Compromiso', 'Action'), L('Responsable', 'Owner'), L('Fecha de entrega', 'Due date')], [
        ['1', '[ ]', '[ ]', '[dd/mm/aaaa]'],
        ['2', '[ ]', '[ ]', '[dd/mm/aaaa]'],
        ['3', '[ ]', '[ ]', '[dd/mm/aaaa]'],
      ], { headBg: '#047857' })
      .h(2, L('Próxima reunión', 'Next meeting'), { color: '#064E3B' })
      .p(L('[Fecha, hora y lugar]. Se da por concluida la reunión a las [00:00] horas.', '[Date, time and place]. The meeting was adjourned at [00:00].'));
    return { title: L('Minuta de Reunión', 'Meeting Minutes'), elements: d.els, ...headerFooter('Calibri', L('Minuta de reunión', 'Meeting minutes'), '[ACTA-001]', L('Documento interno · Los acuerdos obligan a los asistentes', 'Internal document')) };
  },

  // ───────── Plan de proyecto ─────────
  proyecto: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.banner(L('PLAN DE PROYECTO', 'PROJECT PLAN'), L('[Nombre del proyecto]', '[Project name]'), `${today} · ${L('Versión 1.0', 'Version 1.0')}`, '#3B0764', '#C4B5FD', 108)
      .facts([150, 474], [
        [L('Patrocinador', 'Sponsor'), '[ ]'],
        [L('Líder de proyecto', 'Project manager'), who(author, L)],
        [L('Inicio – Fin', 'Start – End'), `[${today}] – [ ]`],
        [L('Presupuesto', 'Budget'), '[$ 0]'],
        [L('Estado', 'Status'), L('[Verde / Ámbar / Rojo]', '[Green / Amber / Red]')],
      ], '#F5F3FF')
      .h(1, L('1. Propósito y objetivos', '1. Purpose and objectives'), { color: '#3B0764' })
      .ph(L('¿Qué problema resuelve y cómo se medirá el éxito?', 'What problem does it solve and how will success be measured?'))
      .list([L('[Objetivo SMART 1: específico, medible, con fecha]', '[SMART objective 1: specific, measurable, dated]'), L('[Objetivo SMART 2]', '[SMART objective 2]')])
      .h(1, L('2. Alcance', '2. Scope'), { color: '#3B0764' })
      .table([312, 312], [L('Incluido', 'In scope'), L('Excluido', 'Out of scope')], [['[ ]', '[ ]'], ['[ ]', '[ ]']], { headBg: '#6D28D9' })
      .h(1, L('3. Hitos y cronograma', '3. Milestones and schedule'), { color: '#3B0764' })
      .table([40, 250, 120, 100, 114], ['#', L('Hito', 'Milestone'), L('Responsable', 'Owner'), L('Fecha', 'Date'), L('Estado', 'Status')], [
        ['M1', L('[Arranque aprobado]', '[Kickoff approved]'), '[ ]', '[ ]', L('Pendiente', 'Pending')],
        ['M2', '[ ]', '[ ]', '[ ]', L('Pendiente', 'Pending')],
        ['M3', L('[Entrega final]', '[Final delivery]'), '[ ]', '[ ]', L('Pendiente', 'Pending')],
      ], { headBg: '#6D28D9' })
      .h(1, L('4. Roles y responsabilidades (RACI)', '4. Roles and responsibilities (RACI)'), { color: '#3B0764' })
      .table([220, 101, 101, 101, 101], [L('Actividad', 'Activity'), L('Patrocinador', 'Sponsor'), L('Líder', 'Lead'), L('Equipo', 'Team'), L('Cliente', 'Client')], [
        ['[ ]', 'A', 'R', 'R', 'C'],
        ['[ ]', 'I', 'A', 'R', 'I'],
      ], { headBg: '#6D28D9', firstColBold: true })
      .p(L('R = Responsable · A = Aprueba · C = Consultado · I = Informado', 'R = Responsible · A = Accountable · C = Consulted · I = Informed'), { size: 9, color: MUTED })
      .h(1, L('5. Riesgos', '5. Risks'), { color: '#3B0764' })
      .table([180, 80, 80, 284], [L('Riesgo', 'Risk'), L('Prob.', 'Prob.'), L('Impacto', 'Impact'), L('Plan de respuesta', 'Response plan')], [
        ['[ ]', '[1-5]', '[1-5]', '[ ]'],
        ['[ ]', '[1-5]', '[1-5]', '[ ]'],
      ], { headBg: '#6D28D9' })
      .h(1, L('6. Presupuesto', '6. Budget'), { color: '#3B0764' })
      .table([300, 162, 162], [L('Partida', 'Line item'), L('Estimado', 'Estimated'), L('Real', 'Actual')], [
        [L('Personal', 'Staff'), '$ 0', '$ 0'],
        [L('Tecnología', 'Technology'), '$ 0', '$ 0'],
        [L('Contingencia (10 %)', 'Contingency (10%)'), '$ 0', '$ 0'],
        [L('TOTAL', 'TOTAL'), '$ 0', '$ 0'],
      ], { headBg: '#6D28D9', zebra: false });
    return { title: L('Plan de Proyecto', 'Project Plan'), elements: d.els, ...headerFooter('Calibri', L('Plan de proyecto', 'Project plan'), '[Proyecto]', L('Documento vivo · Versión 1.0', 'Living document · Version 1.0')) };
  },

  // ───────── Plan de negocios ─────────
  negocio: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.banner(L('PLAN DE NEGOCIOS', 'BUSINESS PLAN'), '[' + L('Nombre del negocio', 'Business name') + ']', L('[Propuesta de valor en una frase]', '[Value proposition in one sentence]'), '#4C0519', '#FDA4AF', 120)
      .kpis([['[$ 0]', L('Inversión buscada', 'Funding sought')], ['[0 %]', L('Margen objetivo', 'Target margin')], ['[0]', L('Meses al equilibrio', 'Months to break-even')], ['[0]', L('Clientes año 1', 'Year-1 customers')]], '#9F1239', '#FFF1F2')
      .p(`${today} · ${L('Versión 1.0 · Confidencial', 'Version 1.0 · Confidential')}`, { size: 10, color: MUTED })
      .h(1, L('1. Resumen ejecutivo', '1. Executive summary'), { color: '#4C0519' })
      .ph(L('Problema, solución, mercado, ventaja competitiva, equipo y monto que se busca. Máximo una página.', 'Problem, solution, market, competitive edge, team and amount sought. One page maximum.'))
      .h(1, L('2. Problema y solución', '2. Problem and solution'), { color: '#4C0519' })
      .table([312, 312], [L('El problema', 'The problem'), L('Nuestra solución', 'Our solution')], [['[ ]', '[ ]']], { headBg: '#9F1239', zebra: false, height: 80 })
      .h(1, L('3. Análisis de mercado', '3. Market analysis'), { color: '#4C0519' })
      .table([200, 140, 284], [L('Segmento', 'Segment'), L('Tamaño', 'Size'), L('Necesidad principal', 'Key need')], [
        ['TAM', '[$ 0]', '[ ]'], ['SAM', '[$ 0]', '[ ]'], ['SOM', '[$ 0]', '[ ]'],
      ], { headBg: '#9F1239', firstColBold: true })
      .h(2, L('Competencia', 'Competition'), { color: '#4C0519' })
      .table([150, 158, 158, 158], [L('Criterio', 'Criterion'), '[Competidor A]', '[Competidor B]', L('Nosotros', 'Us')], [
        [L('Precio', 'Price'), '[ ]', '[ ]', '[ ]'], [L('Calidad', 'Quality'), '[ ]', '[ ]', '[ ]'], [L('Diferenciador', 'Differentiator'), '[ ]', '[ ]', '[ ]'],
      ], { headBg: '#9F1239', firstColBold: true })
      .h(1, L('4. Modelo de negocio', '4. Business model'), { color: '#4C0519' })
      .list([L('Segmentos de clientes: [ ]', 'Customer segments: [ ]'), L('Canales: [ ]', 'Channels: [ ]'), L('Fuentes de ingreso: [ ]', 'Revenue streams: [ ]'), L('Estructura de costos: [ ]', 'Cost structure: [ ]'), L('Alianzas clave: [ ]', 'Key partners: [ ]')])
      .h(1, L('5. Estrategia comercial y de marketing', '5. Go-to-market strategy'), { color: '#4C0519' })
      .ph(L('Adquisición, precios, promoción y retención de clientes.', 'Acquisition, pricing, promotion and retention.'))
      .h(1, L('6. Operación y equipo', '6. Operations and team'), { color: '#4C0519' })
      .table([180, 190, 254], [L('Nombre', 'Name'), L('Rol', 'Role'), L('Experiencia', 'Experience')], [['[ ]', '[ ]', '[ ]'], ['[ ]', '[ ]', '[ ]']], { headBg: '#9F1239' })
      .h(1, L('7. Proyección financiera (3 años)', '7. Financial projection (3 years)'), { color: '#4C0519' })
      .table([200, 141, 141, 142], [L('Concepto', 'Item'), L('Año 1', 'Year 1'), L('Año 2', 'Year 2'), L('Año 3', 'Year 3')], [
        [L('Ingresos', 'Revenue'), '$ 0', '$ 0', '$ 0'],
        [L('Costos', 'Costs'), '$ 0', '$ 0', '$ 0'],
        [L('Utilidad bruta', 'Gross profit'), '$ 0', '$ 0', '$ 0'],
        [L('Utilidad neta', 'Net profit'), '$ 0', '$ 0', '$ 0'],
      ], { headBg: '#9F1239', firstColBold: true })
      .h(1, L('8. Financiamiento solicitado', '8. Funding request'), { color: '#4C0519' })
      .ph(L('Monto, uso de los fondos (porcentajes) y retorno esperado.', 'Amount, use of funds (percentages) and expected return.'));
    return { title: L('Plan de Negocios', 'Business Plan'), elements: d.els, ...headerFooter('Calibri', L('Plan de negocios', 'Business plan'), '[Negocio]', L('Confidencial · Para uso exclusivo del destinatario', 'Confidential · For the exclusive use of the recipient')) };
  },

  // ───────── Tesis / APA 7 ─────────
  academico: ({ L, today, author }) => {
    const F = 'Times New Roman';
    const d = new Doc(F, 12, '#000000');
    const dbl = { after: 0, indent: 36 } as TxtOpts;
    d.run('\n\n\n', { size: 12 })
      .p(L('[Título del trabajo: en negritas, centrado, en mayúsculas y minúsculas]', '[Title of the paper: bold, centered, title case]'), { bold: true, align: 'center', size: 14, after: 24 })
      .p(who(author, L), { align: 'center', after: 0 })
      .p(L('[Facultad o Departamento, Universidad]', '[Department, University]'), { align: 'center', after: 0 })
      .p(L('[Código y nombre del curso o programa]', '[Course number and name]'), { align: 'center', after: 0 })
      .p(L('[Nombre del profesor o director de tesis]', '[Instructor or thesis advisor]'), { align: 'center', after: 0 })
      .p(today, { align: 'center', after: 0 })
      .pageBreak()
      .h(1, L('Resumen', 'Abstract'), { font: F, size: 12, color: '#000000', align: 'center', before: 0 })
      .p(L('[Un solo párrafo de 150–250 palabras, sin sangría: problema, objetivo, método, resultados principales y conclusión.]', '[A single 150–250 word paragraph, no indent: problem, aim, method, main results and conclusion.]'), { color: PLACEHOLDER, after: 10 })
      .run(L('Palabras clave: ', 'Keywords: '), { italic: true })
      .p('[palabra 1], [palabra 2], [palabra 3], [palabra 4]', { color: PLACEHOLDER, after: 0 })
      .pageBreak()
      .h(1, L('[Título del trabajo]', '[Title of the paper]'), { font: F, size: 12, color: '#000000', align: 'center', before: 0 })
      .h(2, L('Introducción', 'Introduction'), { font: F, size: 12, color: '#000000', align: 'left' })
      .p(L('[Presenta el tema, el problema de investigación y su relevancia. Cita fuentes con el formato (Apellido, año).]', '[Introduce the topic, the research problem and its relevance. Cite sources as (Surname, year).]'), { ...dbl, color: PLACEHOLDER })
      .p(L('[Cierra con el objetivo general, las preguntas o hipótesis y la estructura del documento.]', '[Close with the aim, research questions or hypotheses and the structure of the paper.]'), { ...dbl, color: PLACEHOLDER })
      .h(2, L('Marco teórico', 'Literature review'), { font: F, size: 12, color: '#000000' })
      .p(L('[Revisión de la literatura y definición de conceptos clave.]', '[Review of the literature and definition of key concepts.]'), { ...dbl, color: PLACEHOLDER })
      .h(2, L('Método', 'Method'), { font: F, size: 12, color: '#000000' })
      .h(3, L('Participantes o muestra', 'Participants or sample'), { font: F, size: 12, color: '#000000', bold: true })
      .p('[ ]', { ...dbl, color: PLACEHOLDER })
      .h(3, L('Instrumentos y procedimiento', 'Instruments and procedure'), { font: F, size: 12, color: '#000000', bold: true })
      .p('[ ]', { ...dbl, color: PLACEHOLDER })
      .h(2, L('Resultados', 'Results'), { font: F, size: 12, color: '#000000' })
      .p(L('Tabla 1', 'Table 1'), { bold: true, after: 0 })
      .p(L('[Título de la tabla en cursiva]', '[Table title in italics]'), { italic: true, after: 4 })
      .table([208, 208, 208], [L('Variable', 'Variable'), 'M', 'DE'], [['[ ]', '[0.00]', '[0.00]'], ['[ ]', '[0.00]', '[0.00]']], { headBg: '#FFFFFF', headColor: '#000000', zebra: false, border: '#000000', size: 11 })
      .p(L('Nota. [Fuente o aclaración de la tabla].', 'Note. [Source or clarification of the table].'), { size: 10, italic: true })
      .h(2, L('Discusión', 'Discussion'), { font: F, size: 12, color: '#000000' })
      .p(L('[Interpreta los resultados frente a la literatura; señala limitaciones y líneas futuras.]', '[Interpret the results against the literature; note limitations and future work.]'), { ...dbl, color: PLACEHOLDER })
      .h(2, L('Conclusiones', 'Conclusions'), { font: F, size: 12, color: '#000000' })
      .p('[ ]', { ...dbl, color: PLACEHOLDER })
      .pageBreak()
      .h(1, L('Referencias', 'References'), { font: F, size: 12, color: '#000000', align: 'center', before: 0 })
      .p(L('Apellido, N. N. (Año). Título del libro en cursiva (2.ª ed.). Editorial.', 'Surname, F. M. (Year). Title of the book in italics (2nd ed.). Publisher.'), { indent: -36, after: 6 })
      .p(L('Apellido, N. N., y Apellido, N. N. (Año). Título del artículo. Nombre de la Revista, volumen(número), páginas. https://doi.org/xxxxx', 'Surname, F. M., & Surname, F. M. (Year). Title of the article. Journal Name, volume(issue), pages. https://doi.org/xxxxx'), { indent: -36, after: 6 });
    return { title: L('Trabajo Académico APA 7', 'APA 7 Paper'), elements: d.els, ...headerFooter(F, L('[TÍTULO ABREVIADO DEL TRABAJO]', '[SHORT TITLE]'), '', '', '#000000') };
  },

  // ───────── Laboratorio ─────────
  laboratorio: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.banner(L('REPORTE DE LABORATORIO', 'LAB REPORT'), L('[Título del experimento]', '[Experiment title]'), `${L('[Asignatura]', '[Course]')} · ${today}`, '#0C4A6E', '#7DD3FC', 108)
      .facts([150, 474], [
        [L('Autor(es)', 'Author(s)'), who(author, L)],
        [L('Curso / Grupo', 'Course / Section'), '[ ]'],
        [L('Profesor', 'Instructor'), '[ ]'],
        [L('Fecha de realización', 'Date performed'), today],
      ], '#F0F9FF')
      .h(1, L('1. Objetivo', '1. Objective'), { color: '#0C4A6E' }).ph(L('¿Qué se quiere demostrar o medir?', 'What is to be demonstrated or measured?'))
      .h(1, L('2. Hipótesis', '2. Hypothesis'), { color: '#0C4A6E' }).ph(L('Si [variable independiente], entonces [efecto esperado], porque [fundamento].', 'If [independent variable], then [expected effect], because [rationale].'))
      .h(1, L('3. Marco teórico', '3. Background'), { color: '#0C4A6E' }).ph(L('Conceptos y fórmulas necesarios.', 'Required concepts and formulas.'))
      .h(1, L('4. Materiales y método', '4. Materials and method'), { color: '#0C4A6E' })
      .table([300, 324], [L('Materiales y reactivos', 'Materials and reagents'), L('Equipo', 'Equipment')], [['[ ]', '[ ]'], ['[ ]', '[ ]']], { headBg: '#0369A1' })
      .list([L('[Paso 1 del procedimiento]', '[Procedure step 1]'), L('[Paso 2]', '[Step 2]'), L('[Paso 3]', '[Step 3]')], 'ol')
      .h(1, L('5. Resultados', '5. Results'), { color: '#0C4A6E' })
      .table([120, 126, 126, 126, 126], [L('Ensayo', 'Trial'), 'X [unid.]', 'Y [unid.]', L('Prom.', 'Mean'), L('Incert.', 'Uncert.')], [
        ['1', '[ ]', '[ ]', '[ ]', '[±]'], ['2', '[ ]', '[ ]', '[ ]', '[±]'], ['3', '[ ]', '[ ]', '[ ]', '[±]'],
      ], { headBg: '#0369A1' })
      .p(L('Figura 1. [Gráfica: variable vs variable, con unidades y barras de error].', 'Figure 1. [Plot: variable vs variable, with units and error bars].'), { size: 10, italic: true, color: MUTED })
      .h(1, L('6. Análisis y discusión', '6. Analysis and discussion'), { color: '#0C4A6E' }).ph(L('Interpreta los datos, compara con lo teórico y calcula el error porcentual.', 'Interpret the data, compare with theory and compute percent error.'))
      .h(1, L('7. Conclusiones', '7. Conclusions'), { color: '#0C4A6E' }).ph(L('¿Se cumplió la hipótesis? ¿Qué mejorarías?', 'Was the hypothesis supported? What would you improve?'))
      .h(1, L('8. Referencias', '8. References'), { color: '#0C4A6E' }).ph(L('Formato APA.', 'APA format.'));
    return { title: L('Reporte de Laboratorio', 'Lab Report'), elements: d.els, ...headerFooter('Calibri', L('Reporte de laboratorio', 'Lab report'), '[Curso]', '') };
  },

  // ───────── Currículum ─────────
  curriculum: ({ L, author }) => {
    const d = new Doc('Calibri', 10.5, BODY);
    const sec = (t: string) => d.run(`${t}\n`, { size: 11, bold: true, color: '#1D4ED8', letter: 1.5, before: 12, after: 4 });
    d.run(`${L('[NOMBRE APELLIDO]', '[FULL NAME]')}\n`.toUpperCase(), { size: 26, bold: true, color: '#0F172A', after: 0, letter: 1 })
      .p(L('[Puesto objetivo o especialidad]', '[Target role or specialty]'), { size: 13, color: '#1D4ED8', after: 2 })
      .p(L('[Ciudad, País] · [+00 000 000 0000] · [correo@ejemplo.com] · [linkedin.com/in/usuario] · [github.com/usuario]', '[City, Country] · [+00 000 000 0000] · [email@example.com] · [linkedin.com/in/user] · [github.com/user]'), { size: 9.5, color: MUTED, after: 4 });
    sec(L('PERFIL PROFESIONAL', 'PROFESSIONAL SUMMARY'));
    d.p(L('[2–3 líneas: años de experiencia, especialidad, mayor logro cuantificable y qué buscas aportar.]', '[2–3 lines: years of experience, specialty, biggest quantified achievement and what you aim to contribute.]'), { color: PLACEHOLDER });
    sec(L('EXPERIENCIA PROFESIONAL', 'WORK EXPERIENCE'));
    for (let i = 0; i < 2; i++) {
      d.p(L('[Puesto] — [Empresa], [Ciudad]   |   [Mes AAAA – Presente]', '[Job title] — [Company], [City]   |   [Mon YYYY – Present]'), { bold: true, color: INK, after: 2 })
        .list([
          L('[Logro con verbo de acción + métrica: «Reduje el tiempo de entrega 35 % mediante…»]', '[Achievement with action verb + metric: "Cut delivery time 35% by…"]'),
          L('[Responsabilidad clave o proyecto liderado, con resultado medible]', '[Key responsibility or project led, with measurable result]'),
          L('[Herramientas o tecnologías utilizadas]', '[Tools or technologies used]'),
        ], 'ul', { color: PLACEHOLDER });
    }
    sec(L('EDUCACIÓN', 'EDUCATION'));
    d.p(L('[Título o grado] — [Institución]   |   [AAAA – AAAA]', '[Degree] — [Institution]   |   [YYYY – YYYY]'), { bold: true, color: INK, after: 2 })
      .p(L('[Mención, promedio, tesis o reconocimientos relevantes]', '[Honors, GPA, thesis or relevant awards]'), { color: PLACEHOLDER });
    sec(L('HABILIDADES', 'SKILLS'));
    d.table([150, 506], null, [
      [L('Técnicas', 'Technical'), '[Herramienta 1, Herramienta 2, Herramienta 3]'],
      [L('Gestión', 'Management'), '[Metodologías, liderazgo, presupuestos]'],
      [L('Idiomas', 'Languages'), L('[Español: nativo · Inglés: C1]', '[Spanish: native · English: C1]')],
    ], { zebra: false, firstColBold: true, border: '#FFFFFF', height: 22 });
    sec(L('CERTIFICACIONES Y PROYECTOS', 'CERTIFICATIONS AND PROJECTS'));
    d.list([L('[Certificación — Entidad, año]', '[Certification — Issuer, year]'), L('[Proyecto destacado — enlace o resultado]', '[Featured project — link or outcome]')], 'ul', { color: PLACEHOLDER });
    return { title: L('Currículum Vitae', 'Résumé'), elements: d.els };
  },

  // ───────── Carta de presentación ─────────
  presentacion: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.run(`${who(author, L)}\n`, { size: 18, bold: true, color: '#0F172A', after: 0 })
      .p(L('[Ciudad] · [+00 000 000 0000] · [correo@ejemplo.com] · [linkedin.com/in/usuario]', '[City] · [+00 000 000 0000] · [email@example.com] · [linkedin.com/in/user]'), { size: 9.5, color: MUTED, after: 4 })
      .rule('#334155')
      .blank(10)
      .p(today, { after: 14 })
      .p(L('[Nombre del reclutador o responsable de contratación]', '[Hiring manager name]'), { bold: true, color: INK, after: 0 })
      .p(L('[Cargo] · [Empresa]', '[Title] · [Company]'), { after: 14 })
      .p(L('Asunto: Postulación a [Nombre de la vacante]', 'Re: Application for [Job title]'), { bold: true, color: INK, after: 12 })
      .p(L('Estimado/a [Nombre]:', 'Dear [Name]:'), { after: 8 })
      .p(L('[Apertura: la vacante a la que aplicas, dónde la encontraste y una frase que demuestre por qué esta empresa en particular.]', '[Opening: the role you apply for, where you found it and one sentence on why this company in particular.]'), { align: 'justify', color: PLACEHOLDER, after: 8 })
      .p(L('[Cuerpo 1: tu logro más relevante para el puesto, con una cifra. Conecta tu experiencia con las necesidades de la oferta.]', '[Body 1: your most relevant achievement for the role, with a number. Tie your experience to the needs in the posting.]'), { align: 'justify', color: PLACEHOLDER, after: 8 })
      .p(L('[Cuerpo 2: habilidades diferenciales, ajuste cultural y valor que aportarías en los primeros 90 días.]', '[Body 2: differentiating skills, culture fit and the value you would deliver in the first 90 days.]'), { align: 'justify', color: PLACEHOLDER, after: 8 })
      .p(L('[Cierre: agradece, expresa interés en una entrevista y menciona que adjuntas tu currículum.]', '[Closing: thank them, express interest in an interview and mention your attached résumé.]'), { align: 'justify', color: PLACEHOLDER, after: 14 })
      .p(L('Cordialmente,', 'Kind regards,'), { after: 36 })
      .p(who(author, L), { bold: true, color: INK, after: 0 });
    return { title: L('Carta de Presentación', 'Cover Letter'), elements: d.els };
  },

  // ───────── Diseño técnico ─────────
  tecnico: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    const M = 'Consolas';
    d.banner('DESIGN DOC', L('[Título de la propuesta técnica]', '[Technical proposal title]'), `${L('Estado', 'Status')}: [${L('Borrador', 'Draft')}] · ${today}`, '#172554', '#93C5FD', 108)
      .facts([140, 484], [
        [L('Autor(es)', 'Author(s)'), who(author, L)],
        [L('Revisores', 'Reviewers'), '[@usuario1, @usuario2]'],
        [L('Estado', 'Status'), L('[Borrador | En revisión | Aprobado | Obsoleto]', '[Draft | In review | Approved | Superseded]')],
        [L('Última actualización', 'Last updated'), today],
        [L('Ticket / Épica', 'Ticket / Epic'), '[PROJ-000]'],
      ], '#EFF6FF')
      .h(1, L('1. Contexto y problema', '1. Context and problem'), { color: '#172554' })
      .ph(L('Qué duele hoy, a quién y con qué evidencia (métricas, incidentes, tickets).', 'What hurts today, for whom and with what evidence (metrics, incidents, tickets).'))
      .h(1, L('2. Objetivos y no-objetivos', '2. Goals and non-goals'), { color: '#172554' })
      .table([312, 312], [L('Objetivos', 'Goals'), L('No-objetivos', 'Non-goals')], [['[ ]', '[ ]'], ['[ ]', '[ ]']], { headBg: '#1E40AF' })
      .h(1, L('3. Diseño propuesto', '3. Proposed design'), { color: '#172554' })
      .h(2, L('3.1 Arquitectura', '3.1 Architecture'), { color: '#172554' })
      .ph(L('Inserta un diagrama (componentes y flujo de datos) y descríbelo en 5–10 líneas.', 'Insert a diagram (components and data flow) and describe it in 5–10 lines.'))
      .h(2, L('3.2 Modelo de datos', '3.2 Data model'), { color: '#172554' })
      .p('CREATE TABLE example (\n  id UUID PRIMARY KEY,\n  created_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);', { font: M, size: 9.5, color: '#0F172A', highlight: '#F1F5F9', after: 0 }).blank(6)
      .h(2, L('3.3 API / Interfaces', '3.3 API / Interfaces'), { color: '#172554' })
      .p('POST /v1/resource\n{ "name": "string" }  →  201 { "id": "uuid" }', { font: M, size: 9.5, color: '#0F172A', highlight: '#F1F5F9', after: 0 }).blank(6)
      .h(1, L('4. Alternativas consideradas', '4. Alternatives considered'), { color: '#172554' })
      .table([150, 237, 237], [L('Opción', 'Option'), L('Ventajas', 'Pros'), L('Desventajas', 'Cons')], [
        [L('A. [Propuesta]', 'A. [Proposal]'), '[ ]', '[ ]'], ['B. [Alternativa]', '[ ]', '[ ]'], [L('C. No hacer nada', 'C. Do nothing'), '[ ]', '[ ]'],
      ], { headBg: '#1E40AF', firstColBold: true })
      .h(1, L('5. Seguridad, privacidad y observabilidad', '5. Security, privacy and observability'), { color: '#172554' })
      .list([L('Autenticación y autorización: [ ]', 'AuthN / AuthZ: [ ]'), L('Datos sensibles y cifrado: [ ]', 'Sensitive data and encryption: [ ]'), L('Métricas, logs y alertas: [ ]', 'Metrics, logs and alerts: [ ]')])
      .h(1, L('6. Plan de despliegue y pruebas', '6. Rollout and testing plan'), { color: '#172554' })
      .table([40, 300, 140, 144], ['#', L('Fase', 'Phase'), L('Criterio de salida', 'Exit criterion'), L('Fecha', 'Date')], [
        ['1', L('[Pruebas unitarias e integración]', '[Unit and integration tests]'), '[ ]', '[ ]'],
        ['2', L('[Despliegue gradual (canary 5 %)]', '[Gradual rollout (5% canary)]'), '[ ]', '[ ]'],
        ['3', L('[100 % y retiro de flag]', '[100% and flag removal]'), '[ ]', '[ ]'],
      ], { headBg: '#1E40AF' })
      .h(1, L('7. Riesgos y preguntas abiertas', '7. Risks and open questions'), { color: '#172554' })
      .list(['[ ]', '[ ]']);
    return { title: L('Documento de Diseño Técnico', 'Technical Design Doc'), elements: d.els, ...headerFooter('Calibri', 'Design Doc', '[PROJ-000]', L('Documento interno de ingeniería', 'Internal engineering document')) };
  },

  // ───────── Post-mortem ─────────
  incidente: ({ L, today, author }) => {
    const d = new Doc('Calibri', 11, BODY);
    d.banner('POST-MORTEM', L('[Resumen del incidente en una línea]', '[One-line incident summary]'), `ID [INC-0000] · ${today}`, '#7F1D1D', '#FCA5A5', 108)
      .facts([150, 474], [
        ['ID', '[INC-0000]'],
        [L('Severidad', 'Severity'), '[SEV-1 | SEV-2 | SEV-3]'],
        [L('Inicio – Resolución', 'Start – Resolved'), '[AAAA-MM-DD hh:mm] – [AAAA-MM-DD hh:mm] (UTC)'],
        [L('Duración', 'Duration'), '[ ]'],
        [L('Responsable de la revisión', 'Review owner'), who(author, L)],
        [L('Fecha del informe', 'Report date'), today],
      ], '#FEF2F2')
      .callout(L('Revisión sin culpables', 'Blameless review'), L('Este documento analiza sistemas y procesos, no personas. El objetivo es aprender y prevenir.', 'This document examines systems and processes, not people. The goal is to learn and prevent.'), '#B91C1C', '#FEF2F2')
      .h(1, L('1. Resumen', '1. Summary'), { color: '#7F1D1D' })
      .ph(L('Qué ocurrió, quién fue afectado y cuál fue el impacto en cifras (usuarios, ingresos, SLA).', 'What happened, who was affected and the impact in numbers (users, revenue, SLA).'))
      .h(1, L('2. Impacto', '2. Impact'), { color: '#7F1D1D' })
      .table([200, 424], [L('Métrica', 'Metric'), L('Valor', 'Value')], [
        [L('Usuarios afectados', 'Users affected'), '[ ]'], [L('Solicitudes fallidas', 'Failed requests'), '[ ]'], [L('Pérdida estimada', 'Estimated loss'), '[ ]'],
      ], { headBg: '#B91C1C', firstColBold: true })
      .h(1, L('3. Línea de tiempo (UTC)', '3. Timeline (UTC)'), { color: '#7F1D1D' })
      .table([110, 514], [L('Hora', 'Time'), L('Evento', 'Event')], [
        ['[hh:mm]', L('[Alerta disparada]', '[Alert fired]')], ['[hh:mm]', L('[Respuesta inicial / escalamiento]', '[Initial response / escalation]')],
        ['[hh:mm]', L('[Causa identificada]', '[Cause identified]')], ['[hh:mm]', L('[Mitigación aplicada]', '[Mitigation applied]')], ['[hh:mm]', L('[Servicio restaurado]', '[Service restored]')],
      ], { headBg: '#B91C1C' })
      .h(1, L('4. Causa raíz', '4. Root cause'), { color: '#7F1D1D' })
      .p(L('Análisis de los 5 porqués:', '5 Whys analysis:'), { bold: true, color: INK, after: 3 })
      .list([L('¿Por qué falló? [ ]', 'Why did it fail? [ ]'), L('¿Por qué ocurrió eso? [ ]', 'Why did that happen? [ ]'), L('¿Por qué no se detectó antes? [ ]', 'Why was it not detected earlier? [ ]')], 'ol')
      .h(1, L('5. Qué salió bien / mal / con suerte', '5. What went well / badly / luckily'), { color: '#7F1D1D' })
      .table([208, 208, 208], [L('Bien', 'Went well'), L('Mal', 'Went badly'), L('Suerte', 'Got lucky')], [['[ ]', '[ ]', '[ ]']], { headBg: '#B91C1C', zebra: false, height: 60 })
      .h(1, L('6. Acciones correctivas y preventivas', '6. Corrective and preventive actions'), { color: '#7F1D1D' })
      .table([40, 260, 100, 110, 114], ['#', L('Acción', 'Action'), L('Tipo', 'Type'), L('Responsable', 'Owner'), L('Fecha', 'Due')], [
        ['1', '[ ]', L('Prevenir', 'Prevent'), '[ ]', '[ ]'], ['2', '[ ]', L('Detectar', 'Detect'), '[ ]', '[ ]'], ['3', '[ ]', L('Mitigar', 'Mitigate'), '[ ]', '[ ]'],
      ], { headBg: '#B91C1C' });
    return { title: L('Informe de Incidente', 'Incident Post-mortem'), elements: d.els, ...headerFooter('Calibri', 'Post-mortem', '[INC-0000]', L('Confidencial · Ingeniería y operaciones', 'Confidential · Engineering and operations')) };
  },

  // ───────── Documentación de proyecto / API ─────────
  readme: ({ L, author, today }) => {
    const d = new Doc('Calibri', 11, BODY);
    const M = 'Consolas';
    const code = (s: string) => d.p(s, { font: M, size: 9.5, color: '#0F172A', highlight: '#F1F5F9', after: 0 }).blank(6);
    d.run('[nombre-del-proyecto]\n', { size: 30, bold: true, color: '#14532D', after: 2 })
      .p(L('[Descripción en una línea: qué hace y para quién.]', '[One-line description: what it does and for whom.]'), { size: 13, color: MUTED, after: 6 })
      .p(`v[0.1.0]  ·  ${L('Licencia', 'License')} [MIT]  ·  ${who(author, L)}  ·  ${today}`, { size: 9.5, color: MUTED, after: 4 })
      .rule('#166534')
      .h(1, L('Inicio rápido', 'Quick start'), { color: '#14532D' });
    code('git clone https://github.com/[org]/[repo].git\ncd [repo]\n[gestor] install\n[gestor] run dev');
    d.h(1, L('Requisitos', 'Requirements'), { color: '#14532D' })
      .list(['[Runtime ≥ 0.0]', L('[Base de datos / servicios]', '[Database / services]'), L('[Variables de entorno: ver .env.example]', '[Environment variables: see .env.example]')])
      .h(1, L('Configuración', 'Configuration'), { color: '#14532D' })
      .table([200, 130, 294], [L('Variable', 'Variable'), L('Por defecto', 'Default'), L('Descripción', 'Description')], [
        ['PORT', '3000', L('[Puerto del servidor]', '[Server port]')], ['DATABASE_URL', '—', L('[Cadena de conexión]', '[Connection string]')], ['LOG_LEVEL', 'info', '[debug | info | warn | error]',],
      ], { headBg: '#166534', firstColBold: true })
      .h(1, L('Referencia de la API', 'API reference'), { color: '#14532D' })
      .h(2, 'GET /v1/items/{id}', { color: '#14532D', font: M, size: 12 })
      .p(L('Devuelve un elemento por su identificador. Requiere el encabezado Authorization: Bearer [token].', 'Returns an item by its identifier. Requires the Authorization: Bearer [token] header.'));
    code('curl -H "Authorization: Bearer $TOKEN" \\\n  https://api.[dominio].com/v1/items/123');
    d.table([100, 524], [L('Código', 'Code'), L('Significado', 'Meaning')], [
      ['200', L('Éxito', 'Success')], ['401', L('Token ausente o inválido', 'Missing or invalid token')], ['404', L('Elemento no encontrado', 'Item not found')], ['429', L('Límite de solicitudes excedido', 'Rate limit exceeded')],
    ], { headBg: '#166534', firstColBold: true })
      .h(1, L('Estructura del proyecto', 'Project structure'), { color: '#14532D' });
    code('src/\n├─ api/        # ' + L('controladores', 'controllers') + '\n├─ domain/     # ' + L('reglas de negocio', 'business rules') + '\n└─ infra/      # ' + L('base de datos y servicios externos', 'database and external services'));
    d.h(1, L('Pruebas', 'Testing'), { color: '#14532D' });
    code('[gestor] test');
    d.h(1, L('Contribuir', 'Contributing'), { color: '#14532D' })
      .list([L('Crea una rama: feature/[descripcion]', 'Create a branch: feature/[description]'), L('Sigue Conventional Commits (feat:, fix:, docs:)', 'Follow Conventional Commits (feat:, fix:, docs:)'), L('Abre un Pull Request con pruebas y descripción', 'Open a Pull Request with tests and a description')], 'ol')
      .h(1, L('Licencia', 'License'), { color: '#14532D' })
      .p(L('Distribuido bajo la licencia [MIT]. Consulta el archivo LICENSE.', 'Distributed under the [MIT] license. See the LICENSE file.'));
    return { title: L('Documentación del Proyecto', 'Project Documentation'), elements: d.els, ...headerFooter('Calibri', '[nombre-del-proyecto]', 'v[0.1.0]', '') };
  },
};

export function buildCatalogTemplate(id: string, lang: UiLanguage, authorName: string): CatalogBuild | null {
  const real = TEMPLATE_ALIASES[id] ?? id;
  const build = BUILDERS[real];
  if (!build) return null;
  const isEn = lang === 'en';
  const L = (es: string, en: string) => (isEn ? en : es);
  const today = new Date().toLocaleDateString(isEn ? 'en-US' : 'es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
  const out = build({ L, today, author: authorName });
  return { ...out, title: `${out.title} - Looma Docs` };
}
