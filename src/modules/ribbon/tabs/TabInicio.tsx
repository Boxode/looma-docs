import React, { useState, useRef, useEffect } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import {
  ClipboardText,
  TextAa,
  TextAlignLeft,
  Swatches,
  MagnifyingGlass,
} from '@/shared/icons';
import { InstrumentGroup } from '../components/ResponsiveInstrumentDeck';
import {
  ClipboardGroup,
  FontGroup,
  ParagraphGroup,
  StylesGroup,
  EditingAndVoiceGroup,
  HomeDialogs,
  HomeDialogType,
  QuickStylePreset,
} from './inicio';

export const TabInicio: React.FC = () => {
  const { setFormatting } = useDocumentStore();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [activeDialog, setActiveDialog] = useState<HomeDialogType>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-looma-group-flyout]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleMenu = (menuName: string) => {
    setOpenDropdown((prev) => (prev === menuName ? null : menuName));
  };

  const closeMenus = () => setOpenDropdown(null);

  const applyFontFamily = (fontLabel: string, fontFamily: string) => {
    setFormatting({ fontFamily: fontLabel });
    executeCommand.font(fontFamily);
    setOpenDropdown(null);
  };

  const applyFontSize = (size: number) => {
    const clamped = Math.max(6, Math.min(96, size));
    setFormatting({ fontSize: clamped });
    executeCommand.size(clamped);
    setOpenDropdown(null);
  };

  const applyStylePreset = (st: QuickStylePreset) => {
    setFormatting({
      fontFamily: st.font,
      fontSize: st.size,
      bold: st.bold,
      italic: st.italic,
      color: st.color,
      titleLevel: st.level,
    });
    executeCommand.applyQuickStyle(st.id);
    setOpenDropdown(null);
  };

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs text-neutral-800"
    >
      {/* Orden de colapso estilo Microsoft Word:
          priority 5 (Edición) -> 4 (Estilos) -> 3 (Portapapeles) -> 2 (Párrafo) -> 1 (Fuente) */}
      <InstrumentGroup
        id="inicio-portapapeles"
        label="Portapapeles"
        icon={ClipboardText}
        expandedWidth={155}
        priority={3}
      >
        <ClipboardGroup
          openDropdown={openDropdown}
          toggleMenu={toggleMenu}
          closeMenus={closeMenus}
          onOpenDialog={setActiveDialog}
        />
      </InstrumentGroup>

      <InstrumentGroup
        id="inicio-fuente"
        label="Fuente"
        icon={TextAa}
        expandedWidth={315}
        priority={1}
      >
        <FontGroup
          openDropdown={openDropdown}
          toggleMenu={toggleMenu}
          closeMenus={closeMenus}
          onApplyFontFamily={applyFontFamily}
          onApplyFontSize={applyFontSize}
          onOpenDialog={setActiveDialog}
        />
      </InstrumentGroup>

      <InstrumentGroup
        id="inicio-parrafos"
        label="Párrafo"
        icon={TextAlignLeft}
        expandedWidth={255}
        priority={2}
      >
        <ParagraphGroup
          openDropdown={openDropdown}
          toggleMenu={toggleMenu}
          closeMenus={closeMenus}
          onOpenDialog={setActiveDialog}
        />
      </InstrumentGroup>

      <InstrumentGroup
        id="inicio-estilos"
        label="Estilos"
        icon={Swatches}
        expandedWidth={330}
        priority={4}
      >
        <StylesGroup
          openDropdown={openDropdown}
          toggleMenu={toggleMenu}
          closeMenus={closeMenus}
          onApplyStylePreset={applyStylePreset}
          onOpenDialog={setActiveDialog}
        />
      </InstrumentGroup>

      <InstrumentGroup
        id="inicio-edicion"
        label="Edición"
        icon={MagnifyingGlass}
        expandedWidth={165}
        priority={5}
      >
        <EditingAndVoiceGroup
          openDropdown={openDropdown}
          toggleMenu={toggleMenu}
          closeMenus={closeMenus}
        />
      </InstrumentGroup>

      <HomeDialogs
        activeDialog={activeDialog}
        onClose={() => setActiveDialog(null)}
        onApplyFontFamily={applyFontFamily}
        onApplyFontSize={applyFontSize}
        onApplyStylePreset={applyStylePreset}
      />
    </div>
  );
};
