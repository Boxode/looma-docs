import React, { useState } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { PageOrientation, PagePaperSize } from '@/modules/document/types';
import {
  FileText,
  Ruler,
  SlidersHorizontal,
  Columns,
  CheckCircle,
  ArrowClockwise,
  ListNumbers,
  FrameCorners,
} from '@/shared/icons';
import { ModalShell } from '@/shared/ui/ModalShell';

interface PageSetupModalProps {
  onClose: () => void;
  initialTab?: 'margenes' | 'papel' | 'diseno';
}

const PX_PER_CM = 37.79527559;

const pxToCm = (px: number): number => {
  return Number((px / PX_PER_CM).toFixed(2));
};

const cmToPx = (cm: number): number => {
  return Math.max(12, Math.round(cm * PX_PER_CM));
};

const PAPER_CATALOG: Array<{
  id: PagePaperSize;
  label: string;
  widthCm: number;
  heightCm: number;
  widthPx: number;
  heightPx: number;
}> = [
  {
    id: 'letter',
    label: 'Carta (Letter) — 21.59 × 27.94 cm',
    widthCm: 21.59,
    heightCm: 27.94,
    widthPx: 816,
    heightPx: 1056,
  },
  {
    id: 'a4',
    label: 'A4 (ISO 216) — 21.00 × 29.70 cm',
    widthCm: 21.0,
    heightCm: 29.7,
    widthPx: 794,
    heightPx: 1123,
  },
  {
    id: 'legal',
    label: 'Oficio / Legal — 21.59 × 35.56 cm',
    widthCm: 21.59,
    heightCm: 35.56,
    widthPx: 816,
    heightPx: 1344,
  },
  {
    id: 'executive',
    label: 'Ejecutivo — 18.41 × 26.67 cm',
    widthCm: 18.41,
    heightCm: 26.67,
    widthPx: 696,
    heightPx: 1008,
  },
  {
    id: 'a5',
    label: 'A5 — 14.80 × 21.00 cm',
    widthCm: 14.8,
    heightCm: 21.0,
    widthPx: 559,
    heightPx: 794,
  },
  {
    id: 'a3',
    label: 'A3 (Doble A4) — 29.70 × 42.00 cm',
    widthCm: 29.7,
    heightCm: 42.0,
    widthPx: 1123,
    heightPx: 1587,
  },
  {
    id: 'b5',
    label: 'B5 (JIS / ISO) — 18.20 × 25.70 cm',
    widthCm: 18.2,
    heightCm: 25.7,
    widthPx: 688,
    heightPx: 971,
  },
  {
    id: 'tabloid',
    label: 'Tabloide / Doble Carta — 27.94 × 43.18 cm',
    widthCm: 27.94,
    heightCm: 43.18,
    widthPx: 1056,
    heightPx: 1632,
  },
  {
    id: 'folio',
    label: 'Folio / F4 — 21.59 × 33.02 cm',
    widthCm: 21.59,
    heightCm: 33.02,
    widthPx: 816,
    heightPx: 1248,
  },
  {
    id: 'envelope10',
    label: 'Sobre #10 — 10.48 × 24.13 cm',
    widthCm: 10.48,
    heightCm: 24.13,
    widthPx: 396,
    heightPx: 912,
  },
  {
    id: 'postcard',
    label: 'Tarjeta Postal — 10.16 × 15.24 cm',
    widthCm: 10.16,
    heightCm: 15.24,
    widthPx: 384,
    heightPx: 576,
  },
  {
    id: 'custom',
    label: 'Tamaño personalizado',
    widthCm: 21.59,
    heightCm: 27.94,
    widthPx: 816,
    heightPx: 1056,
  },
];

export const PageSetupModal: React.FC<PageSetupModalProps> = ({
  onClose,
  initialTab = 'margenes',
}) => {
  const { pageSetup, setPageSetup } = useDocumentStore();
  const [activeTab, setActiveTab] = useState<'margenes' | 'papel' | 'diseno'>(initialTab);

  // Estado local de Márgenes (en cm)
  const [topCm, setTopCm] = useState<number>(pxToCm(pageSetup.margins.top));
  const [bottomCm, setBottomCm] = useState<number>(pxToCm(pageSetup.margins.bottom));
  const [leftCm, setLeftCm] = useState<number>(pxToCm(pageSetup.margins.left));
  const [rightCm, setRightCm] = useState<number>(pxToCm(pageSetup.margins.right));
  const [gutterCm, setGutterCm] = useState<number>(pxToCm(pageSetup.margins.gutter || 0));
  const [gutterPos, setGutterPos] = useState<'left' | 'top'>(
    pageSetup.margins.gutterPosition || 'left'
  );
  const [orientation, setOrientation] = useState<PageOrientation>(pageSetup.orientation);
  const [multiplePagesMode, setMultiplePagesMode] = useState<
    'normal' | 'mirror' | 'twoPerSheet' | 'bookFold'
  >(pageSetup.multiplePagesMode || 'normal');
  const [applyTo, setApplyTo] = useState<'whole' | 'pointForward'>('whole');

  // Estado local de Papel
  const [paperSize, setPaperSize] = useState<PagePaperSize>(pageSetup.paperSize);
  const [widthCm, setWidthCm] = useState<number>(pxToCm(pageSetup.width));
  const [heightCm, setHeightCm] = useState<number>(pxToCm(pageSetup.height));
  const [firstPageTray, setFirstPageTray] = useState('auto');
  const [otherPagesTray, setOtherPagesTray] = useState('same');

  // Estado local de Diseño
  const [sectionStart, setSectionStart] = useState('newPage');
  const [differentOddEven, setDifferentOddEven] = useState(
    Boolean(pageSetup.differentOddEven)
  );
  const [differentFirstPage, setDifferentFirstPage] = useState(
    Boolean(pageSetup.differentFirstPage)
  );
  const [headerDistCm, setHeaderDistCm] = useState<number>(
    pageSetup.headerDistance ?? 1.25
  );
  const [footerDistCm, setFooterDistCm] = useState<number>(
    pageSetup.footerDistance ?? 1.25
  );
  const [verticalAlignment, setVerticalAlignment] = useState<
    'top' | 'center' | 'justify' | 'bottom'
  >(pageSetup.verticalAlignment || 'top');
  const [hasLineNumbers, setHasLineNumbers] = useState<boolean>(pageSetup.hasLineNumbers);
  const [hasPageBorder, setHasPageBorder] = useState<boolean>(pageSetup.hasPageBorder);
  const [pageBorderColor, setPageBorderColor] = useState<string>(
    pageSetup.pageBorderColor || '#2F6BFF'
  );
  const [savedDefaultToast, setSavedDefaultToast] = useState(false);

  const handleSelectPaperPreset = (id: PagePaperSize) => {
    setPaperSize(id);
    const found = PAPER_CATALOG.find((p) => p.id === id);
    if (found && id !== 'custom') {
      if (orientation === 'portrait') {
        setWidthCm(found.widthCm);
        setHeightCm(found.heightCm);
      } else {
        setWidthCm(found.heightCm);
        setHeightCm(found.widthCm);
      }
    }
  };

  const handleOrientationChange = (nextOrientation: PageOrientation) => {
    if (nextOrientation !== orientation) {
      setOrientation(nextOrientation);
      const prevW = widthCm;
      const prevH = heightCm;
      setWidthCm(prevH);
      setHeightCm(prevW);
    }
  };

  const handleApplyPresetMargin = (t: number, b: number, l: number, r: number, g = 0) => {
    setTopCm(t);
    setBottomCm(b);
    setLeftCm(l);
    setRightCm(r);
    setGutterCm(g);
  };

  const handleSaveChanges = () => {
    const gutterPx = cmToPx(gutterCm);
    const topPx = cmToPx(topCm) + (gutterPos === 'top' ? gutterPx : 0);
    const bottomPx = cmToPx(bottomCm);
    const leftPx = cmToPx(leftCm) + (gutterPos === 'left' ? gutterPx : 0);
    const rightPx = cmToPx(rightCm);
    const finalWidthPx = cmToPx(widthCm);
    const finalHeightPx = cmToPx(heightCm);

    setPageSetup({
      paperSize,
      orientation,
      width: finalWidthPx,
      height: finalHeightPx,
      margins: {
        top: topPx,
        bottom: bottomPx,
        left: leftPx,
        right: rightPx,
        gutter: gutterPx,
        gutterPosition: gutterPos,
      },
      headerDistance: headerDistCm,
      footerDistance: footerDistCm,
      verticalAlignment,
      differentFirstPage,
      differentOddEven,
      multiplePagesMode,
      hasLineNumbers,
      hasPageBorder,
      pageBorderColor,
    });

    executeCommand.paperSize(finalWidthPx, finalHeightPx);
    executeCommand.paperDirection(orientation);
    executeCommand.setMargins(topPx, rightPx, bottomPx, leftPx);
    executeCommand.setLineNumbers(hasLineNumbers);
    executeCommand.setPageBorder(hasPageBorder, pageBorderColor);

    onClose();
  };

  const handleSetAsDefault = () => {
    setSavedDefaultToast(true);
    setTimeout(() => setSavedDefaultToast(false), 2500);
  };

  // Proporciones de la hoja en la vista previa
  const previewMaxW = 132;
  const previewMaxH = 166;
  const ratio = widthCm / Math.max(1, heightCm);
  let sheetW = previewMaxW;
  let sheetH = Math.round(previewMaxW / ratio);
  if (sheetH > previewMaxH) {
    sheetH = previewMaxH;
    sheetW = Math.round(previewMaxH * ratio);
  }

  const scalePreview = sheetW / Math.max(1, widthCm);
  const prevTop = Math.min(sheetH / 3, Math.max(4, Math.round(topCm * scalePreview)));
  const prevBottom = Math.min(sheetH / 3, Math.max(4, Math.round(bottomCm * scalePreview)));
  const prevLeft = Math.min(sheetW / 3, Math.max(4, Math.round(leftCm * scalePreview)));
  const prevRight = Math.min(sheetW / 3, Math.max(4, Math.round(rightCm * scalePreview)));
  const prevGutter = Math.min(20, Math.round(gutterCm * scalePreview));

  const tabsNode = (
    <div className="bg-slate-50 px-5 pt-2.5 border-b border-slate-200 flex space-x-1">
      {[
        { id: 'margenes', label: 'Márgenes', icon: Ruler },
        { id: 'papel', label: 'Papel', icon: FileText },
        { id: 'diseno', label: 'Diseño y Disposición', icon: Columns },
      ].map((t) => {
        const Icon = t.icon;
        const isActive = activeTab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as 'margenes' | 'papel' | 'diseno')}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-t-lg font-medium text-xs transition-all border-t border-x cursor-pointer ${
              isActive
                ? 'bg-white text-[#2F6BFF] border-slate-200 font-semibold shadow-2xs -mb-px pb-2.5'
                : 'bg-transparent text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <Icon weight={isActive ? 'duotone' : 'regular'} className="w-4 h-4" />
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <ModalShell
      title="Configurar página"
      subtitle="Ajustes de márgenes, formato físico de papel y disposición de sección"
      icon={<SlidersHorizontal weight="duotone" className="w-4 h-4" />}
      widthClass="max-w-[660px]"
      onClose={onClose}
      tabs={tabsNode}
      footer={
        <>
          <button
            type="button"
            onClick={handleSetAsDefault}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            <ArrowClockwise className="w-3.5 h-3.5 looma-icon" />
            <span>Establecer como predeterminado</span>
          </button>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveChanges}
              className="px-5 py-1.5 rounded-lg looma-docs-gradient hover:brightness-110 text-white font-semibold shadow-sm transition-all cursor-pointer"
            >
              Aceptar
            </button>
          </div>
        </>
      }
    >
      <div className="p-5 space-y-4">
        {/* PESTAÑA 1: MÁRGENES */}
        {activeTab === 'margenes' && (
          <div className="space-y-4 animate-ribbon-tab">
            {/* Presets rápidos de márgenes */}
            <div className="flex items-center justify-between bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 flex-wrap gap-2">
              <span className="text-[11px] font-medium text-slate-600">
                Preajustes rápidos:
              </span>
              <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => handleApplyPresetMargin(2.5, 2.5, 3.0, 3.0, 0)}
                  className="px-2.5 py-1 rounded-lg bg-[#2F6BFF]/10 border border-[#2F6BFF]/35 text-[#2F6BFF] text-[11px] font-semibold hover:bg-[#2F6BFF]/15 transition-colors cursor-pointer"
                >
                  Normal Word (2.5 / 3.0 cm)
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPresetMargin(2.54, 2.54, 2.54, 2.54, 0)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#2F6BFF] hover:text-[#2F6BFF] text-[11px] font-medium transition-colors cursor-pointer"
                >
                  Normal (1")
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPresetMargin(1.27, 1.27, 1.27, 1.27, 0)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#2F6BFF] hover:text-[#2F6BFF] text-[11px] font-medium transition-colors cursor-pointer"
                >
                  Estrecho
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPresetMargin(2.54, 2.54, 1.91, 1.91, 0)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#2F6BFF] hover:text-[#2F6BFF] text-[11px] font-medium transition-colors cursor-pointer"
                >
                  Moderado
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPresetMargin(2.54, 2.54, 5.08, 5.08, 0)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#2F6BFF] hover:text-[#2F6BFF] text-[11px] font-medium transition-colors cursor-pointer"
                >
                  Ancho
                </button>
              </div>
            </div>

            {/* Inputs numéricos de Márgenes en cm */}
            <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
              <div className="font-semibold text-slate-800 mb-3 text-xs flex items-center justify-between">
                <span>Márgenes (centímetros)</span>
                <span className="text-[10px] font-normal text-slate-400">
                  1 pulgada = 2.54 cm
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-slate-600">Superior:</label>
                  <div className="flex items-center space-x-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0.3"
                      max="10"
                      value={topCm}
                      onChange={(e) => setTopCm(Math.max(0.3, Number(e.target.value)))}
                      className="w-24 h-7 px-2 border border-slate-300 rounded-lg text-right font-medium focus:outline-none focus:border-[#2F6BFF]"
                    />
                    <span className="text-[10px] text-slate-400 w-5">cm</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-slate-600">Inferior:</label>
                  <div className="flex items-center space-x-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0.3"
                      max="10"
                      value={bottomCm}
                      onChange={(e) => setBottomCm(Math.max(0.3, Number(e.target.value)))}
                      className="w-24 h-7 px-2 border border-slate-300 rounded-lg text-right font-medium focus:outline-none focus:border-[#2F6BFF]"
                    />
                    <span className="text-[10px] text-slate-400 w-5">cm</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-slate-600">Izquierdo:</label>
                  <div className="flex items-center space-x-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0.3"
                      max="10"
                      value={leftCm}
                      onChange={(e) => setLeftCm(Math.max(0.3, Number(e.target.value)))}
                      className="w-24 h-7 px-2 border border-slate-300 rounded-lg text-right font-medium focus:outline-none focus:border-[#2F6BFF]"
                    />
                    <span className="text-[10px] text-slate-400 w-5">cm</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-slate-600">Derecho:</label>
                  <div className="flex items-center space-x-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0.3"
                      max="10"
                      value={rightCm}
                      onChange={(e) => setRightCm(Math.max(0.3, Number(e.target.value)))}
                      className="w-24 h-7 px-2 border border-slate-300 rounded-lg text-right font-medium focus:outline-none focus:border-[#2F6BFF]"
                    />
                    <span className="text-[10px] text-slate-400 w-5">cm</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <label className="text-slate-600">Encuadernación:</label>
                  <div className="flex items-center space-x-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="5"
                      value={gutterCm}
                      onChange={(e) => setGutterCm(Math.max(0, Number(e.target.value)))}
                      className="w-24 h-7 px-2 border border-slate-300 rounded-lg text-right font-medium focus:outline-none focus:border-[#2F6BFF]"
                    />
                    <span className="text-[10px] text-slate-400 w-5">cm</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <label className="text-slate-600">Posición del margen interno:</label>
                  <select
                    value={gutterPos}
                    onChange={(e) => setGutterPos(e.target.value as 'left' | 'top')}
                    className="w-28 h-7 px-2 border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:border-[#2F6BFF]"
                  >
                    <option value="left">Izquierda</option>
                    <option value="top">Arriba</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Orientación y Varias páginas */}
            <div className="grid grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
                <div className="font-semibold text-slate-800 mb-2.5">Orientación</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOrientationChange('portrait')}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      orientation === 'portrait'
                        ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold ring-2 ring-[#2F6BFF]/20'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <div className="w-7 h-9 border-2 border-current rounded-xs mb-1.5 flex flex-col justify-center px-1 space-y-0.5 bg-white">
                      <div className="h-0.5 bg-current opacity-60" />
                      <div className="h-0.5 bg-current opacity-60" />
                      <div className="h-0.5 bg-current opacity-40 w-3" />
                    </div>
                    <span>Vertical</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOrientationChange('landscape')}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      orientation === 'landscape'
                        ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold ring-2 ring-[#2F6BFF]/20'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <div className="w-9 h-7 border-2 border-current rounded-xs mb-1.5 flex flex-col justify-center px-1.5 space-y-0.5 bg-white my-1">
                      <div className="h-0.5 bg-current opacity-60" />
                      <div className="h-0.5 bg-current opacity-60" />
                      <div className="h-0.5 bg-current opacity-40 w-4" />
                    </div>
                    <span>Horizontal</span>
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-3.5 bg-white flex flex-col justify-between">
                <div>
                  <div className="font-semibold text-slate-800 mb-2">Páginas</div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Varias páginas:
                  </label>
                  <select
                    value={multiplePagesMode}
                    onChange={(e) =>
                      setMultiplePagesMode(
                        e.target.value as 'normal' | 'mirror' | 'twoPerSheet' | 'bookFold'
                      )
                    }
                    className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:border-[#2F6BFF]"
                  >
                    <option value="normal">Normal</option>
                    <option value="mirror">Márgenes simétricos</option>
                    <option value="twoPerSheet">2 páginas por hoja</option>
                    <option value="bookFold">Formato libro</option>
                  </select>
                </div>
                <p className="text-[10px] text-slate-500 mt-2 leading-tight">
                  {multiplePagesMode === 'normal' &&
                    'Imprime una página de documento en cada cara de la hoja.'}
                  {multiplePagesMode === 'mirror' &&
                    'Ajusta márgenes interiores y exteriores para impresión a doble cara.'}
                  {multiplePagesMode === 'twoPerSheet' &&
                    'Divide la hoja física para imprimir dos páginas por cara.'}
                  {multiplePagesMode === 'bookFold' &&
                    'Ordena las páginas para plegado de folletos o cuadernillos.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑA 2: PAPEL */}
        {activeTab === 'papel' && (
          <div className="space-y-4 animate-ribbon-tab">
            <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
              <div className="font-semibold text-slate-800">Tamaño del papel</div>
              <div>
                <label className="block text-slate-600 mb-1">Formato estándar o ISO:</label>
                <select
                  value={paperSize}
                  onChange={(e) => handleSelectPaperPreset(e.target.value as PagePaperSize)}
                  className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-medium text-slate-800 focus:outline-none focus:border-[#2F6BFF]"
                >
                  {PAPER_CATALOG.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-6 pt-2">
                <div className="flex items-center justify-between">
                  <label className="text-slate-600 font-medium">Ancho:</label>
                  <div className="flex items-center space-x-1.5">
                    <input
                      type="number"
                      step="0.1"
                      min="8"
                      max="60"
                      value={widthCm}
                      onChange={(e) => {
                        setPaperSize('custom');
                        setWidthCm(Math.max(8, Number(e.target.value)));
                      }}
                      className="w-24 h-7 px-2 border border-slate-300 rounded-lg text-right font-medium focus:outline-none focus:border-[#2F6BFF]"
                    />
                    <span className="text-[10px] text-slate-400">cm</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-slate-600 font-medium">Alto:</label>
                  <div className="flex items-center space-x-1.5">
                    <input
                      type="number"
                      step="0.1"
                      min="10"
                      max="80"
                      value={heightCm}
                      onChange={(e) => {
                        setPaperSize('custom');
                        setHeightCm(Math.max(10, Number(e.target.value)));
                      }}
                      className="w-24 h-7 px-2 border border-slate-300 rounded-lg text-right font-medium focus:outline-none focus:border-[#2F6BFF]"
                    />
                    <span className="text-[10px] text-slate-400">cm</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
              <div className="font-semibold text-slate-800">
                Origen del papel (Bandejas de impresora)
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Primera página:
                  </label>
                  <select
                    value={firstPageTray}
                    onChange={(e) => setFirstPageTray(e.target.value)}
                    className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#2F6BFF]"
                  >
                    <option value="auto">Bandeja predeterminada (Auto)</option>
                    <option value="tray1">Bandeja 1 (Casete principal)</option>
                    <option value="tray2">Bandeja 2 (Alta capacidad)</option>
                    <option value="manual">Alimentador manual de hojas</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Otras páginas:
                  </label>
                  <select
                    value={otherPagesTray}
                    onChange={(e) => setOtherPagesTray(e.target.value)}
                    className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#2F6BFF]"
                  >
                    <option value="same">Igual que la primera página</option>
                    <option value="tray1">Bandeja 1 (Casete principal)</option>
                    <option value="tray2">Bandeja 2 (Alta capacidad)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑA 3: DISEÑO Y DISPOSICIÓN */}
        {activeTab === 'diseno' && (
          <div className="space-y-4 animate-ribbon-tab">
            <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-3">
              <div className="font-semibold text-slate-800">Sección y Encabezados</div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Empezar sección en:</span>
                <select
                  value={sectionStart}
                  onChange={(e) => setSectionStart(e.target.value)}
                  className="w-52 h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:border-[#2F6BFF]"
                >
                  <option value="newPage">Página nueva</option>
                  <option value="continuous">Continua</option>
                  <option value="evenPage">Página par</option>
                  <option value="oddPage">Página impar</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={differentOddEven}
                    onChange={(e) => setDifferentOddEven(e.target.checked)}
                    className="rounded border-slate-300 accent-[#2F6BFF]"
                  />
                  <span>Páginas pares e impares diferentes</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={differentFirstPage}
                    onChange={(e) => setDifferentFirstPage(e.target.checked)}
                    className="rounded border-slate-300 accent-[#2F6BFF]"
                  />
                  <span>Primera página diferente</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-6 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Desde el borde — Encabezado:</span>
                  <div className="flex items-center space-x-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0.2"
                      max="5"
                      value={headerDistCm}
                      onChange={(e) => setHeaderDistCm(Number(e.target.value))}
                      className="w-20 h-7 px-2 border border-slate-300 rounded-lg text-right focus:outline-none focus:border-[#2F6BFF]"
                    />
                    <span className="text-[10px] text-slate-400">cm</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Pie de página:</span>
                  <div className="flex items-center space-x-1">
                    <input
                      type="number"
                      step="0.1"
                      min="0.2"
                      max="5"
                      value={footerDistCm}
                      onChange={(e) => setFooterDistCm(Number(e.target.value))}
                      className="w-20 h-7 px-2 border border-slate-300 rounded-lg text-right focus:outline-none focus:border-[#2F6BFF]"
                    />
                    <span className="text-[10px] text-slate-400">cm</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-3">
              <div className="font-semibold text-slate-800">Página, Numeración y Bordes</div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Alineación vertical de la página:</span>
                <select
                  value={verticalAlignment}
                  onChange={(e) =>
                    setVerticalAlignment(
                      e.target.value as 'top' | 'center' | 'justify' | 'bottom'
                    )
                  }
                  className="w-52 h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:border-[#2F6BFF]"
                >
                  <option value="top">Superior</option>
                  <option value="center">Centrada</option>
                  <option value="justify">Justificada</option>
                  <option value="bottom">Inferior</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setHasLineNumbers(!hasLineNumbers)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                    hasLineNumbers
                      ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold'
                      : 'border-slate-300 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    <ListNumbers
                      weight="duotone"
                      className={`w-4 h-4 ${hasLineNumbers ? 'looma-icon-active' : 'looma-icon'}`}
                    />
                    <span>Números de línea</span>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200">
                    {hasLineNumbers ? 'Activos' : 'No'}
                  </span>
                </button>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setHasPageBorder(!hasPageBorder)}
                    className={`flex-1 flex items-center justify-between px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                      hasPageBorder
                        ? 'border-[#2F6BFF] bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold'
                        : 'border-slate-300 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <FrameCorners
                        weight="duotone"
                        className={`w-4 h-4 ${hasPageBorder ? 'looma-icon-active' : 'looma-icon'}`}
                      />
                      <span>Bordes de página</span>
                    </div>
                    <span className="text-[10px]">
                      {hasPageBorder ? 'Sí' : 'No'}
                    </span>
                  </button>
                  {hasPageBorder && (
                    <input
                      type="color"
                      value={pageBorderColor}
                      onChange={(e) => setPageBorderColor(e.target.value)}
                      title="Color del borde de página"
                      className="w-8 h-8 rounded-lg cursor-pointer border border-slate-300"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bloque compartido de Vista Previa Interactiva y Aplicar a */}
        <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50 flex items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            {/* Miniatura dinámica de hoja con márgenes reales */}
            <div className="w-40 h-44 bg-slate-200/70 rounded-xl border border-slate-300 flex items-center justify-center p-2 shadow-inner shrink-0">
              <div
                className="looma-paper-preview bg-white shadow-md relative transition-all duration-200 border border-slate-300"
                style={{
                  width: `${sheetW}px`,
                  height: `${sheetH}px`,
                  outline: hasPageBorder ? `2px solid ${pageBorderColor}` : 'none',
                  outlineOffset: '-4px',
                }}
              >
                {/* Zona de encuadernación (Gutter) */}
                {gutterCm > 0 && (
                  <div
                    className="absolute bg-[#2F6BFF]/20 border-[#2F6BFF]/50"
                    style={
                      gutterPos === 'left'
                        ? {
                            left: 0,
                            top: 0,
                            bottom: 0,
                            width: `${prevGutter}px`,
                            borderRightWidth: '1px',
                          }
                        : {
                            left: 0,
                            right: 0,
                            top: 0,
                            height: `${prevGutter}px`,
                            borderBottomWidth: '1px',
                          }
                    }
                  />
                )}
                {/* Caja interna delimitada por los márgenes */}
                <div
                  className="absolute border border-dashed border-[#2F6BFF]/75 flex flex-col justify-between p-1 overflow-hidden"
                  style={{
                    top: `${prevTop}px`,
                    bottom: `${prevBottom}px`,
                    left: `${prevLeft + (gutterPos === 'left' ? prevGutter : 0)}px`,
                    right: `${prevRight}px`,
                  }}
                >
                  <div className="space-y-1">
                    <div className="h-1 bg-[#2F6BFF]/60 rounded w-3/4" />
                    <div className="h-0.5 bg-slate-300 rounded w-full" />
                    <div className="h-0.5 bg-slate-300 rounded w-11/12" />
                    <div className="h-0.5 bg-slate-300 rounded w-full" />
                    <div className="h-0.5 bg-slate-300 rounded w-4/5" />
                    <div className="h-0.5 bg-slate-300 rounded w-full" />
                    <div className="h-0.5 bg-slate-300 rounded w-10/12" />
                  </div>
                  <div className="h-0.5 bg-slate-200 rounded w-1/3 self-end" />
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-[11px]">
              <div className="font-semibold text-slate-800">Vista previa en vivo</div>
              <div className="text-slate-600">
                Dimensiones:{' '}
                <span className="font-semibold text-slate-800">
                  {widthCm} × {heightCm} cm
                </span>
              </div>
              <div className="text-slate-600">
                Orientación:{' '}
                <span className="font-semibold text-[#2F6BFF]">
                  {orientation === 'portrait' ? 'Vertical' : 'Horizontal'}
                </span>
              </div>
              <div className="text-slate-500 text-[10px]">
                Márgenes: Sup {topCm}cm · Inf {bottomCm}cm · Izq {leftCm}cm · Der {rightCm}cm
              </div>
            </div>
          </div>

          <div className="w-48 space-y-2 shrink-0">
            <label className="block font-medium text-slate-700">Aplicar a:</label>
            <select
              value={applyTo}
              onChange={(e) => setApplyTo(e.target.value as 'whole' | 'pointForward')}
              className="w-full h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:border-[#2F6BFF]"
            >
              <option value="whole">Todo el documento</option>
              <option value="pointForward">De aquí en adelante</option>
            </select>
            {savedDefaultToast && (
              <div className="flex items-center space-x-1 text-[10px] text-emerald-700 bg-emerald-500/10 border border-emerald-500/30 px-2 py-1 rounded-lg">
                <CheckCircle weight="fill" className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Guardado como predeterminado</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
