import React, { useEffect, useState } from 'react';
import {
  CaretDown as ChevronDown,
  Eraser,
  Sparkle as Sparkles,
  HighlighterCircle as Highlighter,
  ArrowSquareOut as ExternalLink,
  Check,
} from '@/shared/icons';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { fontDisplayName } from '@/modules/fonts/services/fontCheckService';
import { ColorPickerDropdown } from '@/shared/ui/ColorPickerDropdown';
import {
  FONT_SIZES,
  UNDERLINE_STYLES,
  TEXT_EFFECTS,
  HomeDialogType,
} from './constants';
import { useAvailableFonts } from '@/modules/fonts/hooks/useAvailableFonts';

interface FontGroupProps {
  openDropdown: string | null;
  toggleMenu: (name: string) => void;
  closeMenus: () => void;
  onApplyFontFamily: (label: string, family: string) => void;
  onApplyFontSize: (size: number) => void;
  onOpenDialog: (dialog: HomeDialogType) => void;
}

export const FontGroup: React.FC<FontGroupProps> = ({
  openDropdown,
  toggleMenu,
  closeMenus,
  onApplyFontFamily,
  onApplyFontSize,
  onOpenDialog,
}) => {
  const { formatting, setFormatting } = useDocumentStore();
  const { allFonts, systemFontCount } = useAvailableFonts();
  const [fontFilter, setFontFilter] = useState('');
  const [customSizeInput, setCustomSizeInput] = useState(String(formatting.fontSize));

  useEffect(() => {
    setCustomSizeInput(String(formatting.fontSize));
  }, [formatting.fontSize]);

  const filteredFonts = allFonts.filter(
    (f) =>
      f.label.toLowerCase().includes(fontFilter.toLowerCase()) ||
      fontDisplayName(f.label).toLowerCase().includes(fontFilter.toLowerCase()) ||
      f.family.toLowerCase().includes(fontFilter.toLowerCase()) ||
      f.category.toLowerCase().includes(fontFilter.toLowerCase())
  );

  return (
    <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative group">
      <div className="flex flex-col space-y-1">
        {/* Fila 1 */}
        <div className="flex items-center space-x-1">
          <div className="relative">
            <button
              onClick={() => toggleMenu('fontFamily')}
              title="Fuente (Ctrl+Mayús+F)"
              className="h-6 pl-2 pr-1.5 border border-neutral-300 hover:border-neutral-400 focus:border-[#2F6BFF] rounded bg-white text-xs w-36 flex items-center justify-between text-left cursor-pointer"
            >
              <span
                className="truncate"
                style={{ fontFamily: formatting.fontFamily.replace(' (Cuerpo)', '') }}
              >
                {fontDisplayName(formatting.fontFamily)}
              </span>
              <ChevronDown className="w-3 h-3 text-neutral-500 shrink-0 ml-1" />
            </button>

            {openDropdown === 'fontFamily' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-none z-50 w-72 max-h-96 flex flex-col animate-dropdown">
                <div className="p-2 border-b border-neutral-200 space-y-1.5">
                  <input
                    type="text"
                    value={fontFilter}
                    onChange={(e) => setFontFilter(e.target.value)}
                    placeholder={`Buscar entre ${allFonts.length} tipografías...`}
                    className="w-full h-7 px-2 text-xs border border-neutral-300 rounded focus:outline-none focus:border-[#2F6BFF]"
                    autoFocus
                  />
                  <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.1em] text-neutral-500">
                    <span>{filteredFonts.length} disponibles</span>
                    {systemFontCount > 0 && <span>+{systemFontCount} del equipo</span>}
                  </div>
                </div>
                <div className="overflow-y-auto py-1 max-h-72">
                  {filteredFonts.length === 0 ? (
                    <div className="px-3 py-4 text-center font-mono text-[10px] uppercase text-neutral-500">
                      Sin fuentes coincidentes
                    </div>
                  ) : (
                    filteredFonts.map((f, idx) => {
                      const prevCategory = idx > 0 ? filteredFonts[idx - 1].category : null;
                      const showCategory = f.category !== prevCategory;
                      const isSelected =
                        formatting.fontFamily === f.label || formatting.fontFamily === f.family;
                      return (
                        <React.Fragment key={`${f.category}-${f.label}`}>
                          {showCategory && (
                            <div className="px-3 pt-2 pb-1 font-mono text-[9px] uppercase tracking-[0.12em] text-neutral-400 border-t border-neutral-200/60 first:border-t-0">
                              {f.category}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onApplyFontFamily(f.label, f.family);
                              setFontFilter('');
                            }}
                            className={`w-full text-left px-3 py-1.5 hover:bg-sky-50 flex items-center justify-between gap-2 cursor-pointer ${
                              isSelected ? 'bg-sky-50/90 text-[#2F6BFF] font-semibold' : 'text-neutral-800'
                            }`}
                          >
                            <span className="text-[13.5px] truncate" style={{ fontFamily: f.family }}>
                              {fontDisplayName(f.label)}
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              {f.source === 'system' && (
                                <span className="font-mono text-[8px] uppercase tracking-[0.08em] opacity-55">
                                  PC
                                </span>
                              )}
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#2F6BFF] shrink-0" />}
                            </span>
                          </button>
                        </React.Fragment>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="relative flex items-center">
            <div className="flex items-center h-6 border border-neutral-300 hover:border-neutral-400 rounded bg-white overflow-hidden">
              <input
                type="text"
                value={customSizeInput}
                onChange={(e) => setCustomSizeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const parsed = parseInt(customSizeInput, 10);
                    if (!isNaN(parsed)) onApplyFontSize(parsed);
                  }
                }}
                onBlur={() => {
                  const parsed = parseInt(customSizeInput, 10);
                  if (!isNaN(parsed) && parsed !== formatting.fontSize) {
                    onApplyFontSize(parsed);
                  } else {
                    setCustomSizeInput(String(formatting.fontSize));
                  }
                }}
                className="w-8 h-full text-center text-xs focus:outline-none bg-transparent"
                title="Tamaño de fuente"
              />
              <button
                onClick={() => toggleMenu('fontSize')}
                title="Desplegar lista de tamaños"
                className="h-full px-1 hover:bg-neutral-100 text-neutral-500 flex items-center cursor-pointer"
              >
                <ChevronDown className="w-2.5 h-2.5" />
              </button>
            </div>

            {openDropdown === 'fontSize' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-16 max-h-64 overflow-y-auto animate-dropdown">
                {FONT_SIZES.map((sz) => (
                  <button
                    key={sz}
                    onClick={() => onApplyFontSize(sz)}
                    className={`w-full text-center py-1 hover:bg-sky-50 text-xs cursor-pointer ${
                      formatting.fontSize === sz
                        ? 'bg-sky-50 text-[#2F6BFF] font-bold'
                        : 'text-neutral-800'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => {
              const next = Math.min(96, formatting.fontSize + 2);
              setFormatting({ fontSize: next });
              executeCommand.sizeAdd();
            }}
            title="Aumentar tamaño de fuente (Ctrl+>)"
            className="p-1 hover:bg-neutral-200/70 rounded text-neutral-700 font-semibold text-xs flex items-center cursor-pointer"
          >
            <span className="text-xs font-bold leading-none">A</span>
            <span className="text-[9px] -translate-y-1 font-bold text-[#2F6BFF]">▲</span>
          </button>

          <button
            onClick={() => {
              const next = Math.max(6, formatting.fontSize - 2);
              setFormatting({ fontSize: next });
              executeCommand.sizeMinus();
            }}
            title="Disminuir tamaño de fuente (Ctrl+<)"
            className="p-1 hover:bg-neutral-200/70 rounded text-neutral-700 text-xs flex items-center cursor-pointer"
          >
            <span className="text-xs font-normal leading-none">A</span>
            <span className="text-[8px] translate-y-0.5 text-[#2F6BFF]">▼</span>
          </button>

          <div className="relative">
            <button
              onClick={() => toggleMenu('changeCase')}
              title="Cambiar mayúsculas y minúsculas"
              className="p-1 hover:bg-neutral-200/70 rounded text-neutral-700 flex items-center space-x-0.5 text-xs font-medium cursor-pointer"
            >
              <span>Aa</span>
              <ChevronDown className="w-2.5 h-2.5 text-neutral-500" />
            </button>
            {openDropdown === 'changeCase' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-52 text-xs animate-dropdown">
                {[
                  { id: 'sentence', label: 'Tipo oración.' },
                  { id: 'lower', label: 'minúsculas' },
                  { id: 'upper', label: 'MAYÚSCULAS', cls: 'uppercase font-medium' },
                  { id: 'capitalize', label: 'Poner En Mayúsculas Cada Palabra' },
                  { id: 'toggle', label: 'aLTERNAR mAYÚS/mINÚS' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      executeCommand.changeCase(
                        opt.id as 'sentence' | 'lower' | 'upper' | 'capitalize' | 'toggle'
                      );
                      closeMenus();
                    }}
                    className={`w-full text-left px-3 py-1.5 hover:bg-sky-50 cursor-pointer ${opt.cls || ''}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setFormatting({
                bold: false,
                italic: false,
                underline: false,
                strike: false,
                superscript: false,
                subscript: false,
                color: '#000000',
                highlight: 'transparent',
                fontSize: 12,
                fontFamily: 'Aptos (Cuerpo)',
                titleLevel: null,
              });
              executeCommand.clearFormat();
            }}
            title="Borrar todo el formato"
            className="p-1 hover:bg-neutral-200/70 rounded text-neutral-600 flex items-center cursor-pointer"
          >
            <span className="text-xs font-bold text-neutral-800">A</span>
            <Eraser className="w-3 h-3 looma-icon -ml-1 -mb-1" />
          </button>
        </div>

        {/* Fila 2 */}
        <div className="flex items-center space-x-0.5 relative">
          <button
            onClick={() => {
              setFormatting({ bold: !formatting.bold });
              executeCommand.bold();
            }}
            title="Negrita (Ctrl+N)"
            className={`w-6 h-6 flex items-center justify-center rounded transition-colors cursor-pointer ${
              formatting.bold
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] font-bold border border-[#2F6BFF]/40'
                : 'hover:bg-neutral-200/70 text-neutral-800 font-bold'
            }`}
          >
            <span className="text-xs font-black">N</span>
          </button>

          <button
            onClick={() => {
              setFormatting({ italic: !formatting.italic });
              executeCommand.italic();
            }}
            title="Cursiva (Ctrl+K)"
            className={`w-6 h-6 flex items-center justify-center rounded transition-colors cursor-pointer ${
              formatting.italic
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] border border-[#2F6BFF]/40'
                : 'hover:bg-neutral-200/70 text-neutral-800'
            }`}
          >
            <span className="text-xs italic font-serif font-bold">K</span>
          </button>

          <div className="relative flex items-center">
            <button
              onClick={() => {
                const next = !formatting.underline;
                setFormatting({ underline: next });
                executeCommand.underline(next ? (formatting.underlineStyle as any) || 'solid' : 'none');
              }}
              title="Subrayado (Ctrl+S)"
              className={`h-6 px-1.5 flex items-center justify-center rounded-l transition-colors cursor-pointer ${
                formatting.underline
                  ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] border border-[#2F6BFF]/40'
                  : 'hover:bg-neutral-200/70 text-neutral-800'
              }`}
            >
              <span className="text-xs underline font-semibold">S</span>
            </button>
            <button
              onClick={() => toggleMenu('underlineStyle')}
              title="Estilos de subrayado"
              className="h-6 px-0.5 hover:bg-neutral-200/70 rounded-r text-neutral-500 cursor-pointer"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>

            {openDropdown === 'underlineStyle' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-52 text-xs animate-dropdown">
                <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                  Estilo de subrayado
                </div>
                {UNDERLINE_STYLES.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      setFormatting({
                        underline: u.id !== 'none',
                        underlineStyle: u.id === 'none' ? undefined : u.id,
                      });
                      executeCommand.underline(u.id);
                      closeMenus();
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-sky-50 flex flex-col space-y-1 cursor-pointer"
                  >
                    <span className="text-[11px] text-neutral-700">{u.label}</span>
                    {u.id !== 'none' && <div className={`w-full h-1 ${u.previewClass}`} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setFormatting({ strike: !formatting.strike });
              executeCommand.strikeout();
            }}
            title="Tachado"
            className={`w-6 h-6 flex items-center justify-center rounded transition-colors cursor-pointer ${
              formatting.strike
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] border border-[#2F6BFF]/40'
                : 'hover:bg-neutral-200/70 text-neutral-800'
            }`}
          >
            <span className="text-[11px] line-through font-medium">ab</span>
          </button>

          <button
            onClick={() => {
              setFormatting({ subscript: !formatting.subscript, superscript: false });
              executeCommand.subscript();
            }}
            title="Subíndice (Ctrl+=)"
            className={`w-6 h-6 flex items-center justify-center rounded transition-colors cursor-pointer ${
              formatting.subscript
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] border border-[#2F6BFF]/40'
                : 'hover:bg-neutral-200/70 text-neutral-800'
            }`}
          >
            <span className="text-xs font-serif">x</span>
            <span className="text-[9px] translate-y-1">2</span>
          </button>

          <button
            onClick={() => {
              setFormatting({ superscript: !formatting.superscript, subscript: false });
              executeCommand.superscript();
            }}
            title="Superíndice (Ctrl+Mayús++)"
            className={`w-6 h-6 flex items-center justify-center rounded transition-colors cursor-pointer ${
              formatting.superscript
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] border border-[#2F6BFF]/40'
                : 'hover:bg-neutral-200/70 text-neutral-800'
            }`}
          >
            <span className="text-xs font-serif">x</span>
            <span className="text-[9px] -translate-y-1">2</span>
          </button>

          <div className="relative">
            <button
              onClick={() => toggleMenu('textEffects')}
              title="Efectos de texto y tipografía"
              className="p-1 hover:bg-neutral-200/70 rounded text-[#2F6BFF] flex items-center space-x-0.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 looma-icon" />
              <ChevronDown className="w-2 h-2 text-neutral-500" />
            </button>

            {openDropdown === 'textEffects' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-2 z-50 w-56 text-xs animate-dropdown">
                <div className="font-semibold text-neutral-700 mb-1.5 border-b border-neutral-100 pb-1 text-[11px]">
                  Efectos de texto y tipografía
                </div>
                <div className="space-y-1">
                  {TEXT_EFFECTS.map((ef) => (
                    <button
                      key={ef.id}
                      onClick={() => {
                        executeCommand.applyTextEffect(ef.id as any);
                        closeMenus();
                      }}
                      className="w-full text-left px-2.5 py-1.5 hover:bg-sky-50 rounded flex items-center justify-between cursor-pointer"
                    >
                      <span className="text-sm" style={ef.sampleStyle}>
                        A
                      </span>
                      <span className="text-neutral-700 text-[11px]">{ef.name}</span>
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      executeCommand.applyTextEffect('clear');
                      closeMenus();
                    }}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-rose-50 text-rose-600 rounded border-t border-neutral-100 mt-1 text-[11px] cursor-pointer"
                  >
                    Borrar efectos de texto
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="relative flex items-center">
            <button
              onClick={() => {
                const nextColor = formatting.highlight === '#ffff00' ? 'transparent' : '#ffff00';
                setFormatting({ highlight: nextColor });
                executeCommand.highlight(nextColor);
              }}
              title="Color de resaltado del texto"
              className="p-1 hover:bg-neutral-200/70 rounded-l flex flex-col items-center justify-center cursor-pointer"
            >
              <Highlighter className="w-3 h-3 looma-icon" />
              <span
                className="w-3.5 h-1 border border-neutral-300 mt-0.5 rounded-2xs"
                style={{
                  backgroundColor:
                    formatting.highlight === 'transparent' ? '#ffff00' : formatting.highlight,
                }}
              />
            </button>
            <button
              onClick={() => toggleMenu('highlightColor')}
              title="Elegir color de resaltado"
              className="p-0.5 hover:bg-neutral-200/70 rounded-r text-neutral-500 cursor-pointer"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>
            {openDropdown === 'highlightColor' && (
              <ColorPickerDropdown
                title="Color de resaltado"
                currentColor={formatting.highlight}
                allowTransparent={true}
                onSelectColor={(color) => {
                  setFormatting({ highlight: color });
                  executeCommand.highlight(color);
                }}
                onClose={closeMenus}
              />
            )}
          </div>

          <div className="relative flex items-center">
            <button
              onClick={() => executeCommand.color(formatting.color || '#c00000')}
              title="Color de fuente"
              className="p-1 hover:bg-neutral-200/70 rounded-l flex flex-col items-center justify-center cursor-pointer"
            >
              <span className="text-xs font-bold leading-none text-neutral-900">A</span>
              <span
                className="w-3.5 h-1 rounded-2xs mt-0.5"
                style={{ backgroundColor: formatting.color || '#c00000' }}
              />
            </button>
            <button
              onClick={() => toggleMenu('fontColor')}
              title="Elegir color de fuente"
              className="p-0.5 hover:bg-neutral-200/70 rounded-r text-neutral-500 cursor-pointer"
            >
              <ChevronDown className="w-2.5 h-2.5" />
            </button>
            {openDropdown === 'fontColor' && (
              <ColorPickerDropdown
                title="Color de fuente"
                currentColor={formatting.color}
                onSelectColor={(color) => {
                  setFormatting({ color });
                  executeCommand.color(color);
                }}
                onClose={closeMenus}
              />
            )}
          </div>
        </div>
      </div>

      <div className="w-full flex items-center justify-between px-1">
        <span className="text-[10px] text-neutral-500 font-normal">Fuente</span>
        <button
          onClick={() => onOpenDialog('font')}
          title="Configuración avanzada de Fuente (Ctrl+D)"
          className="p-0.5 hover:bg-neutral-200 rounded text-neutral-400 hover:text-neutral-700 cursor-pointer"
        >
          <ExternalLink className="w-2.5 h-2.5" />
        </button>
      </div>
    </div>
  );
};
