import React, { useState, useRef, useEffect } from 'react';
import { TableGridPicker } from '@/shared/ui/TableGridPicker';
import { SymbolPickerModal } from '@/modules/editor/components/SymbolPickerModal';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import {
  WORDCRAFT_ART_STYLES,
  WORDCRAFT_WARPS,
  WordArtWarpId,
} from '@/modules/drawing/services/wordArtRenderer';
import {
  SHAPE_PRESETS,
  VECTOR_ICON_STICKERS,
  buildShapeDataUrl,
  buildStickerDataUrl,
  buildSmartArtDataUrl,
  buildChartDataUrl,
  SmartArtType,
  ChartType,
} from '@/modules/drawing/services/insertVisuals';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { InstrumentGroup } from '../components/ResponsiveInstrumentDeck';
import {
  FileText,
  FilePlus,
  Table as TableIcon,
  ImageSquare,
  Shapes,
  Smiley,
  SmartArtDiagram,
  ChartBar,
  Link,
  BookmarkSimple,
  CrossReference,
  ChatCenteredText,
  PageHeaderIcon,
  PageFooterIcon,
  PageNumberIcon,
  PageBreakIcon,
  Textbox,
  QuickPartsIcon,
  WordArtIcon,
  DropCapIcon,
  SignatureLineIcon,
  CalendarBlank,
  ObjectEmbedIcon,
  Pi,
  Omega,
  CaretDown,
} from '@/shared/icons';

const QUICK_EQUATIONS = [
  { name: 'Teorema de Pitágoras', expr: 'a² + b² = c²' },
  { name: 'Fórmula cuadrática', expr: 'x = (-b ± √(b² - 4ac)) / 2a' },
  { name: 'Identidad de Euler', expr: 'e^(iπ) + 1 = 0' },
  { name: 'Integral definida', expr: '∫ₐᵇ f(x) dx = F(b) - F(a)' },
  { name: 'Sumatoria aritmética', expr: '∑ᵢ₌₁ⁿ i = n(n + 1) / 2' },
  { name: 'Equivalencia masa-energía', expr: 'E = mc²' },
  { name: 'Área del círculo', expr: 'A = πr²' },
];

const QUICK_SYMBOLS = [
  '©', '®', '™', '±', '≠', '≤', '≥', '÷',
  '×', '∞', '→', '€', '£', '§', '°', '•',
];

export const TabInsertar: React.FC = () => {
  const { openNavigationTab, metadata, authorName, catalog } = useDocumentStore();
  const documentTitle = metadata.title;
  const headings = catalog;
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [showSymbolModal, setShowSymbolModal] = useState(false);

  // Formularios inline
  const [linkText, setLinkText] = useState('Sitio Web Oficial');
  const [linkUrl, setLinkUrl] = useState('https://');
  const [bookmarkName, setBookmarkName] = useState('');
  const [bookmarks, setBookmarks] = useState<string[]>(['Introducción', 'Resumen']);
  const [crossRefType, setCrossRefType] = useState<'Título' | 'Marcador' | 'Ilustración'>('Título');
  const [crossRefTarget, setCrossRefTarget] = useState('');
  const [commentText, setCommentText] = useState('');
  const [wordArtText, setWordArtText] = useState('Título destacado');
  const [wordArtWarp, setWordArtWarp] = useState<WordArtWarpId>('plain');
  const [dropCapChar, setDropCapChar] = useState('L');
  const [sigName, setSigName] = useState('Nombre y Apellido');
  const [sigRole, setSigRole] = useState('Director General');
  const [customEquation, setCustomEquation] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectFileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-looma-group-flyout]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const toggleMenu = (name: string) => {
    setOpenMenu((prev) => (prev === name ? null : name));
  };

  const handleInsertTable = (rows: number, cols: number) => {
    executeCommand.insertTable(rows, cols);
    setOpenMenu(null);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          executeCommand.insertImage(reader.result);
        }
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    }
  };

  const handleObjectUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.trim()) {
        executeCommand.insertTextBox(`[Objeto: ${file.name}]\n${content.slice(0, 600)}`);
        useToastStore.getState().showToast({
          type: 'success',
          title: 'Objeto insertado',
          description: `Se incrustó el contenido de «${file.name}».`,
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
    setOpenMenu(null);
  };

  const handleInsertSmartArt = (type: SmartArtType) => {
    const { dataUrl, width, height } = buildSmartArtDataUrl(type);
    executeCommand.insertImage(dataUrl, width, height);
    setOpenMenu(null);
  };

  const handleInsertChart = (type: ChartType) => {
    const { dataUrl, width, height } = buildChartDataUrl(type);
    executeCommand.insertImage(dataUrl, width, height);
    setOpenMenu(null);
  };

  const bigBtnCls =
    'flex flex-col items-center justify-center px-1.5 py-1 hover:bg-neutral-200/70 rounded-lg text-neutral-800 h-16 min-w-[54px] transition-colors cursor-pointer';
  const compactRowCls =
    'flex items-center space-x-1.5 px-2 py-0.5 hover:bg-neutral-200/70 rounded text-neutral-800 text-[11px] h-[21px] whitespace-nowrap transition-colors cursor-pointer';
  const miniIconBtnCls =
    'flex items-center justify-center w-6 h-[21px] hover:bg-neutral-200/70 rounded text-neutral-800 transition-colors cursor-pointer';

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs text-neutral-800"
    >
      {/* Inputs ocultos para archivos */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImageUpload}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={objectFileInputRef}
        onChange={handleObjectUpload}
        accept=".txt,.md,.csv,.json,.xml,.html"
        className="hidden"
      />

      {/* 1. PÁGINAS */}
      <InstrumentGroup id="ins-paginas" label="Páginas" icon={FileText} expandedWidth={128} priority={3}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 pr-2">
        <div className="flex flex-col justify-center space-y-0.5 h-16">
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('coverPage')}
              title="Insertar portada prediseñada"
              className={compactRowCls}
            >
              <FileText className="w-3.5 h-3.5 looma-icon shrink-0" />
              <span>Portada</span>
              <CaretDown className="w-2.5 h-2.5 text-neutral-500 ml-0.5" />
            </button>
            {openMenu === 'coverPage' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-56 text-xs animate-dropdown">
                <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                  Estilos de portada
                </div>
                {[
                  {
                    label: 'Corporativa Looma',
                    title: documentTitle || 'INFORME EJECUTIVO',
                    sub: 'Documento estratégico y análisis de resultados',
                    author: 'Equipo Looma',
                  },
                  {
                    label: 'Minimalista Moderna',
                    title: documentTitle || 'PROPUESTA DE PROYECTO',
                    sub: 'Resumen técnico y cronograma',
                    author: 'Dirección de Producto',
                  },
                  {
                    label: 'Académica / Tesis',
                    title: documentTitle || 'TRABAJO DE INVESTIGACIÓN',
                    sub: 'Facultad y departamento académico',
                    author: 'Autor del documento',
                  },
                ].map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => {
                      executeCommand.insertCoverPage(c.title, c.sub, c.author);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col cursor-pointer"
                  >
                    <span className="font-semibold text-neutral-800">{c.label}</span>
                    <span className="text-[10px] text-neutral-500 truncate">{c.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => executeCommand.insertBlankPage()}
            title="Insertar página en blanco en la posición actual"
            className={compactRowCls}
          >
            <FilePlus className="w-3.5 h-3.5 looma-icon shrink-0" />
            <span>Página en blanco</span>
          </button>

          <button
            type="button"
            onClick={() => executeCommand.pageBreak()}
            title="Insertar salto de página (Ctrl+Enter)"
            className={compactRowCls}
          >
            <PageBreakIcon className="w-3.5 h-3.5 looma-icon shrink-0" />
            <span>Salto de página</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Páginas</span>
      </div>
      </InstrumentGroup>

      {/* 2. TABLAS */}
      <InstrumentGroup id="ins-tablas" label="Tablas" icon={TableIcon} expandedWidth={86} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-1.5 relative">
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('table')}
            title="Insertar cuadrícula de tabla"
            className={bigBtnCls}
          >
            <TableIcon className="w-6 h-6 looma-icon mb-0.5" />
            <div className="flex items-center text-[10px] leading-tight">
              <span>Tabla</span>
              <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
            </div>
          </button>
          {openMenu === 'table' && (
            <TableGridPicker
              onSelect={handleInsertTable}
              onClose={() => setOpenMenu(null)}
            />
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Tablas</span>
      </div>
      </InstrumentGroup>

      {/* 3. ILUSTRACIONES */}
      <InstrumentGroup id="ins-ilustraciones" label="Ilustraciones" icon={ImageSquare} expandedWidth={270} priority={2}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-1.5">
        <div className="flex items-center space-x-1 h-16">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Insertar imagen desde este dispositivo"
            className={bigBtnCls}
          >
            <ImageSquare className="w-6 h-6 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Imágenes</span>
          </button>

          {/* Formas */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('shapes')}
              title="Insertar formas vectoriales"
              className={bigBtnCls}
            >
              <Shapes className="w-6 h-6 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight">
                <span>Formas</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'shapes' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2.5 z-50 w-56 text-xs animate-dropdown">
                <div className="font-semibold text-neutral-700 mb-1.5 border-b border-neutral-100 pb-1 text-[11px]">
                  Formas vectoriales
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {SHAPE_PRESETS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        executeCommand.insertImage(buildShapeDataUrl(s), s.width, s.height);
                        setOpenMenu(null);
                      }}
                      title={s.name}
                      className="h-9 flex items-center justify-center text-base hover:bg-[#2F6BFF]/10 hover:text-[#2F6BFF] rounded-lg text-neutral-700 transition-colors cursor-pointer"
                    >
                      {s.preview}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Columna apilada: Iconos, SmartArt, Gráfico */}
          <div className="flex flex-col justify-center space-y-0.5 h-16">
            {/* Iconos */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('icons')}
                title="Insertar iconos vectoriales en el documento"
                className={compactRowCls}
              >
                <Smiley className="w-3.5 h-3.5 looma-icon shrink-0" />
                <span>Iconos</span>
              </button>
              {openMenu === 'icons' && (
                <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2.5 z-50 w-60 text-xs animate-dropdown">
                  <div className="font-semibold text-neutral-700 mb-2 border-b border-neutral-100 pb-1 text-[11px]">
                    Biblioteca de iconos Looma
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {VECTOR_ICON_STICKERS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          executeCommand.insertImage(buildStickerDataUrl(st), 56, 56);
                          setOpenMenu(null);
                        }}
                        className="flex items-center space-x-2 px-2 py-1.5 rounded-lg border border-neutral-200 hover:border-[#2F6BFF] hover:bg-[#2F6BFF]/10 text-left transition-colors cursor-pointer"
                      >
                        <img
                          src={buildStickerDataUrl(st)}
                          alt={st.label}
                          className="w-5 h-5 shrink-0"
                        />
                        <span className="text-[11px] text-neutral-700 truncate">{st.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* SmartArt */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('smartart')}
                title="Insertar diagrama SmartArt"
                className={compactRowCls}
              >
                <SmartArtDiagram className="w-3.5 h-3.5 looma-icon shrink-0" />
                <span>SmartArt</span>
              </button>
              {openMenu === 'smartart' && (
                <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-56 text-xs animate-dropdown">
                  <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                    Diagramas SmartArt
                  </div>
                  {[
                    { id: 'process' as SmartArtType, title: 'Proceso en 3 pasos', desc: 'Análisis → Desarrollo → Entrega' },
                    { id: 'hierarchy' as SmartArtType, title: 'Organigrama jerárquico', desc: 'Dirección y 3 áreas clave' },
                    { id: 'cycle' as SmartArtType, title: 'Ciclo continuo', desc: 'Planificar, ejecutar, evaluar, optimizar' },
                    { id: 'matrix' as SmartArtType, title: 'Matriz FODA', desc: '4 cuadrantes estratégicos' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleInsertSmartArt(item.id)}
                      className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col cursor-pointer"
                    >
                      <span className="font-semibold text-neutral-800">{item.title}</span>
                      <span className="text-[10px] text-neutral-500">{item.desc}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Gráfico */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('chart')}
                title="Insertar gráfico estadístico"
                className={compactRowCls}
              >
                <ChartBar className="w-3.5 h-3.5 looma-icon shrink-0" />
                <span>Gráfico</span>
              </button>
              {openMenu === 'chart' && (
                <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-52 text-xs animate-dropdown">
                  <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                    Insertar gráfico
                  </div>
                  {[
                    { id: 'bar' as ChartType, title: 'Columnas / Barras', desc: 'Comparativa trimestral' },
                    { id: 'line' as ChartType, title: 'Líneas de tendencia', desc: 'Evolución mensual' },
                    { id: 'pie' as ChartType, title: 'Circular / Pastel', desc: 'Distribución porcentual' },
                  ].map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleInsertChart(ch.id)}
                      className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col cursor-pointer"
                    >
                      <span className="font-semibold text-neutral-800">{ch.title}</span>
                      <span className="text-[10px] text-neutral-500">{ch.desc}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Ilustraciones</span>
      </div>
      </InstrumentGroup>

      {/* 4. VÍNCULOS */}
      <InstrumentGroup id="ins-vinculos" label="Vínculos" icon={Link} expandedWidth={145} priority={6}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-1.5">
        <div className="flex flex-col justify-center space-y-0.5 h-16">
          {/* Vínculo */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('hyperlink')}
              title="Insertar hipervínculo"
              className={compactRowCls}
            >
              <Link className="w-3.5 h-3.5 looma-icon shrink-0" />
              <span>Vínculo</span>
            </button>
            {openMenu === 'hyperlink' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-64 text-xs space-y-2 animate-dropdown">
                <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                  Insertar Hipervínculo
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-600 mb-0.5">Texto para mostrar:</label>
                  <input
                    type="text"
                    value={linkText}
                    onChange={(e) => setLinkText(e.target.value)}
                    className="w-full h-7 px-2 border border-neutral-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-600 mb-0.5">Dirección URL:</label>
                  <input
                    type="text"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    className="w-full h-7 px-2 border border-neutral-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
                  />
                </div>
                <div className="flex justify-end space-x-1 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    className="px-2.5 py-1 hover:bg-neutral-100 rounded-lg text-neutral-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (linkText.trim() && linkUrl.trim()) {
                        executeCommand.insertHyperlink(linkText.trim(), linkUrl.trim());
                        setOpenMenu(null);
                      }
                    }}
                    className="px-3 py-1 looma-docs-gradient text-white rounded-lg hover:brightness-110 font-medium cursor-pointer"
                  >
                    Insertar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Marcador */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('bookmark')}
              title="Crear un marcador en la posición actual"
              className={compactRowCls}
            >
              <BookmarkSimple className="w-3.5 h-3.5 looma-icon shrink-0" />
              <span>Marcador</span>
            </button>
            {openMenu === 'bookmark' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-60 text-xs space-y-2 animate-dropdown">
                <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                  Marcador del documento
                </div>
                <div className="flex space-x-1">
                  <input
                    type="text"
                    value={bookmarkName}
                    onChange={(e) => setBookmarkName(e.target.value)}
                    placeholder="Nombre del marcador..."
                    className="flex-1 h-7 px-2 border border-neutral-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = bookmarkName.trim();
                      if (clean) {
                        if (!bookmarks.includes(clean)) setBookmarks([...bookmarks, clean]);
                        executeCommand.insertBookmark(clean);
                        setBookmarkName('');
                        setOpenMenu(null);
                      }
                    }}
                    className="px-2.5 py-1 looma-docs-gradient text-white rounded-lg font-medium cursor-pointer"
                  >
                    Agregar
                  </button>
                </div>
                {bookmarks.length > 0 && (
                  <div className="pt-1 border-t border-neutral-100 space-y-0.5 max-h-28 overflow-y-auto">
                    <span className="text-[10px] text-neutral-500">Marcadores recientes:</span>
                    {bookmarks.map((bm) => (
                      <button
                        key={bm}
                        type="button"
                        onClick={() => {
                          executeCommand.insertBookmark(bm);
                          setOpenMenu(null);
                        }}
                        className="w-full text-left px-2 py-1 rounded hover:bg-[#2F6BFF]/10 text-[11px] text-neutral-700 cursor-pointer"
                      >
                        {bm}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Referencia cruzada */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('crossRef')}
              title="Insertar referencia cruzada a un título o marcador"
              className={compactRowCls}
            >
              <CrossReference className="w-3.5 h-3.5 looma-icon shrink-0" />
              <span>Referencia cruzada</span>
            </button>
            {openMenu === 'crossRef' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-64 text-xs space-y-2 animate-dropdown">
                <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                  Referencia cruzada
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-600 mb-0.5">Tipo:</label>
                  <select
                    value={crossRefType}
                    onChange={(e) =>
                      setCrossRefType(e.target.value as 'Título' | 'Marcador' | 'Ilustración')
                    }
                    className="w-full h-7 px-2 border border-neutral-300 rounded-lg bg-white text-xs focus:outline-none focus:border-[#2F6BFF]"
                  >
                    <option value="Título">Título</option>
                    <option value="Marcador">Marcador</option>
                    <option value="Ilustración">Ilustración / Tabla</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-600 mb-0.5">Elemento de destino:</label>
                  <input
                    type="text"
                    value={crossRefTarget}
                    onChange={(e) => setCrossRefTarget(e.target.value)}
                    placeholder={headings[0]?.name || bookmarks[0] || 'Ej. Sección 1'}
                    className="w-full h-7 px-2 border border-neutral-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
                  />
                </div>
                <div className="flex justify-end space-x-1 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    className="px-2.5 py-1 hover:bg-neutral-100 rounded-lg text-neutral-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target =
                        crossRefTarget.trim() || headings[0]?.name || bookmarks[0] || 'Sección 1';
                      executeCommand.insertCrossReference(crossRefType, target);
                      setCrossRefTarget('');
                      setOpenMenu(null);
                    }}
                    className="px-3 py-1 looma-docs-gradient text-white rounded-lg font-medium cursor-pointer"
                  >
                    Insertar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Vínculos</span>
      </div>
      </InstrumentGroup>

      {/* 5. COMENTARIOS */}
      <InstrumentGroup id="ins-comentarios" label="Comentarios" icon={ChatCenteredText} expandedWidth={96} priority={8}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-1.5 relative">
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('comment')}
            title="Insertar un comentario de revisión"
            className={bigBtnCls}
          >
            <ChatCenteredText className="w-6 h-6 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Comentario</span>
          </button>

          {openMenu === 'comment' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-64 text-xs space-y-2 animate-dropdown">
              <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                Nuevo comentario de revisión
              </div>
              <textarea
                rows={3}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Escribe tu comentario o nota sobre el texto..."
                className="w-full p-2 border border-neutral-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
              <div className="flex justify-between items-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    openNavigationTab('comments');
                    setOpenMenu(null);
                  }}
                  className="text-[11px] text-[#2F6BFF] hover:underline cursor-pointer"
                >
                  Ver panel
                </button>
                <div className="flex space-x-1">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    className="px-2 py-1 hover:bg-neutral-100 rounded-lg text-neutral-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (commentText.trim()) {
                        executeCommand.createComment(commentText.trim());
                        setCommentText('');
                        setOpenMenu(null);
                      }
                    }}
                    className="px-3 py-1 looma-docs-gradient text-white rounded-lg hover:brightness-110 font-medium cursor-pointer"
                  >
                    Publicar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Comentarios</span>
      </div>
      </InstrumentGroup>

      {/* 6. ENCABEZADO Y PIE DE PÁGINA */}
      <InstrumentGroup id="ins-encabezado" label="Encabezado" icon={PageHeaderIcon} expandedWidth={175} priority={5}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-1.5">
        <div className="flex items-center space-x-1 h-16">
          {/* Encabezado */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('header')}
              title="Editar o insertar encabezado"
              className={bigBtnCls}
            >
              <PageHeaderIcon className="w-6 h-6 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight">
                <span>Encabezado</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'header' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-52 text-xs animate-dropdown">
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.setZone('header');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 font-medium text-[#2F6BFF] cursor-pointer"
                >
                  Editar encabezado
                </button>
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.setZone('main');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 text-neutral-700 cursor-pointer"
                >
                  Volver al cuerpo del documento
                </button>
              </div>
            )}
          </div>

          {/* Pie de página */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('footer')}
              title="Editar o insertar pie de página"
              className={bigBtnCls}
            >
              <PageFooterIcon className="w-6 h-6 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight">
                <span>Pie de página</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'footer' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-52 text-xs animate-dropdown">
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.setZone('footer');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 font-medium text-[#2F6BFF] cursor-pointer"
                >
                  Editar pie de página
                </button>
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.setZone('main');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 text-neutral-700 cursor-pointer"
                >
                  Volver al cuerpo del documento
                </button>
              </div>
            )}
          </div>

          {/* Número de página */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('pageNumber')}
              title="Configurar numeración de páginas"
              className={bigBtnCls}
            >
              <PageNumberIcon className="w-6 h-6 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight text-center">
                <span>Número de<br />página</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500 self-end mb-0.5" />
              </div>
            </button>
            {openMenu === 'pageNumber' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-56 text-xs animate-dropdown">
                <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                  Formato de numeración
                </div>
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.setPageNumberFormat('Página {pageNo} de {pageCount}', 'center');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 cursor-pointer"
                >
                  Centrado (Página X de Y)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.setPageNumberFormat('{pageNo}', 'right');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 cursor-pointer"
                >
                  Derecha simple (1, 2, 3...)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    executeCommand.setPageNumberFormat('Pág. {pageNo}', 'left');
                    setOpenMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 cursor-pointer"
                >
                  Izquierda (Pág. X)
                </button>
              </div>
            )}
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Encabezado y pie de página</span>
      </div>
      </InstrumentGroup>

      {/* 7. TEXTO */}
      <InstrumentGroup id="ins-texto" label="Texto" icon={Textbox} expandedWidth={240} priority={4}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-1.5">
        <div className="flex items-center space-x-1 h-16">
          {/* Cuadro de texto (grande) */}
          <button
            type="button"
            onClick={() => executeCommand.insertTextBox()}
            title="Insertar cuadro de texto destacado"
            className={bigBtnCls}
          >
            <Textbox className="w-6 h-6 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">
              Cuadro de<br />texto
            </span>
          </button>

          {/* Columna media apilada: Elementos rápidos, WordArt, Letra capital */}
          <div className="flex flex-col justify-center space-y-0.5 h-16">
            {/* Elementos rápidos */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('quickParts')}
                title="Insertar elementos rápidos o propiedades del documento"
                className={compactRowCls}
              >
                <QuickPartsIcon className="w-3.5 h-3.5 looma-icon shrink-0" />
                <span>Elementos rápidos</span>
                <CaretDown className="w-2.5 h-2.5 text-neutral-500 ml-0.5" />
              </button>
              {openMenu === 'quickParts' && (
                <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-56 text-xs animate-dropdown">
                  <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                    Bloques de creación rápida
                  </div>
                  {[
                    { label: 'Título', val: documentTitle || 'Documento sin título' },
                    { label: 'Autor', val: authorName || 'Usuario Looma Docs' },
                    { label: 'Resumen', val: 'Síntesis ejecutiva de los puntos clave del documento.' },
                    { label: 'Confidencialidad', val: 'Uso interno. Prohibida su distribución sin autorización.' },
                  ].map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() => {
                        executeCommand.insertQuickPart(qp.label, qp.val);
                        setOpenMenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 flex flex-col cursor-pointer"
                    >
                      <span className="font-semibold text-neutral-800">{qp.label}</span>
                      <span className="text-[10px] text-neutral-500 truncate">{qp.val}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* WordArt */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('wordArt')}
                title="Insertar texto decorativo WordArt"
                className={compactRowCls}
              >
                <WordArtIcon className="w-3.5 h-3.5 looma-icon shrink-0" />
                <span>WordArt</span>
                <CaretDown className="w-2.5 h-2.5 text-neutral-500 ml-0.5" />
              </button>
              {openMenu === 'wordArt' && (
                <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-72 text-xs space-y-2.5 animate-dropdown">
                  <div className="font-semibold text-neutral-700 border-b border-neutral-100 pb-1 text-[11px] flex items-center justify-between">
                    <span>Galería WordArt</span>
                    <span className="text-[10px] font-normal text-neutral-400">Vectorial SVG</span>
                  </div>
                  <input
                    type="text"
                    value={wordArtText}
                    onChange={(e) => setWordArtText(e.target.value)}
                    placeholder="Texto decorativo..."
                    className="w-full h-7 px-2 border border-neutral-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
                  />
                  <div className="flex flex-wrap gap-1">
                    {WORDCRAFT_WARPS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWordArtWarp(w.id)}
                        className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                          wordArtWarp === w.id
                            ? 'bg-[#2F6BFF]/12 border-[#2F6BFF] text-[#2F6BFF] font-semibold'
                            : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {WORDCRAFT_ART_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          executeCommand.insertWordArt(
                            wordArtText.trim() || 'Looma Docs',
                            st.id,
                            wordArtWarp
                          );
                          setOpenMenu(null);
                        }}
                        className="h-11 rounded-lg border border-neutral-200 hover:border-[#2F6BFF] hover:bg-neutral-50 flex items-center justify-center font-black text-xl transition-colors cursor-pointer"
                        title={st.label}
                      >
                        <span style={st.previewStyle}>A</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Letra capital */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('dropCap')}
                title="Insertar letra capital al inicio del párrafo"
                className={compactRowCls}
              >
                <DropCapIcon className="w-3.5 h-3.5 looma-icon shrink-0" />
                <span>Letra capital</span>
                <CaretDown className="w-2.5 h-2.5 text-neutral-500 ml-0.5" />
              </button>
              {openMenu === 'dropCap' && (
                <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-52 text-xs space-y-2 animate-dropdown">
                  <div className="font-semibold text-neutral-700 border-b border-neutral-100 pb-1 text-[11px]">
                    Letra capital
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-[11px] text-neutral-600">Inicial:</span>
                    <input
                      type="text"
                      maxLength={1}
                      value={dropCapChar}
                      onChange={(e) => setDropCapChar(e.target.value)}
                      className="w-10 h-7 text-center font-bold border border-neutral-300 rounded-lg uppercase focus:outline-none focus:border-[#2F6BFF]"
                    />
                  </div>
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        executeCommand.insertDropCap(dropCapChar, false);
                        setOpenMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#2F6BFF]/10 font-medium cursor-pointer"
                    >
                      En texto
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        executeCommand.insertDropCap(dropCapChar, true);
                        setOpenMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#2F6BFF]/10 font-medium cursor-pointer"
                    >
                      En margen
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Columna derecha compacta (solo iconos): Línea de firma, Fecha y hora, Objeto */}
          <div className="flex flex-col justify-center space-y-0.5 h-16">
            {/* Línea de firma */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('signature')}
                title="Insertar línea de firma"
                className={miniIconBtnCls}
              >
                <SignatureLineIcon className="w-3.5 h-3.5 looma-icon" />
              </button>
              {openMenu === 'signature' && (
                <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-60 text-xs space-y-2 animate-dropdown">
                  <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                    Línea de firma
                  </div>
                  <input
                    type="text"
                    value={sigName}
                    onChange={(e) => setSigName(e.target.value)}
                    placeholder="Firmante sugerido"
                    className="w-full h-7 px-2 border border-neutral-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
                  />
                  <input
                    type="text"
                    value={sigRole}
                    onChange={(e) => setSigRole(e.target.value)}
                    placeholder="Puesto o cargo"
                    className="w-full h-7 px-2 border border-neutral-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
                  />
                  <div className="flex justify-end space-x-1">
                    <button
                      type="button"
                      onClick={() => setOpenMenu(null)}
                      className="px-2 py-1 hover:bg-neutral-100 rounded-lg text-neutral-600 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        executeCommand.insertSignatureLine(
                          sigName.trim() || 'Firmante',
                          sigRole.trim() || 'Cargo'
                        );
                        setOpenMenu(null);
                      }}
                      className="px-3 py-1 looma-docs-gradient text-white rounded-lg font-medium cursor-pointer"
                    >
                      Insertar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Fecha y hora */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('dateTime')}
                title="Insertar fecha y hora"
                className={miniIconBtnCls}
              >
                <CalendarBlank className="w-3.5 h-3.5 looma-icon" />
              </button>
              {openMenu === 'dateTime' && (
                <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-52 text-xs animate-dropdown">
                  <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                    Formato de fecha y hora
                  </div>
                  {[
                    { id: 'full' as const, label: 'Fecha larga (25 de noviembre de 2026)' },
                    { id: 'short' as const, label: 'Fecha corta (25/11/2026)' },
                    { id: 'iso' as const, label: 'Estándar ISO (2026-11-25)' },
                    { id: 'time' as const, label: 'Hora actual (HH:MM)' },
                  ].map((dt) => (
                    <button
                      key={dt.id}
                      type="button"
                      onClick={() => {
                        executeCommand.insertDateTime(dt.id);
                        setOpenMenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 text-[11px] text-neutral-700 cursor-pointer"
                    >
                      {dt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Objeto */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('object')}
                title="Insertar objeto o texto desde archivo"
                className={miniIconBtnCls}
              >
                <ObjectEmbedIcon className="w-3.5 h-3.5 looma-icon" />
              </button>
              {openMenu === 'object' && (
                <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-52 text-xs animate-dropdown">
                  <button
                    type="button"
                    onClick={() => objectFileInputRef.current?.click()}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 font-medium text-neutral-800 cursor-pointer"
                  >
                    Insertar texto de archivo...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      executeCommand.insertSeparator(false);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#2F6BFF]/10 text-neutral-700 cursor-pointer"
                  >
                    Insertar línea separadora
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Texto</span>
      </div>
      </InstrumentGroup>

      {/* 8. SÍMBOLOS */}
      <InstrumentGroup id="ins-simbolos" label="Símbolos" icon={Omega} expandedWidth={118} priority={7}>
      <div className="flex flex-col justify-between items-center pl-1.5">
        <div className="flex items-center space-x-1 h-16">
          {/* Ecuación */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('equation')}
              title="Insertar ecuación matemática"
              className={bigBtnCls}
            >
              <Pi className="w-6 h-6 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight">
                <span>Ecuación</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'equation' && (
              <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2.5 z-50 w-64 text-xs space-y-1.5 animate-dropdown">
                <div className="font-semibold text-neutral-700 border-b border-neutral-100 pb-1 text-[11px]">
                  Ecuaciones integradas
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1">
                  {QUICK_EQUATIONS.map((eq) => (
                    <button
                      key={eq.name}
                      type="button"
                      onClick={() => {
                        executeCommand.insertEquation(eq.expr);
                        setOpenMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#2F6BFF]/10 flex flex-col cursor-pointer"
                    >
                      <span className="text-[10px] text-neutral-500">{eq.name}</span>
                      <span className="font-serif italic text-xs text-neutral-800">{eq.expr}</span>
                    </button>
                  ))}
                </div>
                <div className="pt-1.5 border-t border-neutral-100 flex space-x-1">
                  <input
                    type="text"
                    value={customEquation}
                    onChange={(e) => setCustomEquation(e.target.value)}
                    placeholder="Nueva ecuación..."
                    className="flex-1 h-7 px-2 border border-neutral-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (customEquation.trim()) {
                        executeCommand.insertEquation(customEquation.trim());
                        setCustomEquation('');
                        setOpenMenu(null);
                      }
                    }}
                    className="px-2.5 looma-docs-gradient text-white rounded-lg font-medium cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Símbolo */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('symbol')}
              title="Insertar símbolo o carácter especial"
              className={bigBtnCls}
            >
              <Omega className="w-6 h-6 looma-icon mb-0.5" />
              <div className="flex items-center text-[10px] leading-tight">
                <span>Símbolo</span>
                <CaretDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
              </div>
            </button>
            {openMenu === 'symbol' && (
              <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2.5 z-50 w-56 text-xs animate-dropdown">
                <div className="font-semibold text-neutral-700 mb-1.5 border-b border-neutral-100 pb-1 text-[11px]">
                  Símbolos frecuentes
                </div>
                <div className="grid grid-cols-4 gap-1 mb-2">
                  {QUICK_SYMBOLS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => {
                        executeCommand.insertSymbol(sym);
                        setOpenMenu(null);
                      }}
                      className="h-8 flex items-center justify-center rounded-lg hover:bg-[#2F6BFF]/10 hover:text-[#2F6BFF] text-sm font-medium transition-colors cursor-pointer"
                    >
                      {sym}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    setShowSymbolModal(true);
                  }}
                  className="w-full py-1.5 rounded-lg border border-neutral-200 hover:border-[#2F6BFF] hover:text-[#2F6BFF] font-medium text-[11px] text-center transition-colors cursor-pointer"
                >
                  Más símbolos...
                </button>
              </div>
            )}
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Símbolos</span>
      </div>
      </InstrumentGroup>

      {showSymbolModal && (
        <SymbolPickerModal
          onSelect={(sym: string) => executeCommand.insertSymbol(sym)}
          onClose={() => setShowSymbolModal(false)}
        />
      )}
    </div>
  );
};
