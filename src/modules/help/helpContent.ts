/**
 * Contenido del Centro de Ayuda de Looma Docs.
 * - ARTICLES: respuestas a «¿cómo hago…?» (sección Ayuda, con buscador).
 * - TROUBLESHOOTING: problemas frecuentes con pasos y atajo a la solución (sección Soporte).
 * - TUTORIALS: recorridos paso a paso (sección Aprendizaje).
 * - WORD_DIFFERENCES: lo que cambia respecto a Word.
 */

export type HelpAction =
  | { kind: 'ribbon'; tab: 'inicio' | 'insertar' | 'diseno' | 'disposicion' | 'referencias' | 'revisar' | 'vista' | 'ayuda' }
  | { kind: 'ai-panel'; tab: 'assistant' | 'providers' | 'mcp' }
  | { kind: 'search' }
  | { kind: 'spellcheck' }
  | { kind: 'backstage' };

export interface HelpArticle {
  id: string;
  category: string;
  title: string;
  /** Respuesta corta, en párrafos. */
  body: string[];
  keywords: string;
  action?: { label: string; run: HelpAction };
}

export const ARTICLE_CATEGORIES = ['Empezar', 'Escribir y dar formato', 'Archivos .docx', 'Revisión', 'IA y MCP', 'Guardar y exportar'] as const;

import { AI_ENABLED } from '@/shared/config/edition';

const ALL_ARTICLES: HelpArticle[] = [
  {
    id: 'about-looma',
    category: 'Empezar',
    title: 'Misión, visión y valores de Looma',
    keywords: 'looma misión visión valores transparencia quiénes somos',
    body: [
      AI_ENABLED
        ? 'Misión: dar a las personas herramientas de trabajo completamente transparentes, que funcionen en su propio equipo, con inteligencia artificial local y sin telemetría ni recopilación de sus datos.'
        : 'Misión: dar a las personas herramientas de trabajo completamente transparentes, que funcionen en su propio equipo, sin telemetría ni recopilación de sus datos.',
      'Visión: que cualquier persona pueda crear con buenas herramientas sin tener que entregar a cambio su privacidad.',
      'Valores: transparencia, privacidad, local primero, tú decides, honestidad y apertura (código bajo licencia Apache 2.0).',
    ],
  },
  {
    id: 'privacy',
    category: 'Empezar',
    title: 'Privacidad: qué sale de tu equipo',
    keywords: 'privacidad datos telemetría internet conexión seguridad',
    body: [
      'Looma Docs no tiene telemetría ni analítica y no envía tus documentos a Looma.',
      'Por sí sola, la app consulta GitHub para avisar de versiones nuevas (se desactiva en Archivo → Cuenta) y, si iniciaste sesión, mantiene tu cuenta.',
      ...(AI_ENABLED
        ? [
            'Solo cuando usas la función: la IA en la nube recibe tu petición y el texto necesario; las sugerencias en gris, el texto cercano al cursor; los sinónimos y las sugerencias en línea, la palabra. Con un modelo local, tu texto no sale del equipo. Las claves API y los tokens se guardan cifrados, con una clave en el llavero de tu sistema.',
          ]
        : []),
      'La lista completa está en PRIVACY.md, en la carpeta «licenses» de la instalación.',
    ],
  },
  {
    id: 'credits',
    category: 'Empezar',
    title: 'Créditos y licencias',
    keywords: 'licencia créditos atribución terceros diccionario tipografías privacidad',
    body: [
      'Looma Docs se distribuye bajo la licencia Apache 2.0. Los textos de las licencias y la lista de componentes de terceros se instalan con la aplicación, en la carpeta «licenses».',
      'Diccionarios: inglés derivado de SCOWL (Kevin Atkinson) y español de LibreOffice (GPL, LGPL o MPL). Tipografías Geist, JetBrains Mono e Instrument Serif (SIL Open Font License 1.1).',
      ...(AI_ENABLED
        ? [
            'Servicios en línea, solo cuando los usas: sinónimos de Wikcionario y Wiktionary (CC BY-SA 4.0; en inglés mediante FreeDictionaryAPI.com) y sugerencias de un servidor LanguageTool que tú configures. Looma no está afiliada a ellos.',
          ]
        : []),
    ],
  },
  {
    id: 'new-doc',
    category: 'Empezar',
    title: 'Crear un documento nuevo o usar una plantilla',
    keywords: 'nuevo en blanco plantilla informe carta currículum propuesta',
    body: [
      'Pulsa Ctrl + N o ve a Archivo › Nuevo. Elige «Documento en blanco» o una de las plantillas profesionales (informe ejecutivo, propuesta comercial, carta membretada, acta de reunión, currículum y más).',
      'Las zonas que debes completar aparecen entre [corchetes]. Looma nunca escribe tu nombre por ti: sustituye el marcador [Nombre y apellido] por el tuyo.',
    ],
    action: { label: 'Abrir Archivo', run: { kind: 'backstage' } },
  },
  {
    id: 'format-text',
    category: 'Escribir y dar formato',
    title: 'Dar formato al texto (negrita, color, tamaño)',
    keywords: 'negrita cursiva subrayado fuente tamaño color resaltado formato',
    body: [
      'Selecciona el texto y usa la pestaña Inicio: fuente, tamaño, negrita, cursiva, subrayado, color y resaltado. También funcionan los atajos Ctrl + B / I / U.',
      'Con Ctrl + Espacio borras el formato del texto seleccionado y vuelve al estilo normal.',
    ],
    action: { label: 'Ir a Inicio', run: { kind: 'ribbon', tab: 'inicio' } },
  },
  {
    id: 'headings',
    category: 'Escribir y dar formato',
    title: 'Usar títulos reales y el panel de navegación',
    keywords: 'titulo encabezado estilos índice navegación tabla de contenido',
    body: [
      'Aplica «Título 1/2/3» desde Estilos (o Ctrl + Alt + 1/2/3). Los títulos reales aparecen en el panel de navegación de la izquierda y sirven para generar la tabla de contenido en Referencias.',
      'Un texto solo en negrita y más grande parece título pero no cuenta como título para el índice.',
    ],
    action: { label: 'Ir a Referencias', run: { kind: 'ribbon', tab: 'referencias' } },
  },
  {
    id: 'tables',
    category: 'Escribir y dar formato',
    title: 'Insertar y editar tablas',
    keywords: 'tabla filas columnas celda combinar bordes sombreado',
    body: [
      'En Insertar › Tabla elige el tamaño en la cuadrícula. Al hacer clic dentro de la tabla aparecen las pestañas contextuales «Diseño de tabla» y «Disposición de tabla» con estilos, bordes, sombreado, combinar celdas, altura de filas y ordenar.',
      'Tab avanza a la celda siguiente y Mayús + Tab vuelve a la anterior.',
    ],
    action: { label: 'Ir a Insertar', run: { kind: 'ribbon', tab: 'insertar' } },
  },
  {
    id: 'header-footer',
    category: 'Escribir y dar formato',
    title: 'Encabezados, pies de página y número de página',
    keywords: 'encabezado pie numeración página',
    body: [
      'Haz doble clic en la parte superior o inferior de la página (o usa Insertar › Encabezado / Pie de página) para editarlos. Para volver al cuerpo haz doble clic sobre el texto de la página.',
      'Insertar › Número de página añade la numeración automática.',
    ],
    action: { label: 'Ir a Insertar', run: { kind: 'ribbon', tab: 'insertar' } },
  },
  {
    id: 'page-setup',
    category: 'Escribir y dar formato',
    title: 'Cambiar márgenes, tamaño y orientación del papel',
    keywords: 'margen carta a4 orientación horizontal vertical columnas',
    body: ['En Disposición eliges márgenes, orientación, tamaño de papel y columnas. Ctrl + Enter inserta un salto de página real.'],
    action: { label: 'Ir a Disposición', run: { kind: 'ribbon', tab: 'disposicion' } },
  },
  {
    id: 'open-docx',
    category: 'Archivos .docx',
    title: 'Abrir un archivo de Word (.docx)',
    keywords: 'abrir docx word importar fidelidad editar contenido',
    body: [
      'Ctrl + O abre archivos .docx, .looma y .txt. Los .docx se muestran primero en la vista de fidelidad nativa: respeta páginas, tipografías, encabezados y tablas tal como las diseñó su autor.',
      'En esa vista puedes escribir directamente (el motor Rust edita el documento real). Si necesitas todas las herramientas del editor normal, pulsa «Editar contenido» en la barra superior del documento.',
    ],
  },
  {
    id: 'missing-fonts',
    category: 'Archivos .docx',
    title: 'Aviso de «tipografías faltantes»',
    keywords: 'fuentes tipografías faltan sustituir arial letras chinas',
    body: [
      'Si el documento usa fuentes que no están instaladas en tu equipo, Looma lo avisa con una franja amarilla. «Sustituir por Arial» cambia únicamente esas fuentes en todo el documento; el resto del formato no se toca.',
      'Los nombres de fuente asiáticos se muestran con su equivalente latino (por ejemplo «SimSun» en vez de caracteres chinos).',
    ],
  },
  {
    id: 'spelling',
    category: 'Revisión',
    title: 'Corrector ortográfico en español e inglés',
    keywords: 'ortografía corrector diccionario subrayado rojo f7 idioma',
    body: [
      'Las palabras desconocidas se subrayan en rojo mientras escribes. Haz clic derecho sobre una para ver sugerencias, ignorarla o añadirla a tu diccionario. F7 abre el panel con todas las incidencias.',
      'El indicador «Ortografía» de la barra de estado resume el estado y abre el mismo panel.',
      ...(!AI_ENABLED
        ? []
        : [
            'Opcional: en el panel puedes activar «Sugerencias en línea» con un servidor LanguageTool. Entonces se envían la palabra marcada y la anterior; si no hay respuesta, se usa el diccionario interno.',
            'Sinónimos: escribe o selecciona una palabra al pie del panel y pulsa «Buscar». La palabra se envía a Wiktionary (CC BY-SA 4.0); en inglés, a través de FreeDictionaryAPI.com. Necesita internet.',
          ]),
    ],
    action: { label: 'Abrir ortografía', run: { kind: 'spellcheck' } },
  },
  {
    id: 'find-replace',
    category: 'Revisión',
    title: 'Buscar y reemplazar',
    keywords: 'buscar reemplazar encontrar ctrl f ctrl h',
    body: ['Ctrl + F abre el panel de búsqueda del lado izquierdo; Ctrl + H lo abre con el campo de reemplazo a mano.'],
    action: { label: 'Abrir búsqueda', run: { kind: 'search' } },
  },
  {
    id: 'ai-assistant',
    category: 'IA y MCP',
    title: 'Usar el asistente de IA sobre tu documento',
    keywords: 'ia asistente chatgpt gemini claude grok redactar resumir',
    body: [
      'Abre el panel con el botón «IA · MCP» (Ctrl + Mayús + I). En «Modelos IA» elige un proveedor, pega tu propia API Key y pulsa «Probar conexión».',
      'En «Asistente» pide lo que necesites: la IA puede leer tu documento y escribir en él con herramientas (insertar texto, títulos, tablas, buscar y reemplazar). Cada paso se muestra en la conversación. Con Ctrl + Z deshaces lo que haya hecho.',
      'Tus claves se guardan solo en tu equipo, en la carpeta de datos de Looma.',
    ],
    action: { label: 'Abrir asistente', run: { kind: 'ai-panel', tab: 'assistant' } },
  },
  {
    id: 'ghost-text',
    category: 'IA y MCP',
    title: 'Sugerencias en gris mientras escribes',
    keywords: 'copilot sugerencia autocompletar gris tab',
    body: [
      'Cuando haces una pausa al final de una frase, aparece en gris la continuación propuesta. Tab la acepta completa, Ctrl + → acepta una palabra, Esc la descarta y, si sigues escribiendo lo mismo, se va consumiendo.',
      'Viene desactivada: actívala en «Modelos IA › Sugerencias tipo Copilot». Usa el modelo activo del panel IA; si es en la nube, el texto cercano al cursor se envía a ese proveedor en cada pausa. Alt + Espacio pide una sugerencia al momento.',
    ],
    action: { label: 'Ver ajustes', run: { kind: 'ai-panel', tab: 'providers' } },
  },
  {
    id: 'mcp',
    category: 'IA y MCP',
    title: 'Conectar un servidor MCP',
    keywords: 'mcp servidor herramientas npx stdio http conectar',
    body: [
      'MCP (Model Context Protocol) permite que la IA use herramientas externas: leer archivos, consultar una base de datos, buscar en la web, etc.',
      'En la pestaña MCPs elige «stdio local» (comando como npx con sus argumentos; requiere tener Node.js instalado; pon entre comillas las rutas con espacios y las claves que pida en «Variables de entorno») o «HTTP remoto» (URL del servidor, normalmente terminada en /mcp, y un token si lo pide). Pulsa Conectar para ver sus herramientas; «Probar…» te deja ejecutar una con sus parámetros.',
      'Cuando la IA quiera usar una herramienta MCP, Looma te pedirá permiso antes de ejecutarla.',
    ],
    action: { label: 'Abrir MCPs', run: { kind: 'ai-panel', tab: 'mcp' } },
  },
  {
    id: 'save',
    category: 'Guardar y exportar',
    title: 'Guardar, autoguardado y recuperación',
    keywords: 'guardar autoguardado recuperación cerrar sin guardar',
    body: [
      'Ctrl + S guarda; Ctrl + Mayús + S guarda con otro nombre. El interruptor AUTO de la barra superior guarda copias de recuperación cada pocos segundos: si la aplicación se cierra inesperadamente, al abrirla verás una franja para restaurar el borrador.',
      'Al cerrar con cambios sin guardar, Looma te pregunta qué hacer.',
    ],
  },
  {
    id: 'export',
    category: 'Guardar y exportar',
    title: 'Exportar a PDF o a Word',
    keywords: 'exportar pdf docx imprimir',
    body: ['Ctrl + P imprime o exporta a PDF. En Archivo › Exportar puedes generar un .docx compatible con Word (incluye encabezado y pie de página).'],
    action: { label: 'Abrir Archivo', run: { kind: 'backstage' } },
  },
];

/** Edición portable: sin artículos, tutoriales ni soluciones que dependan de la IA/MCP. */
const keepNoAi = <T extends { action?: { run: HelpAction } }>(list: T[]): T[] =>
  AI_ENABLED ? list : list.filter((x) => x.action?.run.kind !== 'ai-panel');

export const ARTICLES: HelpArticle[] = AI_ENABLED ? ALL_ARTICLES : keepNoAi(ALL_ARTICLES).filter((a) => a.category !== 'IA y MCP');

export interface Troubleshoot {
  id: string;
  problem: string;
  steps: string[];
  action?: { label: string; run: HelpAction };
}

const ALL_TROUBLESHOOTING: Troubleshoot[] = [
  {
    id: 'ai-silent',
    problem: 'El asistente IA no responde o da error',
    steps: [
      'Abre «Modelos IA», elige el proveedor activo y comprueba que la API Key y el modelo estén escritos sin espacios.',
      'Pulsa «Probar conexión»: te dirá si la clave es inválida (401/403), si el modelo no existe (404) o si superaste el límite de uso (429).',
      '«Ver modelos disponibles» lista los nombres exactos que acepta tu cuenta.',
      'Si usas la IA local, comprueba que aparezca «Activo» y que tengas RAM libre suficiente.',
    ],
    action: { label: 'Abrir Modelos IA', run: { kind: 'ai-panel', tab: 'providers' } },
  },
  {
    id: 'mcp-fail',
    problem: 'Un servidor MCP no conecta',
    steps: [
      'stdio: el comando debe existir en tu equipo (por ejemplo, npx necesita Node.js). La primera conexión puede tardar mientras se descarga el paquete.',
      'HTTP: usa la URL del endpoint «Streamable HTTP» (suele terminar en /mcp, no en /sse). Si pide autenticación, escribe el token o «Cabecera: valor».',
      'El mensaje de error del panel incluye la salida del servidor: ahí suele estar la causa exacta.',
      'Tras cambiar la configuración pulsa «Reconectar».',
    ],
    action: { label: 'Abrir MCPs', run: { kind: 'ai-panel', tab: 'mcp' } },
  },
  {
    id: 'fonts',
    problem: 'Veo letras raras o cambia el aspecto de un documento de Word',
    steps: [
      'Probablemente el documento usa fuentes que no tienes instaladas. Usa «Sustituir por Arial» en la franja amarilla, o instala la fuente original.',
      'En la vista de fidelidad nativa el diseño se respeta tal cual; el editor normal aproxima algunos elementos complejos.',
    ],
  },
  {
    id: 'spell',
    problem: 'El corrector no marca errores o marca palabras correctas',
    steps: [
      'Revisa el idioma en la barra de estado: el corrector usa los diccionarios de español e inglés.',
      'Haz clic derecho en la palabra y elige «Añadir al diccionario» para nombres propios y términos técnicos.',
      'Los acrónimos, números y palabras con mayúsculas mezcladas no se revisan a propósito.',
    ],
    action: { label: 'Abrir ortografía', run: { kind: 'spellcheck' } },
  },
  {
    id: 'lost',
    problem: 'Perdí cambios o la aplicación se cerró',
    steps: [
      'Si AUTO estaba activado, al abrir Looma aparece una franja «Recuperación»: pulsa Restaurar.',
      'Si guardaste antes, abre el archivo con Ctrl + O o desde «Recientes» en Archivo.',
      'Ctrl + Z deshace cambios recientes, incluidos los hechos por la IA.',
    ],
  },
  {
    id: 'slow',
    problem: 'Un documento muy grande va lento',
    steps: [
      'Los .docx grandes se abren en la vista de fidelidad nativa, que solo dibuja las páginas visibles.',
      'Cierra el panel IA y el panel de ortografía si no los usas, y baja el zoom.',
    ],
  },
];

export const TROUBLESHOOTING: Troubleshoot[] = keepNoAi(ALL_TROUBLESHOOTING);

export interface TutorialStep {
  title: string;
  text: string;
}

export interface Tutorial {
  id: string;
  title: string;
  level: 'Básico' | 'Intermedio' | 'Avanzado';
  minutes: number;
  summary: string;
  steps: TutorialStep[];
  action?: { label: string; run: HelpAction };
}

const ALL_TUTORIALS: Tutorial[] = [
  {
    id: 't-first',
    title: 'Tu primer documento',
    level: 'Básico',
    minutes: 4,
    summary: 'De un documento en blanco a un texto con título, formato y guardado.',
    steps: [
      { title: 'Crea el documento', text: 'Pulsa Ctrl + N o elige «Documento en blanco» en la pantalla de inicio.' },
      { title: 'Escribe un título', text: 'Escribe la primera línea y aplícale «Título 1» desde Inicio › Estilos (o Ctrl + Alt + 1).' },
      { title: 'Da formato', text: 'Selecciona una frase y pulsa Ctrl + B para negrita. Cambia fuente y tamaño en la cinta.' },
      { title: 'Revisa la ortografía', text: 'Las palabras con subrayado rojo tienen sugerencias en el clic derecho.' },
      { title: 'Guarda', text: 'Ctrl + S. Elige carpeta y nombre; el interruptor AUTO protege tu trabajo mientras escribes.' },
    ],
    action: { label: 'Ir a Inicio', run: { kind: 'ribbon', tab: 'inicio' } },
  },
  {
    id: 't-templates',
    title: 'Empezar con una plantilla profesional',
    level: 'Básico',
    minutes: 3,
    summary: 'Usa un informe, una propuesta o una carta ya diseñados y complétalos.',
    steps: [
      { title: 'Elige la plantilla', text: 'En la pantalla de inicio o en Archivo › Nuevo, elige la plantilla que más se parezca a lo que necesitas.' },
      { title: 'Completa los [marcadores]', text: 'Cada zona editable está entre corchetes. Haz clic, escribe y reemplaza el texto completo.' },
      { title: 'Respeta la estructura', text: 'Los títulos ya son reales: se ven en el panel de navegación y alimentan la tabla de contenido.' },
      { title: 'Ajusta encabezado y pie', text: 'Haz doble clic en la parte superior o inferior de la página para editarlos.' },
    ],
    action: { label: 'Abrir Archivo', run: { kind: 'backstage' } },
  },
  {
    id: 't-docx',
    title: 'Abrir y editar un archivo de Word',
    level: 'Intermedio',
    minutes: 5,
    summary: 'Entiende la vista de fidelidad y cuándo pasar al editor normal.',
    steps: [
      { title: 'Ábrelo', text: 'Ctrl + O y elige el .docx. Se muestra en la vista de fidelidad: idéntico a como lo diseñó su autor.' },
      { title: 'Escribe directamente', text: 'Haz clic en el texto y escribe: el motor nativo modifica el documento real y conserva su formato.' },
      { title: 'Pasa al editor completo', text: 'Si necesitas herramientas avanzadas, pulsa «Editar contenido» en la barra superior del documento.' },
      { title: 'Resuelve fuentes faltantes', text: 'Si aparece la franja amarilla, usa «Sustituir por Arial» o instala la fuente original.' },
      { title: 'Guarda como .docx', text: 'Ctrl + S conserva el formato Word; Ctrl + Mayús + S crea una copia.' },
    ],
  },
  {
    id: 't-tables',
    title: 'Tablas bien presentadas',
    level: 'Intermedio',
    minutes: 5,
    summary: 'Inserta una tabla, aplícale estilo y ajusta su estructura.',
    steps: [
      { title: 'Insértala', text: 'Insertar › Tabla y elige filas × columnas en la cuadrícula.' },
      { title: 'Aplica un estilo', text: 'Con el cursor dentro, abre «Diseño de tabla» y elige estilo, encabezado y filas alternas.' },
      { title: 'Ajusta la estructura', text: 'En «Disposición de tabla» agrega filas o columnas, combina celdas y distribuye anchos.' },
      { title: 'Revisa el resultado', text: 'Ajusta bordes y sombreado desde «Diseño de tabla» hasta que la tabla se lea con claridad.' },
    ],
    action: { label: 'Ir a Insertar', run: { kind: 'ribbon', tab: 'insertar' } },
  },
  {
    id: 't-ai',
    title: 'Escribir con la IA de Looma',
    level: 'Intermedio',
    minutes: 6,
    summary: 'Configura un modelo y deja que lea y escriba en tu documento.',
    steps: [
      { title: 'Abre el panel', text: 'Botón «IA · MCP» arriba o Ctrl + Mayús + I.' },
      { title: 'Configura un modelo', text: 'En «Modelos IA» pega tu API Key (la tuya, nunca la compartas), elige el modelo y pulsa «Probar conexión». También puedes instalar la IA local sin claves.' },
      { title: 'Pide una tarea', text: 'En «Asistente» escribe, por ejemplo: «Agrega un resumen ejecutivo de 3 viñetas al principio». Verás cada herramienta que usa.' },
      { title: 'Revisa y deshaz', text: 'Los cambios quedan en el documento; Ctrl + Z los revierte.' },
      { title: 'Memoria por documento', text: 'Anota el objetivo y el tono en «Memoria del documento activo»: la IA lo recuerda cada vez que abras ese documento.' },
    ],
    action: { label: 'Abrir asistente', run: { kind: 'ai-panel', tab: 'assistant' } },
  },
  {
    id: 't-ghost',
    title: 'Sugerencias en gris al escribir',
    level: 'Básico',
    minutes: 2,
    summary: 'Escribe más rápido aceptando la continuación que propone la IA.',
    steps: [
      { title: 'Actívalas', text: 'En «Modelos IA», configura un proveedor (mejor local) y activa «Sugerencias tipo Copilot».' },
      { title: 'Escribe y haz una pausa', text: 'Al terminar una frase y esperar un instante, aparece el texto gris tras el cursor.' },
      { title: 'Acepta lo que sirva', text: 'Tab acepta todo, Ctrl + → una palabra, Esc descarta. Seguir escribiendo lo mismo la va consumiendo.' },
    ],
    action: { label: 'Ver ajustes de Copilot', run: { kind: 'ai-panel', tab: 'providers' } },
  },
  {
    id: 't-mcp',
    title: 'Dar herramientas a la IA con MCP',
    level: 'Avanzado',
    minutes: 8,
    summary: 'Conecta un servidor MCP y úsalo desde el asistente.',
    steps: [
      { title: 'Elige un servidor', text: 'Cualquier servidor MCP sirve. Para uno local necesitas su comando (por ejemplo npx con los argumentos del paquete).' },
      { title: 'Regístralo', text: 'MCPs › «Conectar nuevo servidor». Para stdio escribe comando, argumentos y, si las pide, sus variables de entorno; para HTTP, la URL del endpoint y su token.' },
      { title: 'Conecta y explora', text: 'Pulsa Conectar: verás sus herramientas. «Probar…» muestra un formulario con sus parámetros.' },
      { title: 'Úsalo desde el asistente', text: 'Pide una tarea que lo requiera. Looma te mostrará qué herramienta quiere usar y con qué datos, y esperará tu permiso.' },
      { title: 'Controla los permisos', text: '«Permitir siempre (esta sesión)» evita repetir la confirmación; se olvida al reiniciar.' },
    ],
    action: { label: 'Abrir MCPs', run: { kind: 'ai-panel', tab: 'mcp' } },
  },
  {
    id: 't-review',
    title: 'Revisar un documento antes de enviarlo',
    level: 'Intermedio',
    minutes: 4,
    summary: 'Ortografía, búsqueda y exportación final.',
    steps: [
      { title: 'Ortografía', text: 'Pulsa F7 y recorre las incidencias; añade al diccionario los nombres propios.' },
      { title: 'Buscar y reemplazar', text: 'Ctrl + H para unificar términos en todo el documento.' },
      { title: 'Estructura', text: 'Revisa el panel de navegación: los títulos deben seguir un orden lógico.' },
      { title: 'Exporta', text: 'Ctrl + P para PDF, o Archivo › Exportar para generar un .docx.' },
    ],
    action: { label: 'Abrir ortografía', run: { kind: 'spellcheck' } },
  },
];

export const TUTORIALS: Tutorial[] = keepNoAi(ALL_TUTORIALS);

export const WORD_DIFFERENCES: Array<{ topic: string; word: string; looma: string }> = [
  {
    topic: 'Archivos .docx',
    word: 'Abre y edita siempre con el mismo motor.',
    looma: 'Muestra el .docx con una vista de fidelidad nativa y te deja escribir en ella; «Editar contenido» pasa al editor completo.',
  },
  {
    topic: 'Atajos de teclado',
    word: 'Los atajos varían según el idioma (Ctrl + N es Negrita en Word en español).',
    looma: 'Usa los atajos estándar internacionales: Ctrl + B negrita, Ctrl + N documento nuevo.',
  },
  {
    topic: 'Inteligencia artificial',
    word: 'Requiere un servicio de suscripción.',
    looma: 'Usas tus propias claves (Gemini, Claude, ChatGPT, Grok), un modelo local o servidores MCP. Todo se guarda en tu equipo.',
  },
  {
    topic: 'Plantillas',
    word: 'Se descargan de un catálogo en línea.',
    looma: 'Vienen incluidas, funcionan sin conexión y nunca insertan tu nombre automáticamente.',
  },
  {
    topic: 'Fuentes ausentes',
    word: 'Las sustituye en silencio.',
    looma: 'Te avisa con una franja y te deja sustituirlas con un clic.',
  },
  {
    topic: 'Recuperación',
    word: 'AutoRecuperación en segundo plano.',
    looma: 'Interruptor AUTO visible en la barra superior y franja de recuperación al abrir.',
  },
];
