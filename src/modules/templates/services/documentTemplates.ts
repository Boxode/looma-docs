import { ElementType, IElement, RowFlex, TitleLevel } from '@hufe921/canvas-editor';
import { AI_ENABLED } from '@/shared/config/edition';
import { UiLanguage } from '@/shared/i18n/translations';

import { buildCatalogTemplate } from './catalog';

export type DocumentTemplateId = string;

export interface BuiltTemplate {
  title: string;
  elements: IElement[];
  header?: IElement[];
  footer?: IElement[];
  startInteractiveTour?: boolean;
}

const sep = (): IElement => ({
  type: ElementType.SEPARATOR,
  value: '',
});

const heading = (
  text: string,
  level: TitleLevel,
  size: number,
  color = '#0F172A'
): IElement => ({
  type: ElementType.TITLE,
  level,
  value: '',
  valueList: [
    {
      value: `${text}\n`,
      size,
      bold: true,
      color,
    },
  ],
});

const makeTable = (headers: string[], rows: string[][], headerBg = '#0F172A'): IElement => {
  const colWidth = Math.floor(580 / headers.length);
  return {
    type: ElementType.TABLE,
    value: '',
    colgroup: headers.map(() => ({ width: colWidth })),
    trList: [
      {
        height: 34,
        tdList: headers.map((h) => ({
          colspan: 1,
          rowspan: 1,
          backgroundColor: headerBg,
          value: [
            {
              value: h,
              size: 10,
              bold: true,
              color: '#FFFFFF',
            },
          ],
        })),
      },
      ...rows.map((row, rIdx) => ({
        height: 30,
        tdList: row.map((cell) => ({
          colspan: 1,
          rowspan: 1,
          backgroundColor: rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF',
          value: [
            {
              value: cell,
              size: 10,
              color: '#1E293B',
            },
          ],
        })),
      })),
    ],
  };
};

function buildDocumentTemplateFull(
  id: DocumentTemplateId,
  lang: UiLanguage,
  _accountName: string
): BuiltTemplate {
  const isEn = lang === 'en';
  // Las plantillas nunca incluyen el nombre de la cuenta: se deja un marcador editable.
  const authorName = isEn ? '[Full name]' : '[Nombre y apellido]';
  const today = new Date().toLocaleDateString(isEn ? 'en-US' : 'es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (id === 'blank') {
    return {
      title: isEn ? 'Document1 - Looma Docs' : 'Documento1 - Looma Docs',
      elements: [{ value: '' }],
    };
  }

  if (id === 'tour') {
    return {
      title: isEn ? 'Welcome to Looma Docs - Tour' : 'Bienvenido a Looma Docs - Tour',
      startInteractiveTour: true,
      elements: [
        {
          value: isEn ? 'LOOMA DOCS · INTERACTIVE GUIDE\n' : 'LOOMA DOCS · GUÍA INTERACTIVA\n',
          size: 10,
          bold: true,
          color: '#2F6BFF',
        },
        heading(isEn ? 'Welcome to Looma Docs' : 'Bienvenido a Looma Docs', TitleLevel.FIRST, 26, '#0F172A'),
        {
          value: isEn
            ? "This document is your sandbox. Follow the guided tour on screen (replay it from File → New → Welcome) and practise each tool right here. Everything you type can be undone with Ctrl+Z.\\n"
            : "Este documento es tu zona de pruebas. Sigue el tour guiado en pantalla (puedes repetirlo desde Archivo → Nuevo → Bienvenido) y practica cada herramienta aquí mismo. Todo lo que escribas se puede deshacer con Ctrl+Z.\\n",
          size: 11.5,
          color: '#475569',
        },
        sep(),
        heading(isEn ? '1. Spellcheck with several suggestions' : '1. Ortografía con varias sugerencias', TitleLevel.SECOND, 15, '#1E3A8A'),
        {
          value: isEn
            ? "Hover the red-underlined words, or right-click them: you will see several options ranked by likelihood. Pick one with a click. Notice how it understands sound-alike mistakes, accents and glued words:\\n"
            : "Pasa el mouse sobre las palabras subrayadas en rojo, o haz clic derecho sobre ellas: verás varias opciones ordenadas por probabilidad. Elige una con un clic. Fíjate cómo entiende errores de sonido, tildes y palabras pegadas:\\n",
          size: 11,
          color: '#334155',
        },
        {
          value: isEn
            ? "   → \"You will recieve a definately clean docuemnt, and the team will seperate the tasks.\"\\n   → \"We made a desicion to begin the project at the new ofice.\"\\n\\n"
            : "   → \"El equipo alcansó metas socialez muy importantes, aveces mas de lo esperado.\"\\n   → \"Tomamos la desicion de empesar el proyecto en la oficina nueva.\"\\n\\n",
          size: 11.5,
          italic: true,
          color: '#0F172A',
        },
        heading(isEn ? '2. Grey ghost-text suggestions' : '2. Sugerencias en gris mientras escribes', TitleLevel.SECOND, 15, '#1E3A8A'),
        {
          value: isEn
            ? "Write a sentence at the end of a paragraph and pause: if you have an AI model configured, the continuation appears in grey. Tab accepts it, Ctrl+→ accepts one word, Esc dismisses it and Alt+Space asks for one at once. Write below:\\n\\n"
            : "Escribe una frase al final de un párrafo y haz una pausa: si tienes un modelo de IA configurado, aparece la continuación en gris. Tab la acepta, Ctrl+→ acepta una palabra, Esc la descarta y Alt+Espacio la pide al instante. Escribe aquí debajo:\\n\\n",
          size: 11,
          color: '#334155',
        },
        heading(isEn ? '3. Ask the AI assistant' : '3. Pídele algo al asistente de IA', TitleLevel.SECOND, 15, '#1E3A8A'),
        {
          value: isEn
            ? "Open the panel with Ctrl+Shift+I, set up your model under \"AI models\" (Gemini, Claude, ChatGPT, Grok or local) and try requests like:\\n   • \"Write a title and two paragraphs about the value of reading.\"\\n   • \"Turn the selected text into a bulleted list.\"\\n   • \"Insert a 3-column table with task, owner and date.\"\\nWith MCP servers connected it can also use external tools (always asking for your permission).\\n\\n"
            : "Abre el panel con Ctrl+Shift+I, configura tu modelo en «Modelos IA» (Gemini, Claude, ChatGPT, Grok o local) y prueba peticiones como:\\n   • «Escribe un título y dos párrafos sobre la importancia de la lectura.»\\n   • «Convierte el texto seleccionado en una lista con viñetas.»\\n   • «Inserta una tabla de 3 columnas con tareas, responsable y fecha.»\\nCon servidores MCP conectados también puede usar herramientas externas (siempre pidiendo tu permiso).\\n\\n",
          size: 11,
          color: '#334155',
        },
        heading(isEn ? '4. Keyboard shortcuts that work' : '4. Atajos de teclado que funcionan', TitleLevel.SECOND, 15, '#1E3A8A'),
        makeTable(
          isEn ? ['Shortcut', 'Action', 'Where it helps'] : ['Atajo', 'Acción', 'Para qué sirve'],
          isEn
            ? [
                ['Ctrl + K', 'Command palette', 'Search text or run any action'],
                ['Ctrl + B / I / U', 'Bold / italic / underline', 'Format the selection'],
                ['Ctrl + E / L / R / J', 'Align', 'Center, left, right, justify'],
                ['Ctrl + Alt + 1-3', 'Headings', 'Build the outline and table of contents'],
                ['Ctrl + Enter', 'Page break', 'Start a new page'],
                ['Ctrl + F / H', 'Find / replace', 'Search with options'],
                ['F7', 'Spelling & grammar', 'Opens the review panel'],
                ['Ctrl + Shift + I', 'AI · MCP panel', 'Assistant, models and servers'],
                ['Alt + Space', 'Ask for a suggestion', 'Grey ghost text on demand'],
                ['Ctrl + N / O / S / P', 'New / open / save / PDF', 'File operations'],
                ['F1', 'Help center', 'Help, Support, Shortcuts, Learning'],
              ]
            : [
                ['Ctrl + K', 'Paleta de comandos', 'Busca texto o ejecuta cualquier acción'],
                ['Ctrl + B / I / U', 'Negrita / cursiva / subrayado', 'Da formato a la selección'],
                ['Ctrl + E / L / R / J', 'Alinear', 'Centrar, izquierda, derecha, justificar'],
                ['Ctrl + Alt + 1-3', 'Títulos', 'Construyen el esquema y el índice'],
                ['Ctrl + Enter', 'Salto de página', 'Empieza una página nueva'],
                ['Ctrl + F / H', 'Buscar / reemplazar', 'Búsqueda con opciones'],
                ['F7', 'Ortografía y gramática', 'Abre el panel de revisión'],
                ['Ctrl + Shift + I', 'Panel IA · MCP', 'Asistente, modelos y servidores'],
                ['Alt + Espacio', 'Pedir sugerencia', 'Texto fantasma en gris al instante'],
                ['Ctrl + N / O / S / P', 'Nuevo / abrir / guardar / PDF', 'Operaciones de archivo'],
                ['F1', 'Centro de ayuda', 'Ayuda, Soporte, Atajos y Aprendizaje'],
              ],
          '#11162B'
        ),
        heading(isEn ? '5. Your checklist' : '5. Tu lista de cosas por probar', TitleLevel.SECOND, 15, '#1E3A8A'),
        {
          value: isEn
            ? "☐ Fix a word from the right-click menu\\n☐ Apply a heading with Ctrl+Alt+1 and see the outline in the status bar\\n☐ Change the font and browse your installed typefaces\\n☐ Insert a table from the Insert tab\\n☐ Ask the AI assistant for a paragraph\\n☐ Switch theme (Obsidiana, Estelar, Pizarra, Constelación)\\n☐ Open Help → Learning and finish a tutorial\\n☐ Save with Ctrl+S and export to PDF with Ctrl+P\\n"
            : "☐ Corregir una palabra desde el menú de clic derecho\\n☐ Aplicar un título con Ctrl+Alt+1 y ver el esquema en la barra de estado\\n☐ Cambiar la fuente y revisar tus tipografías instaladas\\n☐ Insertar una tabla desde la pestaña Insertar\\n☐ Pedirle un párrafo al asistente de IA\\n☐ Cambiar de tema (Obsidiana, Estelar, Pizarra, Constelación)\\n☐ Abrir Ayuda → Aprendizaje y completar un tutorial\\n☐ Guardar con Ctrl+S y exportar a PDF con Ctrl+P\\n",
          size: 11,
          color: '#334155',
        },
        {
          value: isEn
            ? "\\nTip: switch between ES / EN and the 4 themes from the header, and replay this tour whenever you like.\\n"
            : "\\nConsejo: puedes cambiar entre ES / EN y entre los 4 temas desde la cabecera, y abrir el tour de nuevo cuando quieras.\\n",
          size: 10.5,
          color: '#64748B',
        },
      ],
    };
  }

  if (id === 'toc') {
    return {
      title: isEn ? 'Table of Contents Starter' : 'Guía de Índice Automático',
      elements: [
        {
          value: isEn
            ? 'STRUCTURED DOCUMENT · AUTO-INDEX READY\n'
            : 'DOCUMENTO ESTRUCTURADO · LISTO PARA ÍNDICE AUTOMÁTICO\n',
          size: 9.5,
          bold: true,
          color: '#0EA5E9',
        },
        heading(
          isEn ? 'Technical Architecture Specification' : 'Especificación de Arquitectura Técnica',
          TitleLevel.FIRST,
          24,
          '#0F172A'
        ),
        {
          value: isEn
            ? `Author: ${authorName}  ·  Date: ${today}  ·  Version: 1.0\n`
            : `Autor: ${authorName}  ·  Fecha: ${today}  ·  Versión: 1.0\n`,
          size: 10.5,
          color: '#64748B',
        },
        sep(),
        {
          value: isEn
            ? 'HOW TO GENERATE YOUR TABLE OF CONTENTS:\n1. Click the page counter in the bottom-left bar to open Live Outline and see all headings indexed automatically.\n2. Place your cursor below this line and click References → Table of Contents to insert the automatic index.\n\n'
            : 'CÓMO GENERAR TU ÍNDICE AUTOMÁTICO:\n1. Haz clic en "PÁG 01/01" en la barra inferior izquierda para abrir Estructura Viva y ver todos los títulos indexados.\n2. Coloca el cursor debajo de esta línea y ve a Referencias → Tabla de contenido para insertar el índice en la hoja.\n\n',
          size: 10.5,
          italic: true,
          color: '#1E40AF',
        },
        heading(isEn ? '1. Executive Overview' : '1. Visión General del Proyecto', TitleLevel.FIRST, 17, '#0F172A'),
        {
          value: isEn
            ? 'Summarize the purpose, target audience, and strategic objectives of this document. Replace this placeholder with your project context.\n\n'
            : 'Resume el propósito, el público objetivo y los objetivos estratégicos del documento. Sustituye este bloque por el contexto real de tu proyecto.\n\n',
          size: 11.5,
          color: '#1E293B',
        },
        heading(isEn ? '1.1 Scope & Boundaries' : '1.1 Alcance y Límites', TitleLevel.SECOND, 13.5, '#1E3A8A'),
        {
          value: isEn
            ? '• Included deliverables: Core architecture, performance benchmarks, and deployment checklist.\n• Out of scope: Third-party legacy migrations scheduled for Phase 2.\n\n'
            : '• Entregables incluidos: Arquitectura central, métricas de rendimiento y lista de despliegue.\n• Fuera de alcance: Migraciones heredadas programadas para una fase posterior.\n\n',
          size: 11,
          color: '#334155',
        },
        heading(isEn ? '2. System Design & Components' : '2. Diseño del Sistema y Componentes', TitleLevel.FIRST, 17, '#0F172A'),
        {
          value: isEn
            ? 'Detail each subsystem, responsibility, and interface contract below.\n\n'
            : 'Detalla cada subsistema, su responsabilidad y las interfaces de comunicación en la tabla inferior.\n\n',
          size: 11.5,
          color: '#1E293B',
        },
        makeTable(
          isEn ? ['Module', 'Technology', 'Primary Responsibility', 'Owner'] : ['Módulo', 'Tecnología', 'Responsabilidad Principal', 'Responsable'],
          isEn
            ? [
                ['Core Engine', 'Rust / Tauri v2', 'Native file I/O, analytics, system fonts & spellcheck', authorName],
                ['Editorial Canvas', 'React 19 + Canvas', 'High-DPI page rendering, formatting & pagination', authorName],
                ['Export Pipeline', 'DOCX / PDF', 'Standards-compliant document import and export', authorName],
              ]
            : [
                ['Motor Nativo', 'Rust / Tauri v2', 'E/S de archivos, analítica, fuentes y ortografía', authorName],
                ['Lienzo Editorial', 'React 19 + Canvas', 'Renderizado de páginas, formato y paginación', authorName],
                ['Exportación', 'DOCX / PDF', 'Importación y exportación compatible con estándares', authorName],
              ],
          '#0F172A'
        ),
        { value: '\n', size: 10 },
        heading(isEn ? '2.1 Performance Targets' : '2.1 Objetivos de Rendimiento', TitleLevel.SECOND, 13.5, '#1E3A8A'),
        {
          value: isEn
            ? '• Cold start under 500 ms on desktop.\n• Zero UI thread blocking during file save, spellcheck, and word count.\n\n'
            : '• Arranque en frío menor a 500 ms en escritorio.\n• Cero bloqueos del hilo de interfaz durante guardado, ortografía y conteo.\n\n',
          size: 11,
          color: '#334155',
        },
        heading(isEn ? '3. Verification & Release Criteria' : '3. Verificación y Criterios de Lanzamiento', TitleLevel.FIRST, 17, '#0F172A'),
        {
          value: isEn
            ? 'Document final QA checks, sign-off owners, and release version tags before publishing.\n'
            : 'Documenta las pruebas finales de calidad, responsables de aprobación y etiquetado de versión antes de publicar.\n',
          size: 11.5,
          color: '#1E293B',
        },
      ],
    };
  }

  const catalog = buildCatalogTemplate(id, lang, authorName);
  if (catalog) return catalog;

  return {
    title: isEn ? 'Document1 - Looma Docs' : 'Documento1 - Looma Docs',
    elements: [{ value: '' }],
  };
}

/** Elimina del tour de bienvenida todo lo relativo a IA/MCP/sugerencias en gris (edición portable). */
function stripAiFromTour(tpl: BuiltTemplate): BuiltTemplate {
  const isAiHeading = (e: IElement) => /Grey ghost-text|Sugerencias en gris|Ask the AI assistant|asistente de IA/.test(JSON.stringify(e));
  const out: IElement[] = [];
  for (let i = 0; i < tpl.elements.length; i++) {
    const e = tpl.elements[i];
    if (isAiHeading(e) && (e.type === ElementType.TITLE)) {
      i += 1; // el párrafo explicativo que sigue al título
      continue;
    }
    if (e.type === ElementType.TABLE && e.trList) {
      const trList = e.trList.filter((tr) => !/MCP|Alt \+ (Space|Espacio)/.test(JSON.stringify(tr)));
      out.push({ ...e, trList });
      continue;
    }
    out.push(e);
  }
  let text = JSON.stringify({ ...tpl, elements: out });
  text = text
    .replace(/☐ (Ask the AI assistant for a paragraph|Ask the assistant for a paragraph|Pedirle un párrafo al asistente de IA)(\\\\n)/g, '')
    .replace('4. Keyboard shortcuts', '2. Keyboard shortcuts')
    .replace('4. Atajos de teclado', '2. Atajos de teclado')
    .replace('5. Your checklist', '3. Your checklist')
    .replace('5. Tu lista', '3. Tu lista');
  return JSON.parse(text) as BuiltTemplate;
}

export function buildDocumentTemplate(id: DocumentTemplateId, lang: UiLanguage, accountName: string): BuiltTemplate {
  const tpl = buildDocumentTemplateFull(id, lang, accountName);
  return id === 'tour' && !AI_ENABLED ? stripAiFromTour(tpl) : tpl;
}
