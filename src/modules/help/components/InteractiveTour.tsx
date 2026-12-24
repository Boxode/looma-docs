import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useAiMcpStore } from '@/modules/ai-assistant/store/useAiMcpStore';
import { AI_ENABLED } from '@/shared/config/edition';
import { LoomaStar } from '@/shared/brand/LoomaMarks';
import { ArrowLeft, ArrowRight, X } from '@/shared/icons';

interface InteractiveTourProps {
  onFinish: () => void;
}

interface TourStep {
  target: string | null;
  /** Qué debe estar visible al entrar al paso (se deshace solo al pasar a otro). */
  prepare?: { tab?: string; ai?: 'assistant' | 'providers' | 'mcp' };
  tagEs: string;
  tagEn: string;
  titleEs: string;
  titleEn: string;
  bodyEs: string;
  bodyEn: string;
  /** Pista práctica: algo que el usuario puede probar en ese momento. */
  tryEs?: string;
  tryEn?: string;
}

const ALL_TOUR_STEPS: TourStep[] = [
  {
    target: null,
    tagEs: 'BIENVENIDA',
    tagEn: 'WELCOME',
    titleEs: 'Bienvenido a Looma Docs',
    titleEn: 'Welcome to Looma Docs',
    bodyEs:
      'Un procesador de texto de escritorio con corrector bilingüe, asistente de IA que escribe en tu documento, servidores MCP y, si las activas, sugerencias en gris mientras escribes. En unos minutos verás dónde está todo. Puedes salir con Esc y volver a verlo cuando quieras desde Archivo → Nuevo → Bienvenido.',
    bodyEn:
      'A desktop word processor with a bilingual spellchecker, an AI assistant that writes into your document, MCP servers and grey ghost-text suggestions as you type. In a few minutes you will see where everything lives. Press Esc to leave and replay it any time from File → New → Welcome.',
    tryEs: 'Usa las flechas ← → o Enter para avanzar.',
    tryEn: 'Use the ← → arrow keys or Enter to move on.',
  },
  {
    target: '[data-tour="header"]',
    tagEs: 'CABECERA',
    tagEn: 'HEADER',
    titleEs: 'Guardar, deshacer, autoguardado, idioma y temas',
    titleEn: 'Save, undo, autosave, language & themes',
    bodyEs:
      'Aquí están Guardar, Deshacer/Rehacer y el interruptor AUTO (autoguardado con borrador de recuperación si la app se cierra). A la derecha: el botón IA · MCP, el idioma ES/EN y el cambio entre los 4 temas (Obsidiana, Estelar, Pizarra y Constelación).',
    bodyEn:
      'Save, Undo/Redo and the AUTO switch (autosave with a recovery draft if the app closes). On the right: the AI · MCP button, the ES/EN language and the 4 themes (Obsidiana, Estelar, Pizarra and Constelación).',
  },
  {
    target: '[data-tour="search"]',
    tagEs: 'BUSCAR Y COMANDOS',
    tagEn: 'SEARCH & COMMANDS',
    titleEs: 'Paleta de comandos (Ctrl+K)',
    titleEn: 'Command palette (Ctrl+K)',
    bodyEs:
      'Escribe para buscar texto en el documento o una acción de Looma (insertar tabla, cambiar tema, abrir ayuda…). Para buscar y reemplazar con opciones usa Ctrl+F o Ctrl+H.',
    bodyEn:
      'Type to search the document or run any Looma action (insert table, change theme, open help…). For find & replace with options use Ctrl+F or Ctrl+H.',
    tryEs: 'Pulsa Ctrl+K y escribe «tabla».',
    tryEn: 'Press Ctrl+K and type "table".',
  },
  {
    target: '[data-tour="file-button"]',
    prepare: { tab: 'inicio' },
    tagEs: 'ARCHIVO',
    tagEn: 'FILE',
    titleEs: 'Nuevo, plantillas, abrir, guardar y exportar',
    titleEn: 'New, templates, open, save & export',
    bodyEs:
      'Archivo abre el centro de documentos: plantillas profesionales (informes, cartas, currículums…), abrir y guardar en .docx, .looma o .txt, exportar a PDF, imprimir con vista previa y recuperar borradores. Atajos: Ctrl+N nuevo, Ctrl+O abrir, Ctrl+S guardar, Ctrl+Shift+S guardar como, Ctrl+P PDF.',
    bodyEn:
      'File opens the document hub: professional templates (reports, letters, résumés…), open/save as .docx, .looma or .txt, export to PDF, print with preview and recover drafts. Shortcuts: Ctrl+N new, Ctrl+O open, Ctrl+S save, Ctrl+Shift+S save as, Ctrl+P PDF.',
  },
  {
    target: '[data-tour="ribbon"]',
    prepare: { tab: 'inicio' },
    tagEs: 'CINTA DE HERRAMIENTAS',
    tagEn: 'RIBBON',
    titleEs: 'Inicio, Insertar, Diseño, Referencias, Revisar, Vista y Ayuda',
    titleEn: 'Home, Insert, Design, References, Review, View & Help',
    bodyEs:
      'Cada pestaña agrupa sus herramientas: tablas, imágenes, formas, encabezados y pies, márgenes, índice y notas, ortografía, zoom y más. Si la ventana es pequeña las secciones se pliegan solas sin perder funciones. Clic derecho sobre la hoja abre un menú con formato rápido, tablas y portapapeles.',
    bodyEn:
      'Each tab groups its tools: tables, images, shapes, headers & footers, margins, table of contents and notes, spelling, zoom and more. On small windows sections collapse without losing features. Right-click the page for quick formatting, tables and clipboard.',
  },
  {
    target: '[data-tour="deck"]',
    prepare: { tab: 'inicio' },
    tagEs: 'FUENTES Y FORMATO',
    tagEn: 'FONTS & FORMATTING',
    titleEs: 'Tus fuentes, estilos y aviso de tipografías faltantes',
    titleEn: 'Your fonts, styles & missing-font notice',
    bodyEs:
      'El selector incluye tipografías curadas y todas las instaladas en tu PC. Si abres un .docx que usa fuentes que no tienes, Looma lo avisa con su nombre real y te deja elegir un reemplazo. Aquí también están estilos, listas, alineación, color y resaltado.',
    bodyEn:
      'The picker lists curated typefaces plus everything installed on your PC. If a .docx uses fonts you do not have, Looma tells you their real names and lets you pick a substitute. Styles, lists, alignment, colour and highlight live here too.',
  },
  {
    target: '[data-tour="canvas"]',
    tagEs: 'ESCRIBIR CON ATAJOS',
    tagEn: 'TYPING & SHORTCUTS',
    titleEs: 'La hoja responde como esperas',
    titleEn: 'The page behaves as you expect',
    bodyEs:
      'Ctrl+B/I/U negrita, cursiva y subrayado · Ctrl+E/L/R/J alineación · Ctrl+[ y Ctrl+] tamaño · Ctrl+Alt+1…3 títulos · Ctrl+Shift+L viñetas · Ctrl+Enter salto de página · Ctrl+Espacio quita formato · Ctrl+Z/Y deshacer y rehacer. La lista completa está en Ayuda → Atajos.',
    bodyEn:
      'Ctrl+B/I/U bold, italic, underline · Ctrl+E/L/R/J alignment · Ctrl+[ and Ctrl+] size · Ctrl+Alt+1…3 headings · Ctrl+Shift+L bullets · Ctrl+Enter page break · Ctrl+Space clears formatting · Ctrl+Z/Y undo/redo. The full list is in Help → Shortcuts.',
    tryEs: 'Selecciona una frase y prueba Ctrl+B.',
    tryEn: 'Select a sentence and try Ctrl+B.',
  },
  {
    target: '[data-tour="canvas"]',
    tagEs: 'ORTOGRAFÍA CON CONTEXTO',
    tagEn: 'CONTEXTUAL SPELLCHECK',
    titleEs: 'Rayita roja con varias sugerencias',
    titleEn: 'Red underline with several suggestions',
    bodyEs:
      'Español e inglés a la vez. Pasa el mouse sobre una palabra subrayada o haz clic derecho: verás varias opciones ordenadas por probabilidad (por ejemplo «alcansó» → alcanzó, alcanzo…), entiende errores de sonido (s/z/c, b/v, h), tildes y palabras pegadas («aveces» → a veces). Puedes agregar palabras a tu diccionario u omitirlas.',
    bodyEn:
      'Spanish and English at once. Hover an underlined word or right-click it: you get several options ranked by likelihood, and it understands sound-alike mistakes (s/z/c, b/v, silent h), accents and glued words ("aveces" → "a veces"). Add words to your dictionary or ignore them.',
    tryEs: 'Pasa el mouse sobre «socialez» en el texto de abajo.',
    tryEn: 'Hover a misspelled word in the text below.',
  },
  {
    target: '[data-tour="spellcheck-status"]',
    tagEs: 'REVISIÓN COMPLETA',
    tagEn: 'FULL REVIEW',
    titleEs: 'Panel de ortografía y gramática (F7)',
    titleEn: 'Spelling & grammar panel (F7)',
    bodyEs:
      'El contador de la barra inferior abre el panel lateral: recorre cada observación, elige entre varias opciones, cambia una o todas, omite o agrega al diccionario. También sugiere puntuación y tildes.',
    bodyEn:
      'The counter in the status bar opens the side panel: step through every finding, pick among several options, change one or all, ignore or add to the dictionary. It also suggests punctuation and accents.',
    tryEs: 'Pulsa F7.',
    tryEn: 'Press F7.',
  },
  {
    target: '[data-tour="canvas"]',
    tagEs: 'SUGERENCIAS EN GRIS',
    tagEn: 'GREY GHOST TEXT',
    titleEs: 'Texto fantasma estilo Copilot',
    titleEn: 'Copilot-style ghost text',
    bodyEs:
      'Al terminar un párrafo y hacer una pausa, la IA propone la continuación en gris tras el cursor. Tab la acepta, Ctrl+→ acepta una palabra, Esc la descarta y Alt+Espacio la pide al instante. Se activa en el panel IA y necesita un modelo configurado.',
    bodyEn:
      'When you pause at the end of a paragraph, the AI proposes the continuation in grey after the caret. Tab accepts it, Ctrl+→ accepts one word, Esc dismisses it and Alt+Space asks for one right away. Turn it on in the AI panel; it needs a configured model.',
    tryEs: 'Escribe una frase y detente un segundo.',
    tryEn: 'Type a sentence and pause for a second.',
  },
  {
    target: '[data-tour="ai-panel"]',
    prepare: { ai: 'assistant' },
    tagEs: 'ASISTENTE DE IA',
    tagEn: 'AI ASSISTANT',
    titleEs: 'Un asistente que trabaja dentro del documento',
    titleEn: 'An assistant that works inside your document',
    bodyEs:
      'Pídele redactar, corregir, resumir, dar formato o insertar tablas: lee tu documento y escribe en él paso a paso, y lo ves en la conversación. Tiene memoria por documento (contexto y tono), botones rápidos (sugerir, mejorar coherencia, continuar, resumir) y un botón Detener. Todo se deshace con Ctrl+Z.',
    bodyEn:
      'Ask it to draft, fix, summarise, format or insert tables: it reads your document and writes into it step by step, visible in the chat. It keeps per-document memory (context and tone), quick actions (suggest, improve coherence, continue, summarise) and a Stop button. Everything can be undone with Ctrl+Z.',
    tryEs: 'Pulsa Ctrl+Shift+I para abrir o cerrar este panel.',
    tryEn: 'Press Ctrl+Shift+I to open or close this panel.',
  },
  {
    target: '[data-tour="ai-panel"]',
    prepare: { ai: 'providers' },
    tagEs: 'MODELOS DE IA',
    tagEn: 'AI MODELS',
    titleEs: 'Gemini, Claude, ChatGPT, Grok o un modelo local',
    titleEn: 'Gemini, Claude, ChatGPT, Grok or a local model',
    bodyEs:
      'Elige proveedor y modelo, pega tu propia API Key (se guarda solo en tu equipo) y pulsa «Probar conexión»: te dice si falla la clave, el modelo o el límite. «Ver modelos disponibles» lista los que tu cuenta permite. También funciona con Ollama/LM Studio u otro servidor compatible.',
    bodyEn:
      'Pick provider and model, paste your own API key (stored only on your computer) and press "Test connection": it tells you whether the key, model or quota fails. "List models" shows what your account allows. Ollama/LM Studio or any compatible server works too.',
  },
  {
    target: '[data-tour="ai-panel"]',
    prepare: { ai: 'mcp' },
    tagEs: 'SERVIDORES MCP',
    tagEn: 'MCP SERVERS',
    titleEs: 'Herramientas externas para tu IA',
    titleEn: 'External tools for your AI',
    bodyEs:
      'Conecta servidores MCP (por comando local o por URL), mira sus herramientas y ejecútalas con un formulario de parámetros. La IA puede usarlas durante una tarea, pero Looma te pide permiso antes de cada llamada (Permitir, Permitir siempre en la sesión o Rechazar).',
    bodyEn:
      'Connect MCP servers (local command or URL), browse their tools and run them from a parameter form. The AI can use them during a task, but Looma asks for permission before each call (Allow, Always allow this session, or Reject).',
  },
  {
    target: null,
    tagEs: 'ARCHIVOS .DOCX',
    tagEn: '.DOCX FILES',
    titleEs: 'Abre Word con fidelidad',
    titleEn: 'Open Word files faithfully',
    bodyEs:
      'Los .docx se muestran con una vista nativa que respeta fuentes, encabezados, pies, tablas e imágenes. Para modificar el contenido pulsa «Editar contenido». Los atajos de formato también funcionan en la vista nativa; las sugerencias en gris solo en el editor normal.',
    bodyEn:
      '.docx files open in a native view that keeps fonts, headers, footers, tables and images. Press "Edit content" to modify them. Formatting shortcuts also work in the native view; ghost-text suggestions only in the normal editor.',
  },
  {
    target: '[data-tour="status"]',
    tagEs: 'BARRA DE ESTADO',
    tagEn: 'STATUS BAR',
    titleEs: 'Estructura, estadísticas, idioma, concentración y zoom',
    titleEn: 'Outline, stats, language, focus & zoom',
    bodyEs:
      'Haz clic en las páginas para ver la Estructura Viva (títulos y miniaturas), en las palabras para estadísticas completas, en el idioma para cambiar el de revisión, y activa Concentración o ajusta el Zoom (Ctrl+0 vuelve al 100 %).',
    bodyEn:
      'Click pages for the Live Outline (headings and thumbnails), words for full statistics, the language to change the proofing language, and toggle Focus or adjust Zoom (Ctrl+0 returns to 100%).',
  },
  {
    target: '[data-tour="ribbon"]',
    prepare: { tab: 'ayuda' },
    tagEs: 'AYUDA',
    tagEn: 'HELP',
    titleEs: 'Ayuda, Soporte, Atajos y Aprendizaje',
    titleEn: 'Help, Support, Shortcuts & Learning',
    bodyEs:
      'Cuatro secciones distintas: Ayuda (artículos con buscador), Soporte (estado del equipo, problemas frecuentes e informe de diagnóstico sin tus claves), Atajos (todos, por categoría) y Aprendizaje (tutoriales paso a paso y diferencias con Word). F1 abre la Ayuda en cualquier momento.',
    bodyEn:
      'Four distinct sections: Help (searchable articles), Support (system status, common problems and a diagnostics report without your keys), Shortcuts (all of them, by category) and Learning (step-by-step tutorials and differences from Word). F1 opens Help at any time.',
    tryEs: 'Pulsa F1.',
    tryEn: 'Press F1.',
  },
  {
    target: null,
    tagEs: 'LISTO',
    tagEn: 'READY',
    titleEs: '¡Ya puedes escribir!',
    titleEn: 'You are ready to write!',
    bodyEs:
      'Este documento tiene ejemplos para probar ahora mismo: palabras mal escritas, una tabla de atajos y una lista de cosas por intentar. Cuando quieras revisar algo, Ayuda → Aprendizaje tiene tutoriales cortos.',
    bodyEn:
      'This document has examples you can try right now: misspelled words, a shortcuts table and a checklist of things to try. Whenever you need a refresher, Help → Learning has short tutorials.',
  },
];

/** En la edición portable se omiten los pasos de IA/MCP/sugerencias en gris. */
const TOUR_STEPS: TourStep[] = AI_ENABLED
  ? ALL_TOUR_STEPS
  : ALL_TOUR_STEPS.filter((s) => s.target !== '[data-tour="ai-panel"]' && s.tagEs !== 'SUGERENCIAS EN GRIS' && s.target !== '[data-tour="ai-button"]');

export const InteractiveTour: React.FC<InteractiveTourProps> = ({ onFinish }) => {
  const { uiLanguage, appTheme } = useDocumentStore();
  const isEn = uiLanguage === 'en';
  const [stepIdx, setStepIdx] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<DOMRect | null>(null);

  const step = TOUR_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  // Prepara la interfaz del paso (pestaña de la cinta, panel de IA) y la deja como estaba al terminar.
  const aiWasOpen = useRef(useAiMcpStore.getState().isPanelOpen);
  useEffect(() => {
    const doc = useDocumentStore.getState();
    const ai = useAiMcpStore.getState();
    if (step.prepare?.tab) doc.setActiveTab(step.prepare.tab as never);
    if (step.prepare?.ai) {
      ai.setActivePanelTab(step.prepare.ai);
      ai.setPanelOpen(true);
    } else if (!aiWasOpen.current && ai.isPanelOpen) {
      ai.setPanelOpen(false);
    }
  }, [step]);
  useEffect(
    () => () => {
      const doc = useDocumentStore.getState();
      doc.setActiveTab('inicio' as never);
      if (!aiWasOpen.current) useAiMcpStore.getState().setPanelOpen(false);
    },
    []
  );

  useLayoutEffect(() => {
    const measure = () => {
      if (!step.target) {
        setSpotlightRect(null);
        return;
      }
      const el = document.querySelector(step.target);
      if (el) {
        setSpotlightRect(el.getBoundingClientRect());
      } else {
        setSpotlightRect(null);
      }
    };

    measure();
    // Los paneles y pestañas tardan un instante en aparecer: se vuelve a medir.
    const timers = [120, 350, 700].map((ms) => window.setTimeout(measure, ms));
    window.addEventListener('resize', measure);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener('resize', measure);
    };
  }, [step.target]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFinish();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (isLast) onFinish();
        else setStepIdx((i) => i + 1);
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isFirst, isLast, onFinish]);

  // Calcular posición óptima de la tarjeta del tour respecto al spotlight
  const cardWidth = 390;
  let cardStyle: React.CSSProperties = {
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
  };

  if (spotlightRect) {
    const spaceBelow = window.innerHeight - spotlightRect.bottom;
    const spaceAbove = spotlightRect.top;
    const centeredLeft = Math.max(
      16,
      Math.min(
        spotlightRect.left + spotlightRect.width / 2 - cardWidth / 2,
        window.innerWidth - cardWidth - 16
      )
    );

    const tall = spotlightRect.height > window.innerHeight * 0.55;
    if (tall && spotlightRect.left >= cardWidth + 30) {
      cardStyle = { top: 90, left: spotlightRect.left - cardWidth - 16 };
    } else if (tall) {
      cardStyle = { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
    } else if (spaceBelow >= 230) {
      cardStyle = { top: spotlightRect.bottom + 14, left: centeredLeft };
    } else if (spaceAbove >= 230) {
      cardStyle = { bottom: window.innerHeight - spotlightRect.top + 14, left: centeredLeft };
    } else {
      cardStyle = {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div data-looma-theme={appTheme} className="fixed inset-0 z-[140] select-none">
      {/* Fondo oscurecido */}
      <div className="fixed inset-0 bg-black/62 transition-opacity" onClick={onFinish} />

      {/* Marco Spotlight sobre el elemento objetivo */}
      {spotlightRect && (
        <div
          aria-hidden="true"
          style={{
            top: Math.max(0, spotlightRect.top - 2),
            left: Math.max(0, spotlightRect.left - 2),
            width: spotlightRect.width + 4,
            height: spotlightRect.height + 4,
          }}
          className="fixed pointer-events-none border-2 border-[#22D3EE] shadow-[0_0_0_9999px_rgba(5,6,10,0.58),0_0_28px_rgba(34,211,238,0.45)] transition-all duration-200"
        />
      )}

      {/* Tarjeta arquitectónica del Tour Interactivo */}
      <div
        style={{ width: `min(${cardWidth}px, calc(100vw - 32px))`, ...cardStyle }}
        className="fixed z-[145] bg-[#0A0C12] text-[#EDEFF5] border border-[#22D3EE]/50 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.95)] rounded-none animate-modal"
      >
        <div className="px-4 py-2.5 border-b border-[#EDEFF5]/12 bg-[#07080B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LoomaStar size={13} glow />
            <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#22D3EE]">
              {String(stepIdx + 1).padStart(2, '0')} · {isEn ? step.tagEn : step.tagEs}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[9.5px] text-[#8A90A2] tabular-nums">
              {String(stepIdx + 1).padStart(2, '0')} / {String(TOUR_STEPS.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={onFinish}
              title={isEn ? 'Skip tour (Esc)' : 'Omitir tour (Esc)'}
              className="text-[#8A90A2] hover:text-[#EDEFF5] cursor-pointer"
            >
              <X weight="bold" className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-2.5">
          <h3 className="font-serif text-2xl leading-tight text-[#EDEFF5]">
            {isEn ? step.titleEn : step.titleEs}
          </h3>
          <p className="text-[12.5px] leading-relaxed text-[#B4BACB]">
            {isEn ? step.bodyEn : step.bodyEs}
          </p>
          {(isEn ? step.tryEn : step.tryEs) && (
            <p className="text-[11.5px] leading-snug text-[#22D3EE] border-l-2 border-[#22D3EE] pl-2.5">
              {isEn ? 'Try it: ' : 'Pruébalo: '}
              {isEn ? step.tryEn : step.tryEs}
            </p>
          )}
        </div>

        {/* Barra de progreso fina */}
        <div className="h-[2px] w-full bg-[#EDEFF5]/10">
          <div
            className="h-full bg-gradient-to-r from-[#2F6BFF] to-[#22D3EE] transition-all duration-200"
            style={{ width: `${((stepIdx + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>

        <div className="px-4 py-3 bg-[#07080B] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onFinish}
            className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A90A2] hover:text-[#EDEFF5] cursor-pointer"
          >
            {isEn ? 'Skip tour' : 'Omitir tour'}
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => i - 1)}
                className="h-7 px-2.5 rounded-[2px] border border-[#EDEFF5]/20 bg-[#0E1118] hover:border-[#22D3EE] text-[#EDEFF5] font-mono text-[10px] uppercase tracking-[0.08em] inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>{isEn ? 'Back' : 'Anterior'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? onFinish() : setStepIdx((i) => i + 1))}
              className="looma-keycap-primary h-7 px-3.5 text-[10px]"
            >
              <span>
                {isLast
                  ? isEn
                    ? 'Start writing'
                    : 'Empezar'
                  : isEn
                  ? 'Next'
                  : 'Siguiente'}
              </span>
              {!isLast && <ArrowRight className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
