import React from 'react';
import { fontDisplayName } from '@/modules/fonts/services/fontCheckService';
import { ClipboardText as Clipboard, FileText, TextAa, Paragraph, Swatches } from '@/shared/icons';
import { ModalShell } from '@/shared/ui/ModalShell';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import {
  FONT_SIZES,
  QUICK_STYLES,
  QuickStylePreset,
  HomeDialogType,
} from './constants';
import { useAvailableFonts } from '@/modules/fonts/hooks/useAvailableFonts';

interface HomeDialogsProps {
  activeDialog: HomeDialogType;
  onClose: () => void;
  onApplyFontFamily: (label: string, family: string) => void;
  onApplyFontSize: (size: number) => void;
  onApplyStylePreset: (preset: QuickStylePreset) => void;
}

export const HomeDialogs: React.FC<HomeDialogsProps> = ({
  activeDialog,
  onClose,
  onApplyFontFamily,
  onApplyFontSize,
  onApplyStylePreset,
}) => {
  const { formatting, setFormatting } = useDocumentStore();
  const { allFonts } = useAvailableFonts();

  if (!activeDialog) return null;

  const dialogMeta = {
    font: {
      title: 'Fuente',
      subtitle: 'Configuración tipográfica y efectos de texto',
      icon: <TextAa weight="duotone" className="w-4 h-4" />,
    },
    paragraph: {
      title: 'Párrafo',
      subtitle: 'Alineación, sangría y espaciado entre líneas',
      icon: <Paragraph weight="duotone" className="w-4 h-4" />,
    },
    clipboard: {
      title: 'Portapapeles',
      subtitle: 'Opciones rápidas de pegado de Looma Docs',
      icon: <Clipboard weight="duotone" className="w-4 h-4" />,
    },
    styles: {
      title: 'Inspector de Estilos',
      subtitle: 'Jerarquías editoriales preconfiguradas',
      icon: <Swatches weight="duotone" className="w-4 h-4" />,
    },
  }[activeDialog];

  return (
    <ModalShell
      title={dialogMeta.title}
      subtitle={dialogMeta.subtitle}
      icon={dialogMeta.icon}
      widthClass="max-w-md"
      onClose={onClose}
      footer={
        <div className="w-full flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 looma-docs-gradient hover:brightness-110 text-white rounded-lg font-semibold transition-all cursor-pointer"
          >
            Aceptar
          </button>
        </div>
      }
    >
      {activeDialog === 'font' && (
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Fuente:</label>
              <select
                value={formatting.fontFamily}
                onChange={(e) => {
                  const f = allFonts.find(
                    (item) => item.label === e.target.value || item.family === e.target.value
                  );
                  if (f) onApplyFontFamily(f.label, f.family);
                }}
                className="w-full h-8 border border-slate-300 rounded-lg px-2 bg-white"
              >
                {allFonts.map((f) => (
                  <option key={`${f.category}-${f.label}`} value={f.label}>
                    {fontDisplayName(f.label)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Tamaño (pt):</label>
              <select
                value={formatting.fontSize}
                onChange={(e) => onApplyFontSize(Number(e.target.value))}
                className="w-full h-8 border border-slate-300 rounded-lg px-2 bg-white"
              >
                {FONT_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s} pt
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-600 mb-1.5">Efectos:</label>
            <div className="grid grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
              {[
                {
                  label: 'Negrita',
                  checked: formatting.bold,
                  toggle: () => {
                    setFormatting({ bold: !formatting.bold });
                    executeCommand.bold();
                  },
                },
                {
                  label: 'Cursiva',
                  checked: formatting.italic,
                  toggle: () => {
                    setFormatting({ italic: !formatting.italic });
                    executeCommand.italic();
                  },
                },
                {
                  label: 'Tachado',
                  checked: formatting.strike,
                  toggle: () => {
                    setFormatting({ strike: !formatting.strike });
                    executeCommand.strikeout();
                  },
                },
                {
                  label: 'Subrayado',
                  checked: formatting.underline,
                  toggle: () => {
                    setFormatting({ underline: !formatting.underline });
                    executeCommand.underline();
                  },
                },
                {
                  label: 'Superíndice',
                  checked: formatting.superscript,
                  toggle: () => {
                    setFormatting({ superscript: !formatting.superscript, subscript: false });
                    executeCommand.superscript();
                  },
                },
                {
                  label: 'Subíndice',
                  checked: formatting.subscript,
                  toggle: () => {
                    setFormatting({ subscript: !formatting.subscript, superscript: false });
                    executeCommand.subscript();
                  },
                },
              ].map((fx) => (
                <label key={fx.label} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fx.checked}
                    onChange={fx.toggle}
                    className="accent-[#2F6BFF] rounded"
                  />
                  <span>{fx.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="looma-paper-preview border border-slate-200 rounded-xl p-4 bg-white text-center">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
              Vista previa en hoja
            </div>
            <div
              style={{
                fontFamily: formatting.fontFamily.replace(' (Cuerpo)', ''),
                fontSize: `${Math.min(24, formatting.fontSize)}px`,
                fontWeight: formatting.bold ? 'bold' : 'normal',
                fontStyle: formatting.italic ? 'italic' : 'normal',
                textDecoration: `${formatting.underline ? 'underline ' : ''}${
                  formatting.strike ? 'line-through' : ''
                }`,
                color: formatting.color,
              }}
            >
              Texto de muestra de Looma Docs
            </div>
          </div>
        </div>
      )}

      {activeDialog === 'paragraph' && (
        <div className="p-5 space-y-4">
          <div>
            <label className="block font-medium text-slate-600 mb-1">Alineación general:</label>
            <select
              value={formatting.alignment}
              onChange={(e) => {
                const align = e.target.value as 'left' | 'center' | 'right' | 'justify';
                setFormatting({ alignment: align });
                executeCommand.alignment(align);
              }}
              className="w-full h-8 border border-slate-300 rounded-lg px-2 bg-white"
            >
              <option value="left">Izquierda</option>
              <option value="center">Centrada</option>
              <option value="right">Derecha</option>
              <option value="justify">Justificada</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Espacio anterior:</label>
              <input
                type="number"
                min={0}
                max={72}
                value={formatting.spacingBefore}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setFormatting({ spacingBefore: v });
                  executeCommand.spacingBefore(v);
                }}
                className="w-full h-8 border border-slate-300 rounded-lg px-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Espacio posterior:</label>
              <input
                type="number"
                min={0}
                max={72}
                value={formatting.spacingAfter}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setFormatting({ spacingAfter: v });
                  executeCommand.spacingAfter(v);
                }}
                className="w-full h-8 border border-slate-300 rounded-lg px-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Interlineado:</label>
              <select
                value={formatting.lineSpacing}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setFormatting({ lineSpacing: v });
                  executeCommand.lineSpacing(v);
                }}
                className="w-full h-8 border border-slate-300 rounded-lg px-2 bg-white"
              >
                {[1.0, 1.15, 1.5, 2.0, 2.5, 3.0].map((s) => (
                  <option key={s} value={s}>
                    {s.toFixed(2)} líneas
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {activeDialog === 'clipboard' && (
        <div className="p-5 space-y-3">
          <p className="text-slate-600">Acciones rápidas del Portapapeles del sistema:</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                executeCommand.paste();
                onClose();
              }}
              className="p-3 border border-slate-200 hover:bg-sky-50 hover:border-[#2F6BFF] rounded-xl flex items-center space-x-2.5 transition-colors cursor-pointer"
            >
              <Clipboard weight="duotone" className="w-4 h-4 looma-icon" />
              <span className="font-medium">Pegar con formato</span>
            </button>
            <button
              type="button"
              onClick={() => {
                executeCommand.pastePlainText();
                onClose();
              }}
              className="p-3 border border-slate-200 hover:bg-sky-50 hover:border-[#2F6BFF] rounded-xl flex items-center space-x-2.5 transition-colors cursor-pointer"
            >
              <FileText weight="duotone" className="w-4 h-4 looma-icon" />
              <span className="font-medium">Pegar solo texto</span>
            </button>
          </div>
        </div>
      )}

      {activeDialog === 'styles' && (
        <div className="p-5 space-y-2 max-h-80 overflow-y-auto">
          {QUICK_STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                onApplyStylePreset(st);
                onClose();
              }}
              className="w-full p-3 border border-slate-200 hover:border-[#2F6BFF] hover:bg-sky-50 rounded-xl flex items-center justify-between transition-colors cursor-pointer"
            >
              <span style={{ color: st.color, fontWeight: st.bold ? 700 : 400 }}>{st.label}</span>
              <span className="font-mono text-[10px] text-slate-500">
                {st.font} • {st.size}pt
              </span>
            </button>
          ))}
        </div>
      )}
    </ModalShell>
  );
};
