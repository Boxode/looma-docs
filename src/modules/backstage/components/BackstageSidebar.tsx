import React from 'react';
import {
  ArrowLeft,
  House,
  PlusCircle,
  FolderOpen,
  Info,
  FloppyDisk,
  Printer,
  ShareNetwork,
  FileArrowDown,
  UserCircle,
  SlidersHorizontal,
} from '@/shared/icons';
import { LoomaStar } from '@/shared/brand/LoomaMarks';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { BackstageSection } from '../types';

interface BackstageSidebarProps {
  activeSection: BackstageSection;
  onSelectSection: (section: BackstageSection) => void;
  onClose: () => void;
  onGuardar: () => Promise<void>;
  onAbrir: () => Promise<void>;
}

export const BackstageSidebar: React.FC<BackstageSidebarProps> = ({
  activeSection,
  onSelectSection,
  onClose,
  onGuardar,
  onAbrir,
}) => {
  const { appTheme } = useDocumentStore();
  const isLightMode = appTheme === 'ivory';
  const dividerClass = isLightMode ? 'border-[#111318]/12' : 'border-[#EDEFF5]/10';
  const accentTextClass = isLightMode ? 'text-[#2F6BFF]' : 'text-[#22D3EE]';

  const navItemClass = (section?: BackstageSection) => {
    const isActive = section ? activeSection === section : false;
    return `group relative w-full flex items-center justify-between px-3.5 py-2.5 text-left text-[12.5px] rounded-none border-l-2 transition-colors duration-100 cursor-pointer ${
      isActive
        ? 'border-[var(--looma-accent)] bg-[var(--looma-accent-soft)] text-[var(--looma-text)] font-semibold'
        : 'border-transparent text-[var(--looma-muted-strong)] hover:bg-[var(--looma-surface-hover)] hover:text-[var(--looma-text)] font-normal'
    }`;
  };

  const iconClass = (section?: BackstageSection) => {
    const isActive = section ? activeSection === section : false;
    return `w-4 h-4 shrink-0 transition-colors ${
      isActive ? accentTextClass : 'text-[var(--looma-muted)] group-hover:text-[var(--looma-accent)]'
    }`;
  };

  const renderItem = (
    index: string,
    label: string,
    Icon: React.ElementType,
    onClick: () => void,
    section?: BackstageSection
  ) => {
    const isActive = section ? activeSection === section : false;
    return (
      <button type="button" onClick={onClick} className={navItemClass(section)}>
        <span className="flex items-center gap-2.5 min-w-0">
          <span
            className={`font-mono text-[9.5px] tracking-[0.06em] shrink-0 ${
              isActive ? accentTextClass : 'opacity-45'
            }`}
          >
            {index}
          </span>
          <Icon weight={isActive ? 'fill' : 'duotone'} className={iconClass(section)} />
          <span className="truncate">{label}</span>
        </span>
      </button>
    );
  };

  return (
    <aside className="w-[244px] bg-[var(--looma-rail)] text-[var(--looma-text)] border-r border-[var(--looma-hairline)] flex flex-col justify-between shrink-0 relative overflow-hidden transition-colors">
      <div>
        {/* Cabecera técnica del índice de Archivo */}
        <div className={`h-11 px-3 border-b ${dividerClass} bg-[var(--looma-chrome)] flex items-center justify-between`}>
          <button
            type="button"
            onClick={onClose}
            title="Volver al editor (Esc)"
            className="h-7 w-7 rounded-[2px] border border-[var(--looma-hairline-strong)] bg-[var(--looma-surface)] hover:border-[var(--looma-accent)] hover:text-[var(--looma-accent)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowLeft weight="bold" className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--looma-muted-strong)]">
            <LoomaStar size={11} glow={!isLightMode} />
            <span>ARCHIVO</span>
          </div>
        </div>

        {/* Grupo 01: Documentos */}
        <div className={`py-2 border-b ${dividerClass}`}>
          {renderItem('01', 'Inicio', House, () => onSelectSection('inicio'), 'inicio')}
          {renderItem('02', 'Nuevo', PlusCircle, () => onSelectSection('nuevo'), 'nuevo')}
          {renderItem(
            '03',
            'Abrir',
            FolderOpen,
            () => {
              onSelectSection('abrir');
              onAbrir();
            },
            'abrir'
          )}
        </div>

        {/* Grupo 02: Operaciones del documento */}
        <div className="py-2">
          {renderItem('04', 'Información', Info, () => onSelectSection('informacion'), 'informacion')}
          {renderItem('05', 'Guardar', FloppyDisk, onGuardar)}
          {renderItem('06', 'Guardar como', FloppyDisk, () => onSelectSection('guardar-como'), 'guardar-como')}
          {renderItem('07', 'Imprimir', Printer, () => onSelectSection('imprimir'), 'imprimir')}
          {renderItem('08', 'Compartir', ShareNetwork, () => onSelectSection('compartir'), 'compartir')}
          {renderItem('09', 'Exportar', FileArrowDown, () => onSelectSection('exportar'), 'exportar')}
        </div>
      </div>

      {/* Grupo 03: Sistema */}
      <div className={`py-2 border-t ${dividerClass} bg-[var(--looma-chrome)]/60`}>
        {renderItem('10', 'Cuenta', UserCircle, () => onSelectSection('cuenta'), 'cuenta')}
        {renderItem('11', 'Opciones', SlidersHorizontal, () => onSelectSection('opciones'), 'opciones')}
      </div>
    </aside>
  );
};
