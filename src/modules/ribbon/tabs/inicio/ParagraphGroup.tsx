import React from 'react';
import {
  TextAlignLeft as AlignLeft,
  TextAlignCenter as AlignCenter,
  TextAlignRight as AlignRight,
  TextAlignJustify as AlignJustify,
  ListBullets as List,
  ListNumbers as ListOrdered,
  TextIndent as Indent,
  TextOutdent as Outdent,
  CaretDown as ChevronDown,
  SquaresFour as Grid2X2,
  Paragraph as Pilcrow,
  ArrowsDownUp as ArrowUpDown,
  TreeStructure as ListTree,
  ArrowSquareOut as ExternalLink,
  Check,
} from '@/shared/icons';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { ColorPickerDropdown } from '@/shared/ui/ColorPickerDropdown';
import { HomeDialogType } from './constants';

interface ParagraphGroupProps {
  openDropdown: string | null;
  toggleMenu: (name: string) => void;
  closeMenus: () => void;
  onOpenDialog: (dialog: HomeDialogType) => void;
}

export const ParagraphGroup: React.FC<ParagraphGroupProps> = ({
  openDropdown,
  toggleMenu,
  closeMenus,
  onOpenDialog,
}) => {
  const { formatting, setFormatting } = useDocumentStore();

  const activeBtn = 'bg-[#2F6BFF]/12 text-[#2F6BFF] font-bold border border-[#2F6BFF]/40';
  const idleBtn = 'hover:bg-neutral-200/70 text-neutral-700';

  return (
    <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative group">
      <div className="flex flex-col space-y-1">
        {/* Fila 1 */}
        <div className="flex items-center space-x-0.5">
          <div className="relative flex items-center">
            <button
              onClick={() => {
                const next = formatting.listType === 'bullet' ? 'none' : 'bullet';
                setFormatting({ listType: next, listStyle: 'disc' });
                executeCommand.list(next, 'disc');
              }}
              title="Viñetas"
              className={`p-1 rounded-l cursor-pointer ${
                formatting.listType === 'bullet' ? 'bg-[#2F6BFF]/12 text-[#2F6BFF]' : idleBtn
              }`}
            >
              <List className="w-3.5 h-3.5 looma-icon" />
            </button>
            <button
              onClick={() => toggleMenu('bulletLibrary')}
              title="Biblioteca de viñetas"
              className="p-0.5 hover:bg-neutral-200/70 rounded-r text-neutral-500 cursor-pointer"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>

            {openDropdown === 'bulletLibrary' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2 z-50 w-52 text-xs animate-dropdown">
                <div className="font-semibold text-neutral-700 mb-1.5 border-b border-neutral-100 pb-1 text-[11px]">
                  Biblioteca de viñetas
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { style: 'disc', symbol: '●', label: 'Círculo sólido' },
                    { style: 'circle', symbol: '○', label: 'Círculo hueco' },
                    { style: 'square', symbol: '■', label: 'Cuadrado' },
                    { style: 'checkbox', symbol: '☑', label: 'Casilla' },
                  ].map((b) => (
                    <button
                      key={b.style}
                      onClick={() => {
                        setFormatting({ listType: 'bullet', listStyle: b.style });
                        executeCommand.list('bullet', b.style as any);
                        closeMenus();
                      }}
                      className="p-2 border border-neutral-200 hover:border-[#2F6BFF] hover:bg-sky-50 rounded flex items-center space-x-2 cursor-pointer"
                    >
                      <span className="text-sm font-bold text-[#2F6BFF]">{b.symbol}</span>
                      <span className="text-[10px] text-neutral-700 truncate">{b.label}</span>
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    setFormatting({ listType: 'none', listStyle: undefined });
                    executeCommand.list('none');
                    closeMenus();
                  }}
                  className="mt-1.5 w-full text-left px-2 py-1 hover:bg-neutral-100 rounded text-neutral-600 border-t border-neutral-100 text-[11px] cursor-pointer"
                >
                  Ninguna
                </button>
              </div>
            )}
          </div>

          <div className="relative flex items-center">
            <button
              onClick={() => {
                const next = formatting.listType === 'ordered' ? 'none' : 'ordered';
                setFormatting({ listType: next, listStyle: 'decimal' });
                executeCommand.list(next, 'decimal');
              }}
              title="Numeración"
              className={`p-1 rounded-l cursor-pointer ${
                formatting.listType === 'ordered' ? 'bg-[#2F6BFF]/12 text-[#2F6BFF]' : idleBtn
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5 looma-icon" />
            </button>
            <button
              onClick={() => toggleMenu('numberLibrary')}
              title="Biblioteca de numeración"
              className="p-0.5 hover:bg-neutral-200/70 rounded-r text-neutral-500 cursor-pointer"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>

            {openDropdown === 'numberLibrary' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2 z-50 w-52 text-xs animate-dropdown">
                <div className="font-semibold text-neutral-700 mb-1.5 border-b border-neutral-100 pb-1 text-[11px]">
                  Biblioteca de numeración
                </div>
                <div className="space-y-1">
                  <button
                    onClick={() => {
                      setFormatting({ listType: 'ordered', listStyle: 'decimal' });
                      executeCommand.list('ordered', 'decimal');
                      closeMenus();
                    }}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-sky-50 rounded flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-semibold text-[#2F6BFF]">1. 2. 3.</span>
                    <span className="text-[11px] text-neutral-600">Números arábigos</span>
                  </button>
                  <button
                    onClick={() => {
                      executeCommand.insertSymbol('I. Primer punto\nII. Segundo punto\nIII. Tercer punto');
                      closeMenus();
                    }}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-sky-50 rounded flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-semibold text-[#2F6BFF]">I. II. III.</span>
                    <span className="text-[11px] text-neutral-600">Números romanos</span>
                  </button>
                  <button
                    onClick={() => {
                      executeCommand.insertSymbol('a) Primer inciso\nb) Segundo inciso\nc) Tercer inciso');
                      closeMenus();
                    }}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-sky-50 rounded flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-semibold text-[#2F6BFF]">a) b) c)</span>
                    <span className="text-[11px] text-neutral-600">Letras minúsculas</span>
                  </button>
                  <button
                    onClick={() => {
                      setFormatting({ listType: 'none', listStyle: undefined });
                      executeCommand.list('none');
                      closeMenus();
                    }}
                    className="w-full text-left px-2.5 py-1 hover:bg-neutral-100 rounded text-neutral-600 border-t border-neutral-100 text-[11px] cursor-pointer"
                  >
                    Ninguna
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => toggleMenu('multilevelList')}
              title="Lista multinivel"
              className="p-1 hover:bg-neutral-200/70 rounded text-neutral-700 flex items-center cursor-pointer"
            >
              <ListTree className="w-3.5 h-3.5 looma-icon" />
              <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
            </button>
            {openDropdown === 'multilevelList' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2 z-50 w-56 text-xs animate-dropdown">
                <div className="font-semibold text-neutral-700 mb-1.5 border-b border-neutral-100 pb-1 text-[11px]">
                  Lista multinivel
                </div>
                <button
                  onClick={() => {
                    executeCommand.insertSymbol(
                      '1. Nivel principal\n\t1.1. Subnivel secundario\n\t\t1.1.1. Subnivel terciario\n2. Segundo nivel principal'
                    );
                    closeMenus();
                  }}
                  className="w-full text-left p-2 hover:bg-sky-50 rounded border border-neutral-200 mb-1 cursor-pointer"
                >
                  <div className="font-semibold text-[#2F6BFF] text-[11px]">
                    Esquema numérico (1 / 1.1 / 1.1.1)
                  </div>
                  <div className="text-[10px] text-neutral-500">Jerarquía técnica y académica</div>
                </button>
                <button
                  onClick={() => {
                    executeCommand.insertSymbol(
                      '• Tema principal\n\t○ Subtema A\n\t\t▪ Detalle 1\n• Segundo tema'
                    );
                    closeMenus();
                  }}
                  className="w-full text-left p-2 hover:bg-sky-50 rounded border border-neutral-200 cursor-pointer"
                >
                  <div className="font-semibold text-[#2F6BFF] text-[11px]">
                    Viñetas jerárquicas (• / ○ / ▪)
                  </div>
                  <div className="text-[10px] text-neutral-500">Esquema de puntos anidados</div>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => executeCommand.outdent()}
            title="Disminuir sangría"
            className="p-1 hover:bg-neutral-200/70 rounded text-neutral-700 cursor-pointer"
          >
            <Outdent className="w-3.5 h-3.5 looma-icon" />
          </button>

          <button
            onClick={() => executeCommand.indent()}
            title="Aumentar sangría (Tab)"
            className="p-1 hover:bg-neutral-200/70 rounded text-neutral-700 cursor-pointer"
          >
            <Indent className="w-3.5 h-3.5 looma-icon" />
          </button>

          <div className="relative">
            <button
              onClick={() => toggleMenu('sortParagraphs')}
              title="Ordenar párrafos alfabéticamente"
              className="p-1 hover:bg-neutral-200/70 rounded text-neutral-700 flex items-center cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 looma-icon" />
            </button>
            {openDropdown === 'sortParagraphs' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-48 text-xs animate-dropdown">
                <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                  Ordenar texto
                </div>
                <button
                  onClick={() => {
                    executeCommand.sortParagraphs('asc');
                    closeMenus();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-50 flex items-center justify-between cursor-pointer"
                >
                  <span>Ascendente (A → Z)</span>
                  <span className="text-[#2F6BFF] font-bold">↑</span>
                </button>
                <button
                  onClick={() => {
                    executeCommand.sortParagraphs('desc');
                    closeMenus();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-50 flex items-center justify-between cursor-pointer"
                >
                  <span>Descendente (Z → A)</span>
                  <span className="text-[#2F6BFF] font-bold">↓</span>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => executeCommand.toggleFormattingMarks()}
            title="Mostrar todo (¶) — Muestra u oculta marcas de párrafo y espacios"
            className={`p-1 rounded transition-colors cursor-pointer ${
              formatting.showFormattingMarks ? activeBtn : idleBtn
            }`}
          >
            <Pilcrow className="w-3.5 h-3.5 looma-icon" />
          </button>
        </div>

        {/* Fila 2 */}
        <div className="flex items-center space-x-0.5 relative">
          <button
            onClick={() => {
              setFormatting({ alignment: 'left' });
              executeCommand.alignment('left');
            }}
            title="Alinear a la izquierda (Ctrl+Q)"
            className={`p-1 rounded cursor-pointer ${formatting.alignment === 'left' ? activeBtn : idleBtn}`}
          >
            <AlignLeft className="w-3.5 h-3.5 looma-icon" />
          </button>

          <button
            onClick={() => {
              setFormatting({ alignment: 'center' });
              executeCommand.alignment('center');
            }}
            title="Centrar (Ctrl+T)"
            className={`p-1 rounded cursor-pointer ${formatting.alignment === 'center' ? activeBtn : idleBtn}`}
          >
            <AlignCenter className="w-3.5 h-3.5 looma-icon" />
          </button>

          <button
            onClick={() => {
              setFormatting({ alignment: 'right' });
              executeCommand.alignment('right');
            }}
            title="Alinear a la derecha (Ctrl+D)"
            className={`p-1 rounded cursor-pointer ${formatting.alignment === 'right' ? activeBtn : idleBtn}`}
          >
            <AlignRight className="w-3.5 h-3.5 looma-icon" />
          </button>

          <button
            onClick={() => {
              setFormatting({ alignment: 'justify' });
              executeCommand.alignment('justify');
            }}
            title="Justificar (Ctrl+J)"
            className={`p-1 rounded cursor-pointer ${formatting.alignment === 'justify' ? activeBtn : idleBtn}`}
          >
            <AlignJustify className="w-3.5 h-3.5 looma-icon" />
          </button>

          <div className="relative flex items-center">
            <button
              onClick={() => toggleMenu('lineSpacing')}
              title="Espaciado entre líneas y párrafos"
              className="flex items-center p-1 hover:bg-neutral-200/70 rounded text-neutral-700 cursor-pointer"
            >
              <ArrowUpDown className="w-3 h-3 looma-icon" />
              <ChevronDown className="w-2.5 h-2.5 text-neutral-500 ml-0.5" />
            </button>
            {openDropdown === 'lineSpacing' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-56 text-xs animate-dropdown">
                {[1.0, 1.15, 1.5, 2.0, 2.5, 3.0].map((spacing) => (
                  <button
                    key={spacing}
                    onClick={() => {
                      setFormatting({ lineSpacing: spacing });
                      executeCommand.lineSpacing(spacing);
                      closeMenus();
                    }}
                    className={`w-full text-left px-3 py-1 hover:bg-sky-50 flex items-center justify-between cursor-pointer ${
                      formatting.lineSpacing === spacing
                        ? 'font-bold text-[#2F6BFF] bg-sky-50/70'
                        : 'text-neutral-700'
                    }`}
                  >
                    <span>{spacing.toFixed(2)}</span>
                    {formatting.lineSpacing === spacing && <Check className="w-3.5 h-3.5 text-[#2F6BFF]" />}
                  </button>
                ))}
                <div className="border-t border-neutral-200 mt-1 pt-1">
                  <button
                    onClick={() => {
                      const next = formatting.spacingBefore > 0 ? 0 : 12;
                      setFormatting({ spacingBefore: next });
                      executeCommand.spacingBefore(next);
                      closeMenus();
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-sky-50 text-neutral-700 cursor-pointer"
                  >
                    {formatting.spacingBefore > 0
                      ? 'Quitar espacio antes del párrafo'
                      : 'Agregar espacio antes del párrafo'}
                  </button>
                  <button
                    onClick={() => {
                      const next = formatting.spacingAfter > 0 ? 0 : 12;
                      setFormatting({ spacingAfter: next });
                      executeCommand.spacingAfter(next);
                      closeMenus();
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-sky-50 text-neutral-700 cursor-pointer"
                  >
                    {formatting.spacingAfter > 0
                      ? 'Quitar espacio después del párrafo'
                      : 'Agregar espacio después del párrafo'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="relative flex items-center">
            <button
              onClick={() => executeCommand.applyParagraphShading('#dbe5f1')}
              title="Sombreado de párrafo"
              className="p-1 hover:bg-neutral-200/70 rounded-l text-neutral-700 flex items-center cursor-pointer"
            >
              <div className="w-3.5 h-3.5 bg-sky-100 border border-neutral-400 rounded-2xs" />
            </button>
            <button
              onClick={() => toggleMenu('shadingColor')}
              title="Colores de sombreado"
              className="p-0.5 hover:bg-neutral-200/70 rounded-r text-neutral-500 cursor-pointer"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>
            {openDropdown === 'shadingColor' && (
              <ColorPickerDropdown
                title="Sombreado de párrafo"
                currentColor={formatting.highlight}
                allowTransparent={true}
                onSelectColor={(color) => executeCommand.applyParagraphShading(color)}
                onClose={closeMenus}
              />
            )}
          </div>

          <div className="relative flex items-center">
            <button
              onClick={() => executeCommand.applyParagraphBorder('bottom')}
              title="Bordes"
              className="p-1 hover:bg-neutral-200/70 rounded-l text-neutral-700 flex items-center cursor-pointer"
            >
              <Grid2X2 className="w-3.5 h-3.5 looma-icon" />
            </button>
            <button
              onClick={() => toggleMenu('bordersMenu')}
              title="Opciones de bordes"
              className="p-0.5 hover:bg-neutral-200/70 rounded-r text-neutral-500 cursor-pointer"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>

            {openDropdown === 'bordersMenu' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-52 text-xs animate-dropdown">
                <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                  Bordes de párrafo y tabla
                </div>
                {[
                  { id: 'bottom', label: 'Borde inferior' },
                  { id: 'top', label: 'Borde superior' },
                  { id: 'all', label: 'Todos los bordes (Tabla)' },
                  { id: 'external', label: 'Bordes externos' },
                  { id: 'internal', label: 'Bordes internos' },
                  { id: 'dashed', label: 'Borde punteado' },
                  { id: 'empty', label: 'Sin borde' },
                  { id: 'horizontal', label: 'Línea horizontal divisoria' },
                ].map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      executeCommand.applyParagraphBorder(b.id as any);
                      closeMenus();
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-sky-50 text-neutral-800 cursor-pointer"
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="w-full flex items-center justify-between px-1">
        <span className="text-[10px] text-neutral-500 font-normal">Párrafo</span>
        <button
          onClick={() => onOpenDialog('paragraph')}
          title="Configuración avanzada de Párrafo"
          className="p-0.5 hover:bg-neutral-200 rounded text-neutral-400 hover:text-neutral-700 cursor-pointer"
        >
          <ExternalLink className="w-2.5 h-2.5" />
        </button>
      </div>
    </div>
  );
};
