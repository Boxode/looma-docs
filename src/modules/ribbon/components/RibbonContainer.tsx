import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { useTranslation } from '@/modules/document/hooks/useTranslation';
import { TranslationKey } from '@/shared/i18n/translations';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { extractActiveDocumentText } from '@/modules/editor/core/editorRef';
import { fileManager } from '@/modules/files/services/fileManager';
import { RibbonTab } from '@/modules/document/types';
import { TabInicio } from '../tabs/TabInicio';
import { TabInsertar } from '../tabs/TabInsertar';
import { TabDibujar } from '@/modules/drawing/components/TabDibujar';
import { TabDiseno } from '../tabs/TabDiseno';
import { TabDisposicion } from '@/modules/page-setup/components/TabDisposicion';
import { TabReferencias } from '../tabs/TabReferencias';
import { TabCorrespondencia } from '@/modules/mail-merge/components/TabCorrespondencia';
import { TabRevisar } from '../tabs/TabRevisar';
import { TabVista } from '../tabs/TabVista';
import { TabAyuda } from '@/modules/help/components/TabAyuda';
import { TabDisenoTabla } from '@/modules/tables/components/TabDisenoTabla';
import { TabDisposicionTabla } from '@/modules/tables/components/TabDisposicionTabla';
import { BackstageView } from '@/modules/backstage/components/BackstageView';
import { ResponsiveInstrumentDeck } from './ResponsiveInstrumentDeck';
import {
  ShareNetwork,
  CaretDown,
  CaretUp,
  Check,
  FileArrowDown,
  Printer,
  Copy,
  House,
  PlusSquare,
  PaintBrushBroad,
  Swatches,
  SlidersHorizontal,
  BookBookmark,
  EnvelopeSimple,
  SealCheck as SpellCheck,
  Monitor,
  Question,
  Table,
  FolderOpen,
  List,
  IconContext,
} from '@/shared/icons';

interface TabDef {
  id: RibbonTab;
  labelKey: TranslationKey;
  icon: React.ElementType;
  estWidth: number;
}

const BASE_TABS: TabDef[] = [
  { id: 'inicio', labelKey: 'tabHome', icon: House, estWidth: 70 },
  { id: 'insertar', labelKey: 'tabInsert', icon: PlusSquare, estWidth: 76 },
  { id: 'dibujar', labelKey: 'tabDraw', icon: PaintBrushBroad, estWidth: 74 },
  { id: 'diseno', labelKey: 'tabDesign', icon: Swatches, estWidth: 72 },
  { id: 'disposicion', labelKey: 'tabLayout', icon: SlidersHorizontal, estWidth: 96 },
  { id: 'referencias', labelKey: 'tabReferences', icon: BookBookmark, estWidth: 96 },
  { id: 'correspondencia', labelKey: 'tabMailings', icon: EnvelopeSimple, estWidth: 122 },
  { id: 'revisar', labelKey: 'tabReview', icon: SpellCheck, estWidth: 74 },
  { id: 'vista', labelKey: 'tabView', icon: Monitor, estWidth: 64 },
  { id: 'ayuda', labelKey: 'tabHelp', icon: Question, estWidth: 70 },
];

export const RibbonContainer: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    isTableActive,
    appTheme,
  } = useDocumentStore();

  const { t } = useTranslation();
  const isLightMode = appTheme === 'ivory';

  const [showArchivoBackstage, setShowArchivoBackstage] = useState(false);
  const [closingBackstage, setClosingBackstage] = useState(false);
  const closeBackstage = () => {
    if (closingBackstage) return;
    setClosingBackstage(true);
    window.setTimeout(() => {
      setShowArchivoBackstage(false);
      setClosingBackstage(false);
    }, 140);
  };
  const [isRibbonCollapsed, setIsRibbonCollapsed] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [showOverflowTabsMenu, setShowOverflowTabsMenu] = useState(false);
  const [tabsAreaWidth, setTabsAreaWidth] = useState<number>(1100);

  const rightMenusRef = useRef<HTMLDivElement>(null);
  const tabsAreaRef = useRef<HTMLDivElement>(null);
  const overflowMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (rightMenusRef.current && !rightMenusRef.current.contains(target)) {
        setShowShareMenu(false);
      }
      if (overflowMenuRef.current && !overflowMenuRef.current.contains(target)) {
        setShowOverflowTabsMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowShareMenu(false);
        setShowOverflowTabsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Medir el espacio real disponible para las pestañas del riel superior
  useLayoutEffect(() => {
    const el = tabsAreaRef.current;
    if (!el) return;
    const update = () => setTabsAreaWidth(el.clientWidth);
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setTabsAreaWidth(Math.floor(entry.contentRect.width));
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const allTabs = useMemo<TabDef[]>(() => {
    if (
      isTableActive ||
      activeTab === 'tabla' ||
      activeTab === 'tabla-diseno' ||
      activeTab === 'tabla-disposicion'
    ) {
      return [
        ...BASE_TABS,
        { id: 'tabla-diseno', labelKey: 'tabTableDesign', icon: Table, estWidth: 118 },
        { id: 'tabla-disposicion', labelKey: 'tabTableLayout', icon: SlidersHorizontal, estWidth: 136 },
      ];
    }
    return BASE_TABS;
  }, [isTableActive, activeTab]);

  // Calcular cuántas pestañas caben en línea; el resto pasa al menú hamburguesa (☰) sin solaparse jamás
  const { visibleTabs, overflowTabs } = useMemo(() => {
    const archivoWidth = 104;
    const hamburgerReserve = 96;
    const safetyMargin = 10;
    const totalNeeded = allTabs.reduce((sum, t) => sum + t.estWidth, 0);

    if (archivoWidth + totalNeeded + safetyMargin <= tabsAreaWidth) {
      return { visibleTabs: allTabs, overflowTabs: [] as TabDef[] };
    }

    const budget = Math.max(0, tabsAreaWidth - archivoWidth - hamburgerReserve - safetyMargin);
    let used = 0;
    const visible: TabDef[] = [];
    const overflow: TabDef[] = [];

    for (const tab of allTabs) {
      if (used + tab.estWidth <= budget) {
        visible.push(tab);
        used += tab.estWidth;
      } else {
        overflow.push(tab);
      }
    }

    return { visibleTabs: visible, overflowTabs: overflow };
  }, [allTabs, tabsAreaWidth]);

  const activeOverflowTab = useMemo(
    () => overflowTabs.find((t) => t.id === activeTab) ?? null,
    [overflowTabs, activeTab]
  );

  const dividerClass = isLightMode ? 'border-[#111318]/12' : 'border-[#EDEFF5]/10';
  const accentTextClass = isLightMode ? 'text-[#2F6BFF]' : 'text-[#22D3EE]';
  const dropdownShellClass = isLightMode
    ? 'bg-[#F7F5F0] border-[#111318]/22 text-[#111318] shadow-[0_20px_48px_-16px_rgba(17,19,24,0.25)]'
    : 'bg-[#0A0C12] border-[#EDEFF5]/20 text-[#EDEFF5] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.95)]';
  const dropdownItemHoverClass = isLightMode ? 'hover:bg-[#111318]/6' : 'hover:bg-white/[0.06]';

  return (
    <div
      editor-component="menu"
      className="looma-ribbon-shell flex flex-col select-none z-30 relative border-b border-[var(--looma-hairline)] bg-[var(--looma-chrome)] transition-colors"
    >
      {/* 1. Riel Arquitectónico de Sectores Numerados (Responsivo con Menú Hamburguesa ☰) */}
      <div
        data-tour="ribbon"
        className={`looma-ribbon-tabs h-9 flex items-center justify-between text-xs border-b transition-colors ${
          isLightMode
            ? 'bg-[#F2EFE9] border-[#111318]/12 text-[#3F4452]'
            : 'bg-[#07080B] border-[#EDEFF5]/10 text-[#B4BACB]'
        }`}
      >
        <div ref={tabsAreaRef} className="flex items-center h-full flex-1 min-w-0">
          {/* Botón Archivo estilo tecla mecánica AI Star */}
          <div className={`h-full flex items-center px-2.5 border-r shrink-0 ${dividerClass}`}>
            <button
              type="button"
              onClick={() => setShowArchivoBackstage(true)}
              data-tour="file-button"
              className="looma-keycap-primary h-6 px-2.5 text-[10px]"
            >
              <FolderOpen weight="bold" className="w-3 h-3" />
              <span>{t('tabFile')}</span>
            </button>
          </div>

          {/* Pestañas visibles en el ancho actual (con recorte limpio para evitar cualquier solapamiento) */}
          <div className="flex items-center h-full min-w-0 overflow-hidden">
            {visibleTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (isRibbonCollapsed) setIsRibbonCollapsed(false);
                  }}
                  className={`flex items-center gap-1 px-2 h-full rounded-none transition-colors duration-100 relative cursor-pointer ${
                    isActive
                      ? isLightMode
                        ? 'bg-[#2F6BFF]/8 text-[#111318] font-semibold'
                        : 'bg-[#22D3EE]/8 text-[#EDEFF5] font-semibold'
                      : isLightMode
                      ? 'text-[#3F4452] hover:bg-[#111318]/5 hover:text-[#111318] font-medium'
                      : 'text-[#8A90A2] hover:bg-white/[0.04] hover:text-[#EDEFF5] font-medium'
                  }`}
                >
                  <Icon
                    weight={isActive ? 'duotone' : 'regular'}
                    className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                      isActive
                        ? accentTextClass
                        : isLightMode
                        ? 'text-[#676D7D]'
                        : 'text-[#8A90A2]'
                    }`}
                  />
                  <span className="text-[11px] whitespace-nowrap">{t(tab.labelKey)}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 bottom-0 h-[2px] ${
                        isLightMode ? 'bg-[#2F6BFF]' : 'bg-[#22D3EE]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Menú Hamburguesa / Overflow de Sectores cuando la ventana se reduce */}
          {overflowTabs.length > 0 && (
            <div ref={overflowMenuRef} className={`relative h-full border-l shrink-0 ${dividerClass}`}>
              <button
                type="button"
                onClick={() => {
                  setShowOverflowTabsMenu((prev) => !prev);
                  setShowShareMenu(false);
                }}
                aria-expanded={showOverflowTabsMenu}
                title="Más secciones de herramientas"
                className={`h-full px-2.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors cursor-pointer relative ${
                  activeOverflowTab || showOverflowTabsMenu
                    ? isLightMode
                      ? 'bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold'
                      : 'bg-[#22D3EE]/10 text-[#22D3EE] font-semibold'
                    : isLightMode
                    ? 'text-[#3F4452] hover:bg-[#111318]/5 hover:text-[#111318]'
                    : 'text-[#B4BACB] hover:bg-white/[0.05] hover:text-[#EDEFF5]'
                }`}
              >
                <List weight="bold" className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">
                  {activeOverflowTab ? t(activeOverflowTab.labelKey) : t('tabMore')}
                </span>
                <CaretDown
                  className={`w-2.5 h-2.5 opacity-70 transition-transform ${
                    showOverflowTabsMenu ? 'rotate-180' : ''
                  }`}
                />
                {activeOverflowTab && (
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-[2px] ${
                      isLightMode ? 'bg-[#2F6BFF]' : 'bg-[#22D3EE]'
                    }`}
                  />
                )}
              </button>

              {showOverflowTabsMenu && (
                <div
                  className={`absolute top-full left-0 mt-px rounded-none border z-50 w-56 text-xs animate-dropdown ${dropdownShellClass}`}
                >
                  <div
                    className={`px-3 py-1.5 border-b font-mono text-[9.5px] uppercase tracking-[0.14em] opacity-60 ${dividerClass}`}
                  >
                    {t('tabSectorsHeader')}
                  </div>
                  <div className={`divide-y ${isLightMode ? 'divide-[#111318]/10' : 'divide-[#EDEFF5]/10'}`}>
                    {overflowTabs.map((tab) => {
                      const isActive = activeTab === tab.id;
                      const Icon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(tab.id);
                            if (isRibbonCollapsed) setIsRibbonCollapsed(false);
                            setShowOverflowTabsMenu(false);
                          }}
                          className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors cursor-pointer ${
                            isActive
                              ? isLightMode
                                ? 'bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold'
                                : 'bg-[#22D3EE]/12 text-[#22D3EE] font-semibold'
                              : dropdownItemHoverClass
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Icon weight="duotone" className="w-3.5 h-3.5" />
                            <span>{t(tab.labelKey)}</span>
                          </span>
                          {isActive && <Check weight="bold" className="w-3.5 h-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Lado derecho: Exportar y Contraer (Notas y Edición están integrados en Revisar y Vista) */}
        <div ref={rightMenusRef} className="flex items-center h-full relative shrink-0 z-40">
          {/* Menú Exportar */}
          <div className={`relative h-full border-l ${dividerClass}`}>
            <button
              type="button"
              onClick={() => {
                setShowShareMenu((prev) => !prev);
                setShowOverflowTabsMenu(false);
              }}
              title="Exportar documento"
              className={`h-full px-2.5 sm:px-3 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                isLightMode
                  ? 'bg-[#2F6BFF]/10 hover:bg-[#2F6BFF]/16 text-[#2F6BFF]'
                  : 'bg-[#22D3EE]/10 hover:bg-[#22D3EE]/16 text-[#22D3EE]'
              }`}
            >
              <ShareNetwork weight="duotone" className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('exportBtn')}</span>
              <CaretDown className="w-2.5 h-2.5 opacity-75" />
            </button>

            {showShareMenu && (
              <div
                className={`absolute top-full right-0 mt-px rounded-none border z-[80] w-56 text-xs animate-dropdown ${dropdownShellClass}`}
              >
                <div
                  className={`px-3 py-1.5 border-b font-mono text-[9.5px] uppercase tracking-[0.14em] opacity-60 ${dividerClass}`}
                >
                  Exportación directa
                </div>
                <div className={`divide-y ${isLightMode ? 'divide-[#111318]/10' : 'divide-[#EDEFF5]/10'}`}>
                  <button
                    type="button"
                    onClick={async () => {
                      setShowShareMenu(false);
                      try {
                        await fileManager.saveDocumentAs();
                      } catch (err) {
                        useToastStore.getState().showToast({
                          type: 'error',
                          title: 'Error al guardar .DOCX',
                          description: err instanceof Error ? err.message : String(err),
                        });
                      }
                    }}
                    className={`w-full px-3 py-2 flex items-center gap-2 text-left transition-colors cursor-pointer ${dropdownItemHoverClass}`}
                  >
                    <FileArrowDown weight="duotone" className={`w-4 h-4 ${accentTextClass}`} />
                    <span>Guardar copia .DOCX</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setShowShareMenu(false);
                      try {
                        await fileManager.exportPdf();
                      } catch (err) {
                        useToastStore.getState().showToast({
                          type: 'error',
                          title: 'Error al exportar PDF',
                          description: err instanceof Error ? err.message : String(err),
                        });
                      }
                    }}
                    className={`w-full px-3 py-2 flex items-center gap-2 text-left transition-colors cursor-pointer ${dropdownItemHoverClass}`}
                  >
                    <Printer weight="duotone" className={`w-4 h-4 ${accentTextClass}`} />
                    <span>Exportar como PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const fullText = extractActiveDocumentText();
                      if (fullText && navigator.clipboard?.writeText) {
                        navigator.clipboard.writeText(fullText).catch(() => {});
                        useToastStore.getState().showToast({
                          type: 'success',
                          title: 'Texto copiado',
                          description: 'Todo el contenido del documento se copió al portapapeles.',
                        });
                      } else {
                        executeCommand.selectAll();
                        executeCommand.copy();
                      }
                      setShowShareMenu(false);
                    }}
                    className={`w-full px-3 py-2 flex items-center gap-2 text-left transition-colors cursor-pointer ${dropdownItemHoverClass}`}
                  >
                    <Copy weight="duotone" className={`w-4 h-4 ${accentTextClass}`} />
                    <span>Copiar todo el texto</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Contraer / Expandir Deck de Instrumentos */}
          <button
            type="button"
            onClick={() => setIsRibbonCollapsed(!isRibbonCollapsed)}
            title={isRibbonCollapsed ? 'Expandir barra de instrumentos' : 'Contraer barra de instrumentos'}
            className={`h-full w-8 sm:w-9 flex items-center justify-center border-l ${dividerClass} transition-colors cursor-pointer ${
              isLightMode
                ? 'hover:bg-[#111318]/6 text-[#3F4452]'
                : 'hover:bg-white/[0.06] text-[#8A90A2] hover:text-[#EDEFF5]'
            }`}
          >
            {isRibbonCollapsed ? (
              <CaretDown weight="bold" className="w-3 h-3" />
            ) : (
              <CaretUp weight="bold" className="w-3 h-3" />
            )}
          </button>
        </div>
      </div>

      {/* 2. Estación de Instrumentos Looma con Colapso Progresivo por Secciones (estilo Word) */}
      {!isRibbonCollapsed && (
        <IconContext.Provider value={{ weight: 'duotone' }}>
          <ResponsiveInstrumentDeck
            activeTabKey={activeTab}
            className="looma-instrument-deck looma-ribbon-commands looma-theme-surface h-[92px] px-2.5 py-1.5 flex items-stretch relative overflow-visible transition-colors"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute left-0 inset-y-2 w-[2px] ${
                isLightMode ? 'bg-[#2F6BFF]' : 'bg-[#22D3EE]'
              }`}
            />
            <div key={activeTab} data-tour="deck" className="animate-ribbon-tab flex items-stretch w-full h-full pl-1">
              {activeTab === 'inicio' && <TabInicio />}
              {activeTab === 'insertar' && <TabInsertar />}
              {activeTab === 'dibujar' && <TabDibujar />}
              {activeTab === 'diseno' && <TabDiseno />}
              {activeTab === 'disposicion' && <TabDisposicion />}
              {activeTab === 'referencias' && <TabReferencias />}
              {activeTab === 'correspondencia' && <TabCorrespondencia />}
              {activeTab === 'revisar' && <TabRevisar />}
              {activeTab === 'vista' && <TabVista />}
              {activeTab === 'ayuda' && <TabAyuda />}
              {(activeTab === 'tabla' || activeTab === 'tabla-diseno') && <TabDisenoTabla />}
              {activeTab === 'tabla-disposicion' && <TabDisposicionTabla />}
            </div>
          </ResponsiveInstrumentDeck>
        </IconContext.Provider>
      )}

      {/* Centro de Documentos (Archivo) */}
      {showArchivoBackstage && (
        <div className={closingBackstage ? 'animate-backstage-out' : undefined}>
          <BackstageView onClose={closeBackstage} />
        </div>
      )}
    </div>
  );
};
