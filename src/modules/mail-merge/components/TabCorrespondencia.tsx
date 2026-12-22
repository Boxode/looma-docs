import React, { useState, useRef, useEffect } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { fileManager } from '@/modules/files/services/fileManager';
import { MailMergeRecipientsModal } from './MailMergeRecipientsModal';
import { InstrumentGroup } from '@/modules/ribbon/components/ResponsiveInstrumentDeck';
import {
  EnvelopeSimple as Mail,
  Tag,
  UsersThree as Users,
  CaretDown as ChevronDown,
  CaretLeft as ChevronLeft,
  CaretRight as ChevronRight,
  CaretDoubleLeft as ChevronsLeft,
  CaretDoubleRight as ChevronsRight,
  Eye,
  PaperPlaneTilt as Send,
  AddressBook as FileSpreadsheet,
  Printer,
  Sparkle as Sparkles,
} from '@/shared/icons';

export const TabCorrespondencia: React.FC = () => {
  const {
    mailMergeRecords,
    currentMailRecordIndex,
    setCurrentMailRecordIndex,
    isMailPreviewActive,
    setIsMailPreviewActive,
  } = useDocumentStore();

  const [showRecipientsModal, setShowRecipientsModal] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [senderAddress, setSenderAddress] = useState('Empresa Remitente\nAv. Reforma 100, CDMX');
  const [recipientPreview, setRecipientPreview] = useState('«Nombre»\n«Empresa»\n«Direccion», «Ciudad»');
  const containerRef = useRef<HTMLDivElement>(null);

  const availableFields = ['Nombre', 'Empresa', 'Cargo', 'Direccion', 'Ciudad', 'Email'];

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-looma-group-flyout]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const toggleMenu = (name: string) => {
    setOpenMenu((prev) => (prev === name ? null : name));
  };

  const handleInsertField = (field: string) => {
    executeCommand.insertMailMergeField(field);
    setOpenMenu(null);
  };

  const handleTogglePreview = () => {
    const next = !isMailPreviewActive;
    if (next) {
      setIsMailPreviewActive(true);
      executeCommand.previewMailMergeRecord(currentMailRecordIndex);
    } else {
      executeCommand.exitMailMergePreview();
    }
  };

  const handleNavigateRecord = (newIndex: number) => {
    if (mailMergeRecords.length === 0) return;
    const bounded = Math.max(0, Math.min(mailMergeRecords.length - 1, newIndex));
    setCurrentMailRecordIndex(bounded);
    if (isMailPreviewActive) {
      executeCommand.previewMailMergeRecord(bounded);
    }
  };

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs text-neutral-800"
    >
      {/* 1. Grupo Crear (Sobres y Etiquetas sin window.prompt) */}
      <InstrumentGroup id="corr-crear" label="Crear" icon={Mail} expandedWidth={145} priority={4}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 pr-2 relative">
        <div className="flex items-center space-x-1 relative">
          <button
            onClick={() => toggleMenu('envelope')}
            title="Crear formato para sobre postal"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-14"
          >
            <Mail className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Sobres</span>
          </button>

          <button
            onClick={() => toggleMenu('labels')}
            title="Crear hojas de etiquetas postales"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-14"
          >
            <Tag className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Etiquetas</span>
          </button>

          {openMenu === 'envelope' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-72 text-xs space-y-2 animate-dropdown">
              <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                Configurar Sobre Postal
              </div>
              <div>
                <label className="block text-[10px] text-neutral-600 mb-0.5">Remitente:</label>
                <textarea
                  rows={2}
                  value={senderAddress}
                  onChange={(e) => setSenderAddress(e.target.value)}
                  className="w-full p-1.5 border border-neutral-300 rounded text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-neutral-600 mb-0.5">Destinatario:</label>
                <textarea
                  rows={3}
                  value={recipientPreview}
                  onChange={(e) => setRecipientPreview(e.target.value)}
                  className="w-full p-1.5 border border-neutral-300 rounded text-xs"
                />
              </div>
              <div className="flex justify-end space-x-1 pt-1">
                <button
                  onClick={() => setOpenMenu(null)}
                  className="px-2 py-1 hover:bg-neutral-100 rounded text-neutral-600"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    executeCommand.insertTextBox(
                      `REMITENTE:\n${senderAddress}\n\nDESTINATARIO:\n${recipientPreview}`
                    );
                    setOpenMenu(null);
                  }}
                  className="px-3 py-1 looma-docs-gradient text-white rounded hover:brightness-110 font-medium"
                >
                  Agregar al documento
                </button>
              </div>
            </div>
          )}

          {openMenu === 'labels' && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1.5 z-50 w-52 text-xs animate-dropdown">
              <div className="px-3 py-1 font-semibold text-neutral-600 border-b border-neutral-100 text-[11px]">
                Plantilla de etiquetas
              </div>
              <button
                onClick={() => {
                  executeCommand.insertTable(3, 2);
                  setOpenMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-blue-50"
              >
                6 etiquetas por hoja (3×2)
              </button>
              <button
                onClick={() => {
                  executeCommand.insertTable(5, 3);
                  setOpenMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-blue-50"
              >
                15 etiquetas por hoja (5×3)
              </button>
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Crear</span>
      </div>
      </InstrumentGroup>

      {/* 2. Grupo Iniciar combinación de correspondencia */}
      <InstrumentGroup id="corr-iniciar" label="Destinat." icon={Users} expandedWidth={135} priority={2}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => setShowRecipientsModal(true)}
            title="Administrar o importar lista de destinatarios"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-18 text-center"
          >
            <div className="relative">
              <Users className="w-5 h-5 looma-icon mb-0.5" />
              <span className="absolute -top-1 -right-2 bg-office-blue text-white rounded-full text-[9px] w-4 h-4 flex items-center justify-center font-bold">
                {mailMergeRecords.length}
              </span>
            </div>
            <span className="text-[10px] leading-tight mt-0.5">Destinatarios</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Iniciar combinación</span>
      </div>
      </InstrumentGroup>

      {/* 3. Grupo Escribir e insertar campos */}
      <InstrumentGroup id="corr-campos" label="Campos" icon={FileSpreadsheet} expandedWidth={185} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative">
        <div className="flex items-center space-x-1.5 py-1">
          <button
            onClick={() => {
              executeCommand.insertMailMergeField('Nombre');
              executeCommand.insertMailMergeField('Empresa');
              executeCommand.insertMailMergeField('Direccion');
              executeCommand.insertMailMergeField('Ciudad');
            }}
            title="Insertar bloque con Nombre, Empresa y Dirección"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-14 w-16"
          >
            <FileSpreadsheet className="w-4 h-4 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Bloque direcc.</span>
          </button>

          <button
            onClick={() => {
              executeCommand.insertSymbol('Estimado/a ');
              executeCommand.insertMailMergeField('Nombre');
              executeCommand.insertSymbol(':\n\n');
            }}
            title="Insertar saludo personalizado"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-14 w-16"
          >
            <Sparkles className="w-4 h-4 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Línea saludo</span>
          </button>

          <div className="relative">
            <button
              onClick={() => toggleMenu('fields')}
              title="Insertar campo dinámico de combinación"
              className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-14 w-20 bg-white border border-neutral-300/80"
            >
              <div className="flex items-center text-[10px] font-bold text-office-blue">
                <span>« Campo »</span>
                <ChevronDown className="w-2.5 h-2.5 ml-0.5" />
              </div>
              <span className="text-[9px] text-neutral-500 mt-0.5">Insertar campo</span>
            </button>
            {openMenu === 'fields' && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-44 text-xs animate-dropdown">
                <div className="font-semibold text-neutral-700 px-3 py-1 border-b border-neutral-200 text-[10px]">
                  Campos disponibles
                </div>
                {availableFields.map((fld) => (
                  <button
                    key={fld}
                    onClick={() => handleInsertField(fld)}
                    className="w-full text-left px-3 py-1.5 hover:bg-blue-50 text-neutral-800 flex items-center justify-between"
                  >
                    <span>{fld}</span>
                    <code className="text-[9px] text-office-blue font-bold">«{fld}»</code>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Escribir e insertar campos</span>
      </div>
      </InstrumentGroup>

      {/* 4. Grupo Vista Previa de Resultados */}
      <InstrumentGroup id="corr-previa" label="Vista previa" icon={Eye} expandedWidth={225} priority={3}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2">
        <div className="flex items-center space-x-1.5 py-1">
          <button
            onClick={handleTogglePreview}
            title="Reemplazar campos por los datos reales del destinatario"
            className={`flex flex-col items-center justify-center p-1 rounded h-14 w-16 transition-colors ${
              isMailPreviewActive
                ? 'bg-[#2F6BFF]/12 text-[#2F6BFF] font-semibold border border-[#2F6BFF]/40'
                : 'hover:bg-neutral-200/70 text-neutral-800'
            }`}
          >
            <Eye className="w-4 h-4 mb-0.5 looma-icon" />
            <span className="text-[9px] leading-tight text-center">Vista previa</span>
          </button>

          <div className="flex items-center space-x-0.5 bg-white border border-neutral-300/80 rounded p-0.5">
            <button
              onClick={() => handleNavigateRecord(0)}
              title="Primer registro"
              disabled={currentMailRecordIndex === 0}
              className="p-1 hover:bg-neutral-100 disabled:opacity-30 rounded"
            >
              <ChevronsLeft className="w-3.5 h-3.5 looma-icon" />
            </button>
            <button
              onClick={() => handleNavigateRecord(currentMailRecordIndex - 1)}
              title="Registro anterior"
              disabled={currentMailRecordIndex === 0}
              className="p-1 hover:bg-neutral-100 disabled:opacity-30 rounded"
            >
              <ChevronLeft className="w-3.5 h-3.5 looma-icon" />
            </button>
            <div className="px-2 text-[10px] font-medium text-neutral-700 min-w-[50px] text-center">
              {mailMergeRecords.length > 0 ? (
                <span>
                  {currentMailRecordIndex + 1} / {mailMergeRecords.length}
                </span>
              ) : (
                <span>0 / 0</span>
              )}
            </div>
            <button
              onClick={() => handleNavigateRecord(currentMailRecordIndex + 1)}
              title="Registro siguiente"
              disabled={currentMailRecordIndex >= mailMergeRecords.length - 1}
              className="p-1 hover:bg-neutral-100 disabled:opacity-30 rounded"
            >
              <ChevronRight className="w-3.5 h-3.5 looma-icon" />
            </button>
            <button
              onClick={() => handleNavigateRecord(mailMergeRecords.length - 1)}
              title="Último registro"
              disabled={currentMailRecordIndex >= mailMergeRecords.length - 1}
              className="p-1 hover:bg-neutral-100 disabled:opacity-30 rounded"
            >
              <ChevronsRight className="w-3.5 h-3.5 looma-icon" />
            </button>
          </div>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Vista previa de resultados</span>
      </div>
      </InstrumentGroup>

      {/* 5. Grupo Finalizar y Combinar */}
      <InstrumentGroup id="corr-finalizar" label="Finalizar" icon={Send} expandedWidth={125} priority={5}>
      <div className="flex flex-col justify-between items-center px-2 relative">
        <div className="relative">
          <button
            onClick={() => toggleMenu('combine')}
            title="Finalizar y combinar correspondencia"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16"
          >
            <Send className="w-5 h-5 looma-icon mb-0.5" />
            <div className="flex items-center text-[10px]">
              <span>Finalizar</span>
              <ChevronDown className="w-2.5 h-2.5 ml-0.5 text-neutral-500" />
            </div>
          </button>
          {openMenu === 'combine' && (
            <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl py-1 z-50 w-52 text-xs animate-dropdown">
              <button
                onClick={() => {
                  executeCommand.print();
                  setOpenMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-blue-50 flex items-center space-x-2"
              >
                <Printer className="w-3.5 h-3.5 looma-icon" />
                <span>Imprimir documentos</span>
              </button>
              <button
                onClick={() => {
                  fileManager.saveDocument();
                  setOpenMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-blue-50 flex items-center space-x-2 border-t border-neutral-100"
              >
                <Send className="w-3.5 h-3.5 looma-icon" />
                <span>Guardar archivo combinado</span>
              </button>
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Finalizar</span>
      </div>
      </InstrumentGroup>

      {showRecipientsModal && (
        <MailMergeRecipientsModal onClose={() => setShowRecipientsModal(false)} />
      )}
    </div>
  );
};
