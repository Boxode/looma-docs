import React, { useState } from 'react';
import {
  Printer,
  Palette,
  BookOpenText,
  GearSix,
  CheckCircle,
  Drop,
  Lightning,
} from '@/shared/icons';
import { ModalShell } from '@/shared/ui/ModalShell';

export interface PrinterDriverSettings {
  paperSource: 'auto' | 'tray1' | 'tray2' | 'manual';
  mediaType: 'plain' | 'glossy' | 'heavy' | 'recycled' | 'letterhead' | 'envelope';
  quality: 'draft' | 'normal' | 'high';
  colorMode: 'color' | 'grayscale' | 'monochrome';
  duplexMode: 'none' | 'longEdge' | 'shortEdge';
  pagesPerSheet: 1 | 2 | 4 | 6 | 9 | 16;
  drawSheetBorders: boolean;
  scalePercent: number;
  ecoTonerSave: boolean;
  pureBlackText: boolean;
  printWatermark: string;
}

interface PrinterPropertiesModalProps {
  printerName: string;
  settings: PrinterDriverSettings;
  onApply: (updated: PrinterDriverSettings) => void;
  onClose: () => void;
}

export const PrinterPropertiesModal: React.FC<PrinterPropertiesModalProps> = ({
  printerName,
  settings,
  onApply,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'calidad' | 'acabado' | 'avanzadas'>('calidad');
  const [form, setForm] = useState<PrinterDriverSettings>({ ...settings });
  const [testPageSent, setTestPageSent] = useState(false);

  const updateField = <K extends keyof PrinterDriverSettings>(
    key: K,
    val: PrinterDriverSettings[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleAccept = () => {
    onApply(form);
    onClose();
  };

  const tabsNode = (
    <div className="bg-slate-50 px-5 pt-2.5 border-b border-slate-200 flex space-x-1">
      {[
        { id: 'calidad', label: 'Papel y Calidad', icon: Palette },
        { id: 'acabado', label: 'Diseño y Acabado', icon: BookOpenText },
        { id: 'avanzadas', label: 'Avanzadas y Suministros', icon: GearSix },
      ].map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as 'calidad' | 'acabado' | 'avanzadas')}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-t-lg font-medium text-xs transition-all border-t border-x cursor-pointer ${
              isActive
                ? 'bg-white text-[#2F6BFF] border-slate-200 font-semibold shadow-2xs -mb-px pb-2.5'
                : 'bg-transparent text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <Icon weight={isActive ? 'duotone' : 'regular'} className="w-4 h-4" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <ModalShell
      title={`Propiedades de ${printerName}`}
      subtitle="Preferencias del controlador de impresión, color, papel y acabado físico"
      icon={<Printer weight="duotone" className="w-4 h-4" />}
      widthClass="max-w-[620px]"
      onClose={onClose}
      tabs={tabsNode}
      footer={
        <>
          <button
            type="button"
            onClick={() =>
              setForm({
                paperSource: 'auto',
                mediaType: 'plain',
                quality: 'normal',
                colorMode: 'color',
                duplexMode: 'none',
                pagesPerSheet: 1,
                drawSheetBorders: false,
                scalePercent: 100,
                ecoTonerSave: false,
                pureBlackText: false,
                printWatermark: '',
              })
            }
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer transition-colors"
          >
            Restaurar valores de fábrica
          </button>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="px-5 py-1.5 rounded-lg looma-docs-gradient hover:brightness-110 text-white font-semibold shadow-sm cursor-pointer transition-all"
            >
              Aceptar
            </button>
          </div>
        </>
      }
    >
      <div className="p-5 space-y-4 animate-ribbon-tab" key={activeTab}>
        {/* PESTAÑA 1: PAPEL Y CALIDAD */}
        {activeTab === 'calidad' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2">
                <div className="font-semibold text-slate-800">Origen del papel</div>
                <label className="block text-[11px] text-slate-500">
                  Bandeja de entrada:
                </label>
                <select
                  value={form.paperSource}
                  onChange={(e) =>
                    updateField('paperSource', e.target.value as PrinterDriverSettings['paperSource'])
                  }
                  className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:border-[#2F6BFF]"
                >
                  <option value="auto">Selección automática de bandeja</option>
                  <option value="tray1">Bandeja 1 (Casete estándar - 250 hojas)</option>
                  <option value="tray2">Bandeja 2 (Multiuso alta capacidad)</option>
                  <option value="manual">Alimentador manual hoja por hoja</option>
                </select>
              </div>

              <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2">
                <div className="font-semibold text-slate-800">Tipo de soporte (Gramaje)</div>
                <label className="block text-[11px] text-slate-500">
                  Material de impresión:
                </label>
                <select
                  value={form.mediaType}
                  onChange={(e) =>
                    updateField('mediaType', e.target.value as PrinterDriverSettings['mediaType'])
                  }
                  className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:border-[#2F6BFF]"
                >
                  <option value="plain">Papel normal de oficina (75–90 g/m²)</option>
                  <option value="glossy">Papel fotográfico satinado / brillante</option>
                  <option value="heavy">Papel grueso / Cartulina (160–220 g/m²)</option>
                  <option value="recycled">Papel ecológico reciclado</option>
                  <option value="letterhead">Papel membretado corporativo</option>
                  <option value="envelope">Sobre postal grueso</option>
                </select>
              </div>
            </div>

            {/* Calidad de resolución */}
            <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">
                  Calidad y resolución de salida
                </span>
                <span className="text-[10px] font-semibold text-[#2F6BFF] bg-[#2F6BFF]/10 px-2.5 py-0.5 rounded-full">
                  {form.quality === 'draft' && '300 × 300 ppp (Rápido)'}
                  {form.quality === 'normal' && '600 × 600 ppp (Estándar)'}
                  {form.quality === 'high' && '1200 × 1200 ppp (Alta definición)'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'draft',
                    title: 'Borrador Rápido',
                    desc: 'Menor uso de tinta y máxima velocidad',
                  },
                  {
                    id: 'normal',
                    title: 'Estándar Oficina',
                    desc: 'Equilibrio óptimo entre nitidez y velocidad',
                  },
                  {
                    id: 'high',
                    title: 'Alta Definición',
                    desc: 'Máximo detalle para gráficos y tipografía',
                  },
                ].map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() =>
                      updateField('quality', q.id as PrinterDriverSettings['quality'])
                    }
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      form.quality === q.id
                        ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 ring-2 ring-[#2F6BFF]/20'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold text-slate-800">{q.title}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                      {q.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Modo de Color */}
            <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2.5">
              <div className="font-semibold text-slate-800">Modo de color</div>
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => updateField('colorMode', 'color')}
                  className={`p-3 rounded-xl border flex flex-col items-center text-center transition-all cursor-pointer ${
                    form.colorMode === 'color'
                      ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 font-semibold text-[#2F6BFF] ring-2 ring-[#2F6BFF]/20'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex -space-x-1.5 mb-2">
                    <span className="w-4 h-4 rounded-full bg-cyan-500 border border-white" />
                    <span className="w-4 h-4 rounded-full bg-pink-500 border border-white" />
                    <span className="w-4 h-4 rounded-full bg-amber-400 border border-white" />
                  </div>
                  <span>Color Completo</span>
                  <span className="text-[10px] text-slate-500 font-normal mt-0.5">
                    Perfil sRGB / CMYK
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => updateField('colorMode', 'grayscale')}
                  className={`p-3 rounded-xl border flex flex-col items-center text-center transition-all cursor-pointer ${
                    form.colorMode === 'grayscale'
                      ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 font-semibold text-[#2F6BFF] ring-2 ring-[#2F6BFF]/20'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex -space-x-1.5 mb-2">
                    <span className="w-4 h-4 rounded-full bg-slate-800 border border-white" />
                    <span className="w-4 h-4 rounded-full bg-slate-500 border border-white" />
                    <span className="w-4 h-4 rounded-full bg-slate-300 border border-white" />
                  </div>
                  <span>Escala de Grises</span>
                  <span className="text-[10px] text-slate-500 font-normal mt-0.5">
                    256 niveles de gris
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => updateField('colorMode', 'monochrome')}
                  className={`p-3 rounded-xl border flex flex-col items-center text-center transition-all cursor-pointer ${
                    form.colorMode === 'monochrome'
                      ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 font-semibold text-[#2F6BFF] ring-2 ring-[#2F6BFF]/20'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex -space-x-1 mb-2">
                    <span className="w-4 h-4 rounded-full bg-black border border-white" />
                    <span className="w-4 h-4 rounded-full bg-white border border-slate-400" />
                  </div>
                  <span>Blanco y Negro</span>
                  <span className="text-[10px] text-slate-500 font-normal mt-0.5">
                    Solo tóner negro puro
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑA 2: DISEÑO Y ACABADO */}
        {activeTab === 'acabado' && (
          <div className="space-y-4">
            <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
              <div className="font-semibold text-slate-800">
                Impresión a doble cara (Unidad Dúplex)
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'none',
                    label: 'Una sola cara',
                    sub: 'Estándar sin volteo',
                  },
                  {
                    id: 'longEdge',
                    label: 'Doble cara (Borde largo)',
                    sub: 'Lectura tipo libro',
                  },
                  {
                    id: 'shortEdge',
                    label: 'Doble cara (Borde corto)',
                    sub: 'Lectura tipo bloc / calendario',
                  },
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      updateField('duplexMode', d.id as PrinterDriverSettings['duplexMode'])
                    }
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      form.duplexMode === d.id
                        ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 font-semibold text-[#2F6BFF] ring-2 ring-[#2F6BFF]/20'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div>{d.label}</div>
                    <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                      {d.sub}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
              <div className="font-semibold text-slate-800">
                Múltiples páginas por hoja física (N-Up)
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Páginas por cara de hoja:</span>
                <select
                  value={form.pagesPerSheet}
                  onChange={(e) =>
                    updateField(
                      'pagesPerSheet',
                      Number(e.target.value) as PrinterDriverSettings['pagesPerSheet']
                    )
                  }
                  className="w-56 h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:border-[#2F6BFF]"
                >
                  <option value={1}>1 página por hoja (Tamaño 100%)</option>
                  <option value={2}>2 páginas por hoja (Mosaico 1×2)</option>
                  <option value={4}>4 páginas por hoja (Cuadrícula 2×2)</option>
                  <option value={6}>6 páginas por hoja (Cuadrícula 2×3)</option>
                  <option value={9}>9 páginas por hoja (Cuadrícula 3×3)</option>
                  <option value={16}>16 páginas por hoja (Cuadrícula 4×4)</option>
                </select>
              </div>

              <label className="flex items-center space-x-2 pt-2 border-t border-slate-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.drawSheetBorders}
                  onChange={(e) => updateField('drawSheetBorders', e.target.checked)}
                  className="rounded border-slate-300 accent-[#2F6BFF]"
                />
                <span>Imprimir línea de marco alrededor de cada miniatura de página</span>
              </label>
            </div>
          </div>
        )}

        {/* PESTAÑA 3: AVANZADAS Y SUMINISTROS */}
        {activeTab === 'avanzadas' && (
          <div className="space-y-4">
            <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
              <div className="font-semibold text-slate-800">
                Escala y Optimización de Tinta / Tóner
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Escala de salida personalizada (%):</span>
                <div className="flex items-center space-x-2">
                  <input
                    type="range"
                    min={25}
                    max={200}
                    step={5}
                    value={form.scalePercent}
                    onChange={(e) => updateField('scalePercent', Number(e.target.value))}
                    className="w-32 accent-[#2F6BFF]"
                  />
                  <span className="w-12 text-right font-bold text-[#2F6BFF]">
                    {form.scalePercent}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.ecoTonerSave}
                    onChange={(e) => updateField('ecoTonerSave', e.target.checked)}
                    className="rounded border-slate-300 accent-[#2F6BFF]"
                  />
                  <span>Modo Eco-Tóner (Ahorra hasta 35%)</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.pureBlackText}
                    onChange={(e) => updateField('pureBlackText', e.target.checked)}
                    className="rounded border-slate-300 accent-[#2F6BFF]"
                  />
                  <span>Forzar texto en negro puro (K)</span>
                </label>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-slate-600">Sello superpuesto al imprimir:</span>
                <select
                  value={form.printWatermark}
                  onChange={(e) => updateField('printWatermark', e.target.value)}
                  className="w-52 h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:border-[#2F6BFF]"
                >
                  <option value="">Ninguno</option>
                  <option value="CONFIDENCIAL">CONFIDENCIAL</option>
                  <option value="COPIA DE ARCHIVO">COPIA DE ARCHIVO</option>
                  <option value="BORRADOR DE REVISIÓN">BORRADOR DE REVISIÓN</option>
                  <option value="USO OFICIAL">USO OFICIAL</option>
                </select>
              </div>
            </div>

            {/* Niveles de Suministros CMYK */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-1.5 font-semibold text-slate-800">
                  <Drop weight="duotone" className="w-4 h-4 looma-icon-active" />
                  <span>Estado de Suministros del Dispositivo</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTestPageSent(true);
                    setTimeout(() => setTestPageSent(false), 3000);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#2F6BFF] text-[11px] font-medium flex items-center space-x-1.5 transition-colors cursor-pointer"
                >
                  <Lightning weight="duotone" className="w-3.5 h-3.5 looma-icon-active" />
                  <span>Imprimir página de prueba</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-3">
                {[
                  { name: 'Cian (C)', pct: 84, color: 'bg-cyan-500' },
                  { name: 'Magenta (M)', pct: 72, color: 'bg-pink-500' },
                  { name: 'Amarillo (Y)', pct: 91, color: 'bg-amber-400' },
                  { name: 'Negro (K)', pct: 96, color: 'bg-slate-900' },
                ].map((ink) => (
                  <div
                    key={ink.name}
                    className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-1.5"
                  >
                    <div className="flex justify-between text-[10px] font-medium">
                      <span>{ink.name}</span>
                      <span className="text-slate-500">{ink.pct}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${ink.color} rounded-full`}
                        style={{ width: `${ink.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {testPageSent && (
                <div className="flex items-center space-x-2 text-emerald-700 bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 rounded-lg text-[11px]">
                  <CheckCircle weight="fill" className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    Página de calibración enviada correctamente a la cola de {printerName}.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
