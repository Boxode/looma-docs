import React from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useProofStore } from '@/modules/spelling/store/useProofStore';
import { useTranslation } from '@/modules/document/hooks/useTranslation';
import {
  Files,
  TextAa,
  Translate,
  CornersOut,
  BookOpenText,
  FileText,
  GlobeHemisphereWest,
  Minus,
  Plus,
} from '@/shared/icons';

interface StatusBarProps {
  onOpenWordCount: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({ onOpenWordCount }) => {
  const {
    metadata,
    appTheme,
    openNavigationTab,
    showSpellcheckModal,
    setShowSpellcheckModal,
    setZoom,
    incrementZoom,
    decrementZoom,
  } = useDocumentStore();

  const proofItems = useProofStore((st) => st.items);
  const proofScanning = useProofStore((st) => st.scanning);
  const proofCount = proofItems.length;
  const proofHasErrors = proofCount > 0;

  const { t } = useTranslation();
  const isLightFooter = appTheme === 'ivory';
  const isConstellation = appTheme === 'luminous';
  const dividerClass = isLightFooter
    ? 'border-[#11162B]/12'
    : isConstellation
    ? 'border-[#7DD3FC]/16'
    : 'border-[#EDEFF5]/10';
  const cellHoverClass = isLightFooter
    ? 'hover:bg-[#111318]/5 hover:text-[#111318]'
    : 'hover:bg-white/[0.04] hover:text-[#EDEFF5]';
  const accentTextClass = isLightFooter ? 'text-[#2F6BFF]' : 'text-[#22D3EE]';
  const strongTextClass = isLightFooter ? 'text-[#111318]' : 'text-[#EDEFF5]';

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const formattedPage = String(metadata.currentPage).padStart(2, '0');
  const formattedTotalPages = String(metadata.pageCount).padStart(2, '0');

  return (
    <footer
      editor-component="menu"
      data-tour="status"
      className={`h-7 relative flex items-center justify-between border-t font-mono text-[10px] uppercase tracking-[0.1em] select-none z-20 transition-colors ${
        isLightFooter
          ? 'bg-[#F6F2EA] border-[#11162B]/12 text-[#363E59]'
          : isConstellation
          ? 'bg-[#061124] border-[#7DD3FC]/16 text-[#7DA2CC]'
          : 'bg-[#0A0C12] border-[#EDEFF5]/12 text-[#8A90A2]'
      }`}
    >
      {/* Lado Izquierdo: Celdas de Telemetría separadas por filetes de 1px */}
      <div className="flex items-center h-full">
        <button
          type="button"
          onClick={() => openNavigationTab('outline')}
          className={`h-full px-3 flex items-center gap-1.5 border-r ${dividerClass} ${cellHoverClass} transition-colors cursor-pointer tabular-nums`}
          title="Abrir panel de estructura viva y páginas"
        >
          <Files weight="duotone" className={`w-3 h-3 ${accentTextClass}`} />
          <span>
            {t('statusPage')} <strong className={strongTextClass}>{formattedPage}</strong>/{formattedTotalPages}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenWordCount}
          className={`h-full px-2.5 sm:px-3 flex items-center gap-1.5 border-r ${dividerClass} ${cellHoverClass} transition-colors cursor-pointer tabular-nums`}
          title="Ver estadísticas completas del documento"
        >
          <TextAa weight="duotone" className={`w-3 h-3 ${accentTextClass}`} />
          <span>
            <strong className={strongTextClass}>{metadata.wordCount}</strong>
            <span className="hidden sm:inline"> {t('statusWords')}</span>
          </span>
        </button>

        {/* Indicador de revisión ortográfica en vivo: abre el panel lateral de correcciones */}
        <button
          type="button"
          onClick={() => setShowSpellcheckModal(!showSpellcheckModal)}
          data-tour="spellcheck-status"
          className={`h-full px-2.5 sm:px-3 flex items-center gap-1.5 border-r ${dividerClass} ${cellHoverClass} transition-colors cursor-pointer tabular-nums ${
            showSpellcheckModal ? (isLightFooter ? 'bg-[#2F6BFF]/10' : 'bg-[#22D3EE]/10') : ''
          }`}
          title={
            proofHasErrors
              ? `${proofCount} ${proofCount === 1 ? 'observación' : 'observaciones'} de ortografía y estilo. Clic para revisar (F7)`
              : 'Revisión ortográfica (F7)'
          }
        >
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 shrink-0 ${
              proofScanning && !proofHasErrors
                ? 'bg-[#F59E0B] animate-pulse'
                : proofHasErrors
                ? 'bg-[#F5546B]'
                : 'bg-[#10B981]'
            }`}
          />
          <span>
            <span className="hidden sm:inline">Ortografía </span>
            <strong className={proofHasErrors ? 'text-[#F5546B]' : strongTextClass}>
              {proofScanning && !proofHasErrors ? '…' : proofHasErrors ? proofCount : 'OK'}
            </strong>
            {proofScanning && proofHasErrors ? <span className="opacity-60"> …</span> : null}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowSpellcheckModal(true)}
          className={`hidden md:flex h-full px-3 items-center gap-1.5 border-r ${dividerClass} ${cellHoverClass} transition-colors cursor-pointer`}
          title="Idioma y revisión ortográfica (F7)"
        >
          <Translate weight="duotone" className={`w-3 h-3 ${accentTextClass}`} />
          <span className="normal-case tracking-normal font-mono text-[10.5px]">
            {metadata.currentLanguage}
          </span>
        </button>
      </div>

      {/* Lado Derecho: Concentración, Modos de Vista Segmentados y Zoom Lineal */}
      <div className="flex items-center h-full">
        <button
          type="button"
          onClick={handleToggleFullscreen}
          title="Modo Concentración (Pantalla Completa)"
          className={`hidden lg:flex h-full px-3 items-center gap-1.5 border-l ${dividerClass} ${cellHoverClass} transition-colors cursor-pointer`}
        >
          <CornersOut weight="duotone" className={`w-3 h-3 ${accentTextClass}`} />
          <span>{t('statusFocus')}</span>
        </button>

        {/* Modos de vista segmentados con borde inferior activo (sin radios) */}
        <div className={`hidden sm:flex items-center h-full border-l ${dividerClass}`}>
          {[
            { zoom: 130, title: 'Modo Lectura (130%)', Icon: BookOpenText },
            { zoom: 100, title: 'Diseño de Impresión (100%)', Icon: FileText },
            { zoom: 90, title: 'Diseño Web (90%)', Icon: GlobeHemisphereWest },
          ].map(({ zoom, title, Icon }) => {
            const isActive = metadata.zoom === zoom;
            return (
              <button
                key={zoom}
                type="button"
                onClick={() => setZoom(zoom)}
                title={title}
                className={`h-full w-8 relative flex items-center justify-center transition-colors cursor-pointer ${
                  isActive
                    ? isLightFooter
                      ? 'bg-[#2F6BFF]/10 text-[#2F6BFF]'
                      : 'bg-[#22D3EE]/10 text-[#22D3EE]'
                    : cellHoverClass
                }`}
              >
                <Icon weight="duotone" className="w-3.5 h-3.5" />
                {isActive && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 h-[1.5px] ${
                      isLightFooter ? 'bg-[#2F6BFF]' : 'bg-[#22D3EE]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Control lineal de Zoom */}
        <div className={`flex items-center h-full px-2.5 gap-1.5 border-l ${dividerClass}`}>
          <button
            type="button"
            onClick={decrementZoom}
            title="Alejar"
            className={`h-5 w-5 rounded-[2px] flex items-center justify-center transition-colors cursor-pointer ${cellHoverClass}`}
          >
            <Minus weight="bold" className="w-2.5 h-2.5" />
          </button>
          <input
            type="range"
            min="50"
            max="200"
            step="5"
            value={metadata.zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label="Nivel de zoom"
            className={`hidden md:block w-20 h-[2px] rounded-none appearance-none cursor-pointer ${
              isLightFooter
                ? 'bg-[#111318]/20 accent-[#2F6BFF]'
                : 'bg-[#EDEFF5]/18 accent-[#22D3EE]'
            }`}
          />
          <button
            type="button"
            onClick={incrementZoom}
            title="Acercar"
            className={`h-5 w-5 rounded-[2px] flex items-center justify-center transition-colors cursor-pointer ${cellHoverClass}`}
          >
            <Plus weight="bold" className="w-2.5 h-2.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(100)}
            title="Restablecer zoom al 100%"
            className={`w-10 text-right font-mono text-[10.5px] font-semibold tabular-nums transition-colors cursor-pointer ${strongTextClass} ${
              isLightFooter ? 'hover:text-[#2F6BFF]' : 'hover:text-[#22D3EE]'
            }`}
          >
            {metadata.zoom}%
          </button>
        </div>
      </div>
    </footer>
  );
};
