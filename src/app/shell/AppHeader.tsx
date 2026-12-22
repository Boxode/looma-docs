import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { useAiMcpStore } from '@/modules/ai-assistant/store/useAiMcpStore';
import { AI_ENABLED } from '@/shared/config/edition';
import { useAccountStore } from '@/modules/account/store/useAccountStore';
import { useTranslation } from '@/modules/document/hooks/useTranslation';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { fileManager } from '@/modules/files/services/fileManager';
import { windowBridge } from '@/shared/native/windowBridge';
import { LoomaStar, LoomaWordmark } from '@/shared/brand/LoomaMarks';
import { LoomaAppTheme } from '@/modules/document/types';
import { WindowControls } from '@/shared/ui/WindowControls';
import {
  FloppyDisk,
  ArrowCounterClockwise,
  ArrowClockwise,
  MagnifyingGlass,
  SunHorizon,
  MoonStars,
  Palette,
  FilePdf,
  FileDoc,
  SealCheck,
  Ruler,
  Keyboard,
  ArrowRight,
  Sparkle,
} from '@/shared/icons';

interface AppHeaderProps {
  isAutoSaveEnabled: boolean;
  onToggleAutoSave: () => void;
}

const THEME_ORDER: LoomaAppTheme[] = ['cosmic', 'ivory', 'graphite', 'luminous'];
const THEME_LABELS: Record<LoomaAppTheme, string> = {
  cosmic: 'Obsidiana',
  ivory: 'Estelar',
  graphite: 'Pizarra',
  luminous: 'Constelación',
};

export const AppHeader: React.FC<AppHeaderProps> = ({
  isAutoSaveEnabled,
  onToggleAutoSave,
}) => {
  const {
    metadata,
    canUndo,
    canRedo,
    openNavigationTab,
    appTheme,
    setAppTheme,
    authorName,
    showRuler,
    setShowRuler,
    setShowSpellcheckModal,
    openHelp,
  } = useDocumentStore();
  const { showToast } = useToastStore();
  const { isPanelOpen: isAiOpen, setPanelOpen: setAiOpen } = useAiMcpStore();
  const accountUser = useAccountStore((s) => s.user);
  const { t, uiLanguage, setUiLanguage } = useTranslation();

  const [globalSearch, setGlobalSearch] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
    };
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchFocused(true);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleShortcut);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleShortcut);
    };
  }, []);

  const authorInitials = useMemo(() => {
    const words = authorName.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'LD';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  }, [authorName]);

  const handleCycleTheme = () => {
    const idx = THEME_ORDER.indexOf(appTheme);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    setAppTheme(next);
    showToast(
      {
        title: `Polaridad: ${THEME_LABELS[next]}`,
        description: 'Superficie visual actualizada en Looma Docs.',
        type: 'success',
      },
      2200
    );
  };

  const quickCommands = useMemo(
    () => [
      {
        id: 'save-docx',
        index: '01',
        label: 'Guardar documento (.docx)',
        shortcut: 'CTRL+S',
        icon: FileDoc,
        action: () => fileManager.saveDocument(),
      },
      {
        id: 'export-pdf',
        index: '02',
        label: 'Exportar PDF de precisión',
        shortcut: 'CTRL+P',
        icon: FilePdf,
        action: () => fileManager.exportPdf(),
      },
      {
        id: 'spellcheck',
        index: '03',
        label: 'Corrector ortográfico y estilo',
        shortcut: 'F7',
        icon: SealCheck,
        action: () => setShowSpellcheckModal(true),
      },
      {
        id: 'ruler',
        index: '04',
        label: showRuler ? 'Ocultar regla graduada' : 'Mostrar regla graduada',
        shortcut: 'VISTA',
        icon: Ruler,
        action: () => {
          setShowRuler(!showRuler);
          executeCommand.toggleRuler();
        },
      },
      {
        id: 'theme',
        index: '05',
        label: `Cambiar polaridad (${THEME_LABELS[appTheme]})`,
        shortcut: 'TEMA',
        icon: Palette,
        action: () => handleCycleTheme(),
      },
      {
        id: 'help',
        index: '06',
        label: 'Guía rápida y atajos',
        shortcut: 'F1',
        icon: Keyboard,
        action: () => openHelp('help'),
      },
    ],
    [showRuler, appTheme]
  );

  const filteredCommands = useMemo(() => {
    const q = globalSearch.trim().toLowerCase().replace(/^\//, '');
    if (!q) return quickCommands.slice(0, 5);
    return quickCommands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) || cmd.shortcut.toLowerCase().includes(q)
    );
  }, [globalSearch, quickCommands]);

  const handleHeaderDoubleClick = async (e: React.MouseEvent) => {
    if (
      (e.target as HTMLElement).closest(
        'button, input, form, a, [data-tauri-drag-region="false"]'
      )
    ) {
      return;
    }
    await windowBridge.toggleMaximize();
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;

    if (q.startsWith('/') && filteredCommands.length > 0) {
      filteredCommands[0].action();
      setGlobalSearch('');
      setIsSearchFocused(false);
      return;
    }

    openNavigationTab('search');
    executeCommand.search(q);
    setIsSearchFocused(false);
  };

  const isLightHeader = appTheme === 'ivory';
  const isConstellation = appTheme === 'luminous';
  const cleanTitle = metadata.title.replace(' - Looma Docs', '');

  return (
    <header
      editor-component="menu"
      data-tour="header"
      data-tauri-drag-region
      onDoubleClick={handleHeaderDoubleClick}
      className={`h-11 relative flex items-center justify-between text-xs select-none z-40 titlebar-drag-region cursor-default border-b transition-colors ${
        isLightHeader
          ? 'bg-[#F6F2EA] border-[#11162B]/12 text-[#11162B]'
          : isConstellation
          ? 'bg-[#061124] border-[#7DD3FC]/16 text-[#EBF4FF]'
          : 'bg-[#0A0C12] border-[#EDEFF5]/12 text-[#EDEFF5]'
      }`}
    >
      {/* Filete especular superior sutil (estilo Command Dock de looma-one-website) */}
      {!isLightHeader && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent ${
            isConstellation ? 'via-[#38BDF8]/45' : 'via-[#FFF4E0]/25'
          } to-transparent`}
        />
      )}
      {isLightHeader && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-12 bottom-0 h-px bg-gradient-to-r from-transparent via-[#B08E5C]/45 to-transparent"
        />
      )}

      {/* Lado Izquierdo: Celdas arquitectónicas separadas por filetes de 1px */}
      <div
        className="flex items-center h-full z-10 min-w-0 shrink titlebar-no-drag"
        data-tauri-drag-region="false"
      >
        {/* Celda 01: Marca oficial Looma Docs */}
        <div
          className={`h-full flex items-center px-2.5 sm:px-3.5 border-r shrink-0 ${
            isLightHeader ? 'border-[#111318]/12' : 'border-[#EDEFF5]/10'
          }`}
        >
          <LoomaWordmark size="sm" showLogo variant={isLightHeader ? 'light' : 'dark'} />
        </div>

        {/* Celda 02: Acciones mecánicas rápidas (Guardar / Deshacer / Rehacer) */}
        <div
          className={`h-full flex items-center px-1 sm:px-1.5 gap-0.5 border-r shrink-0 ${
            isLightHeader ? 'border-[#111318]/12' : 'border-[#EDEFF5]/10'
          }`}
        >
          <button
            type="button"
            onClick={() => fileManager.saveDocument()}
            title="Guardar documento (Ctrl+S)"
            className={`h-7 w-7 rounded-[2px] flex items-center justify-center border border-transparent transition-colors cursor-pointer ${
              isLightHeader
                ? 'text-[#2F6BFF] hover:bg-[#2F6BFF]/10 hover:border-[#2F6BFF]/30'
                : 'text-[#22D3EE] hover:bg-[#22D3EE]/12 hover:border-[#22D3EE]/35'
            }`}
          >
            <FloppyDisk weight="duotone" className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => executeCommand.undo()}
            title="Deshacer (Ctrl+Z)"
            disabled={!canUndo}
            className={`h-7 w-7 rounded-[2px] flex items-center justify-center border border-transparent transition-colors ${
              canUndo
                ? isLightHeader
                  ? 'text-[#111318] hover:bg-[#111318]/8 hover:border-[#111318]/18 cursor-pointer'
                  : 'text-[#EDEFF5] hover:bg-white/[0.07] hover:border-[#EDEFF5]/18 cursor-pointer'
                : isLightHeader
                ? 'text-[#111318]/25 cursor-not-allowed'
                : 'text-[#EDEFF5]/22 cursor-not-allowed'
            }`}
          >
            <ArrowCounterClockwise weight="bold" className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => executeCommand.redo()}
            title="Rehacer (Ctrl+Y)"
            disabled={!canRedo}
            className={`h-7 w-7 rounded-[2px] flex items-center justify-center border border-transparent transition-colors ${
              canRedo
                ? isLightHeader
                  ? 'text-[#111318] hover:bg-[#111318]/8 hover:border-[#111318]/18 cursor-pointer'
                  : 'text-[#EDEFF5] hover:bg-white/[0.07] hover:border-[#EDEFF5]/18 cursor-pointer'
                : isLightHeader
                ? 'text-[#111318]/25 cursor-not-allowed'
                : 'text-[#EDEFF5]/22 cursor-not-allowed'
            }`}
          >
            <ArrowClockwise weight="bold" className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Celda 03: Ruta monoespaciada del documento + estado de autoguardado */}
        <div className="hidden sm:flex items-center gap-2 px-2.5 lg:px-3 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 max-w-[130px] md:max-w-[170px] lg:max-w-[240px]">
            <span
              className={`hidden xl:inline font-mono text-[10.5px] ${
                isLightHeader ? 'text-[#676D7D]' : 'text-[#8A90A2]'
              }`}
            >
              ~/docs/
            </span>
            <span
              className={`font-mono text-[11px] font-medium truncate tracking-tight ${
                isLightHeader ? 'text-[#111318]' : 'text-[#EDEFF5]'
              }`}
              title={cleanTitle}
            >
              {cleanTitle}
            </span>
            {metadata.isModified && (
              <span
                title="Cambios sin guardar en disco"
                className={`w-1.5 h-1.5 shrink-0 ${
                  isLightHeader ? 'bg-[#2F6BFF]' : 'bg-[#FFF4E0]'
                }`}
              />
            )}
          </div>

          <button
            type="button"
            onClick={onToggleAutoSave}
            title={
              isAutoSaveEnabled
                ? 'Autoguardado activo (clic para pausar)'
                : 'Autoguardado pausado (clic para activar)'
            }
            className={`hidden sm:inline-flex items-center gap-1.5 h-5 px-2 rounded-[2px] border font-mono text-[9.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer ${
              isAutoSaveEnabled
                ? isLightHeader
                  ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#047857]'
                  : 'border-[#10B981]/35 bg-[#10B981]/10 text-[#6EE7B7]'
                : isLightHeader
                ? 'border-[#111318]/18 bg-transparent text-[#676D7D]'
                : 'border-[#EDEFF5]/14 bg-transparent text-[#8A90A2]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 ${
                isAutoSaveEnabled ? 'bg-[#10B981] looma-beacon' : 'bg-current opacity-40'
              }`}
            />
            <span>AUTO</span>
          </button>
        </div>
      </div>

      {/* Centro: Paleta de Comandos Arquitectónica (Flex responsivo sin colisiones) */}
      <div
        ref={searchBoxRef}
        data-tour="search"
        className="flex-1 max-w-sm lg:max-w-md mx-2 lg:mx-4 hidden md:block min-w-[170px] pointer-events-auto titlebar-no-drag z-50"
        data-tauri-drag-region="false"
      >
        <form onSubmit={handleGlobalSearch} className="w-full relative">
          <div className="relative flex items-center">
            <span className="absolute left-2.5 pointer-events-none flex items-center">
              <LoomaStar size={12} glow={!isLightHeader} />
            </span>
            <input
              ref={searchInputRef}
              type="text"
              value={globalSearch}
              onFocus={() => setIsSearchFocused(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setIsSearchFocused(true);
              }}
              placeholder={t('searchPlaceholder')}
              className={`w-full h-7 pl-8 pr-14 rounded-[2px] font-mono text-[11px] focus:outline-none transition-colors border ${
                isLightHeader
                  ? 'bg-[#F7F5F0] border-[#111318]/18 hover:border-[#2F6BFF]/50 focus:border-[#2F6BFF] text-[#111318] placeholder:text-[#676D7D]'
                  : 'bg-[#07080B] border-[#EDEFF5]/14 hover:border-[#EDEFF5]/28 focus:border-[#22D3EE] text-[#EDEFF5] placeholder:text-[#8A90A2]'
              }`}
            />
            <span
              aria-hidden="true"
              className={`absolute right-2 pointer-events-none px-1 py-0.5 font-mono text-[9px] tracking-[0.08em] border ${
                isLightHeader
                  ? 'border-[#111318]/15 bg-[#EAE5DC] text-[#676D7D]'
                  : 'border-[#EDEFF5]/14 bg-[#0E1118] text-[#8A90A2]'
              }`}
            >
              ^K
            </span>
          </div>

          {/* Drawer desplegable de comandos — 0px de radio, filetes estrictos 1px */}
          {isSearchFocused && (
            <div
              className={`absolute top-full left-0 right-0 mt-1 rounded-none text-xs animate-dropdown overflow-hidden border ${
                isLightHeader
                  ? 'bg-[#F7F5F0] border-[#111318]/22 shadow-[0_20px_48px_-16px_rgba(17,19,24,0.28)] text-[#111318]'
                  : 'bg-[#0A0C12] border-[#EDEFF5]/20 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.95)] text-[#EDEFF5]'
              }`}
            >
              {globalSearch.trim() && !globalSearch.trim().startsWith('/') && (
                <button
                  type="submit"
                  className={`w-full px-3 py-2 flex items-center justify-between text-left border-b transition-colors cursor-pointer ${
                    isLightHeader
                      ? 'hover:bg-[#2F6BFF]/8 border-[#111318]/12'
                      : 'hover:bg-[#22D3EE]/10 border-[#EDEFF5]/10'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MagnifyingGlass
                      weight="duotone"
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isLightHeader ? 'text-[#2F6BFF]' : 'text-[#22D3EE]'
                      }`}
                    />
                    <span className="truncate font-mono text-[11px]">
                      BUSCAR “
                      <strong className={isLightHeader ? 'text-[#111318]' : 'text-[#FFF4E0]'}>
                        {globalSearch.trim()}
                      </strong>
                      ”
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                </button>
              )}

              <div
                className={`px-3 py-1.5 flex items-center justify-between border-b font-mono text-[9.5px] uppercase tracking-[0.14em] ${
                  isLightHeader
                    ? 'bg-[#EAE5DC]/70 border-[#111318]/10 text-[#676D7D]'
                    : 'bg-[#07080B] border-[#EDEFF5]/10 text-[#8A90A2]'
                }`}
              >
                <span>COMANDOS LOOMA</span>
                <span>ENTER</span>
              </div>

              {filteredCommands.length > 0 ? (
                <div className={`divide-y ${isLightHeader ? 'divide-[#111318]/8' : 'divide-[#EDEFF5]/8'}`}>
                  {filteredCommands.map((cmd) => {
                    const Icon = cmd.icon;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        onClick={() => {
                          cmd.action();
                          setGlobalSearch('');
                          setIsSearchFocused(false);
                        }}
                        className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors cursor-pointer ${
                          isLightHeader ? 'hover:bg-[#111318]/5' : 'hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-[10px] opacity-45">{cmd.index}</span>
                          <Icon
                            weight="duotone"
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isLightHeader ? 'text-[#2F6BFF]' : 'text-[#22D3EE]'
                            }`}
                          />
                          <span className="truncate text-[11.5px]">{cmd.label}</span>
                        </div>
                        <span
                          className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
                            isLightHeader
                              ? 'bg-[#EAE5DC] text-[#3F4452] border-[#111318]/14'
                              : 'bg-[#0E1118] text-[#8A90A2] border-[#EDEFF5]/12'
                          }`}
                        >
                          {cmd.shortcut}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-3 py-2.5 font-mono text-[10.5px] opacity-70">
                  ENTER PARA BUSCAR EN EL DOCUMENTO
                </div>
              )}
            </div>
          )}
        </form>
      </div>

      {/* Lado Derecho: Búsqueda compacta (< md), Polaridad Visual, Monograma y Controles */}
      <div
        className="flex items-center h-full z-10 shrink-0 titlebar-no-drag"
        data-tauri-drag-region="false"
      >
        <div
          className={`h-full flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 border-l ${
            isLightHeader ? 'border-[#111318]/12' : 'border-[#EDEFF5]/10'
          }`}
        >
          <button
            type="button"
            onClick={() => openNavigationTab('search')}
            title="Buscar en el documento (Ctrl+F)"
            className={`md:hidden h-7 w-7 rounded-[2px] border flex items-center justify-center transition-colors cursor-pointer ${
              isLightHeader
                ? 'bg-[#F7F5F0] border-[#111318]/16 hover:border-[#2F6BFF] text-[#111318]'
                : 'bg-[#0E1118] border-[#EDEFF5]/14 hover:border-[#22D3EE] text-[#EDEFF5]'
            }`}
          >
            <MagnifyingGlass weight="bold" className="w-3.5 h-3.5" />
          </button>

          {AI_ENABLED && (
          <button
            type="button"
            onClick={() => setAiOpen(!isAiOpen)}
            data-tour="ai-button"
            title="Asistente IA, Memoria y Servidores MCP (Ctrl+Shift+I)"
            className={`h-7 px-2 rounded-[2px] border flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
              isAiOpen
                ? isLightHeader
                  ? 'bg-[#2F6BFF] border-[#2F6BFF] text-white'
                  : 'bg-[#22D3EE] border-[#22D3EE] text-[#07080B]'
                : isLightHeader
                ? 'bg-[#F7F5F0] border-[#111318]/16 hover:border-[#2F6BFF] text-[#2F6BFF]'
                : 'bg-[#0E1118] border-[#EDEFF5]/14 hover:border-[#22D3EE] text-[#22D3EE]'
            }`}
          >
            <Sparkle weight="duotone" className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">IA · MCP</span>
          </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = uiLanguage === 'es' ? 'en' : 'es';
              setUiLanguage(next);
              showToast(
                {
                  title: next === 'en' ? 'Language: English' : 'Idioma: Español',
                  description:
                    next === 'en'
                      ? 'Interface & live spellcheck switched to English.'
                      : 'Interfaz y ortografía en vivo cambiados a Español.',
                  type: 'success',
                },
                2200
              );
            }}
            title={uiLanguage === 'es' ? 'Switch to English (ES/EN)' : 'Cambiar a Español (EN/ES)'}
            className={`h-7 px-2 rounded-[2px] border flex items-center font-mono text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
              isLightHeader
                ? 'bg-[#F7F5F0] border-[#111318]/16 hover:border-[#2F6BFF] text-[#111318]'
                : 'bg-[#0E1118] border-[#EDEFF5]/14 hover:border-[#22D3EE] text-[#EDEFF5]'
            }`}
          >
            {uiLanguage.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={handleCycleTheme}
            title={`Polaridad actual: ${THEME_LABELS[appTheme]} (clic para cambiar)`}
            className={`h-7 px-2 rounded-[2px] border flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
              isLightHeader
                ? 'bg-[#F7F5F0] border-[#111318]/16 hover:border-[#2F6BFF] text-[#111318]'
                : 'bg-[#0E1118] border-[#EDEFF5]/14 hover:border-[#22D3EE] text-[#EDEFF5]'
            }`}
          >
            {appTheme === 'cosmic' || appTheme === 'graphite' ? (
              <MoonStars weight="duotone" className="w-3.5 h-3.5 text-[#22D3EE]" />
            ) : (
              <SunHorizon
                weight="duotone"
                className={`w-3.5 h-3.5 ${isLightHeader ? 'text-[#2F6BFF]' : 'text-[#22D3EE]'}`}
              />
            )}
            <span className="hidden xl:inline">{THEME_LABELS[appTheme]}</span>
          </button>

          <button
            type="button"
            onClick={() => useAccountStore.getState().setDialogOpen(true)}
            title={`${authorName} · ${accountUser ? 'Cuenta de Looma' : 'Perfil local (clic para iniciar sesión)'}`}
            className={`hidden sm:flex cursor-pointer h-7 w-7 rounded-[2px] border items-center justify-center font-mono text-[10px] font-semibold tracking-wider ${
              isLightHeader
                ? 'border-[#2F6BFF]/35 bg-[#2F6BFF]/10 text-[#2F6BFF]'
                : 'border-[#22D3EE]/35 bg-[#22D3EE]/10 text-[#22D3EE]'
            }`}
          >
            {accountUser?.avatarUrl ? <img src={accountUser.avatarUrl} alt="" className="h-full w-full rounded-[1px] object-cover" /> : authorInitials}
          </button>
        </div>

        <WindowControls light={isLightHeader} />
      </div>
    </header>
  );
};
