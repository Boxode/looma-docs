import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, List } from '@/shared/icons';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { executeCommand } from '@/modules/editor/core/editorInstance';
import { fileManager } from '@/modules/files/services/fileManager';
import { pdfExporter } from '@/modules/printing/services/pdfExporter';
import { recentDocsService, RecentDocumentEntry } from '@/modules/files/services/recentDocsService';
import { PageOrientation, PagePaperSize } from '@/modules/document/types';
import { PageSetupModal } from '@/modules/page-setup/components/PageSetupModal';
import { PrinterPropertiesModal, PrinterDriverSettings } from '@/modules/printing/components/PrinterPropertiesModal';
import { WindowControls } from '@/shared/ui/WindowControls';
import { LoomaWordmark } from '@/shared/brand/LoomaMarks';
import { windowBridge } from '@/shared/native/windowBridge';
import { nativeCompute } from '@/shared/native/nativeCompute';
import { LOOMA_PDF_PRINTER } from '../constants';
import { BackstageSection, PrinterOption } from '../types';
import { BackstageSidebar } from './BackstageSidebar';
import {
  HomeSection,
  NewSection,
  OpenSection,
  SaveAsSection,
  PrintSection,
  InfoSection,
  ShareExportSection,
  AccountSection,
  OptionsSection,
} from '../sections';

interface TabArchivoModalProps {
  onClose: () => void;
}

export const TabArchivoModal: React.FC<TabArchivoModalProps> = ({ onClose }) => {
  const { metadata, pageSetup, setPageSetup, authorName, appTheme } = useDocumentStore();

  const [activeSection, setActiveSection] = useState<BackstageSection>('inicio');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [recentDocs, setRecentDocs] = useState<RecentDocumentEntry[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);

  // Estados de impresión
  const [printCopies, setPrintCopies] = useState(1);
  const [availablePrinters, setAvailablePrinters] = useState<PrinterOption[]>([LOOMA_PDF_PRINTER]);
  const [selectedPrinter, setSelectedPrinter] = useState<PrinterOption>(LOOMA_PDF_PRINTER);
  const [printRangeMode, setPrintRangeMode] = useState<'all' | 'selection' | 'current' | 'custom'>('all');
  const [customPageRange, setCustomPageRange] = useState('');
  const [collation, setCollation] = useState<'collated' | 'uncollated'>('collated');
  const [previewPage, setPreviewPage] = useState(1);
  const [previewZoom, setPreviewZoom] = useState(70);
  const [openPrintDropdown, setOpenPrintDropdown] = useState<string | null>(null);
  const [showPageSetupModal, setShowPageSetupModal] = useState(false);
  const [showPrinterPropsModal, setShowPrinterPropsModal] = useState(false);
  const [printerSettings, setPrinterSettings] = useState<PrinterDriverSettings>({
    paperSource: 'auto',
    mediaType: 'plain',
    quality: 'high',
    colorMode: 'color',
    duplexMode: 'none',
    pagesPerSheet: 1,
    drawSheetBorders: false,
    scalePercent: 100,
    ecoTonerSave: false,
    pureBlackText: false,
    printWatermark: '',
  });

  useEffect(() => {
    const rawDocs = recentDocsService.getRecentDocs();
    const validDocs = rawDocs.filter(
      (d) =>
        d.filePath &&
        d.filePath !== 'Descargas' &&
        d.filePath !== 'Documentos'
    );
    if (validDocs.length !== rawDocs.length) {
      localStorage.setItem('looma_recent_documents_v1', JSON.stringify(validDocs));
    }
    setRecentDocs(validDocs);

    try {
      const favs = localStorage.getItem('looma_favorite_docs');
      if (favs) setFavorites(JSON.parse(favs));
    } catch {}
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showPageSetupModal && !showPrinterPropsModal) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose, showPageSetupModal, showPrinterPropsModal]);

  const [previewPageImages, setPreviewPageImages] = useState<string[]>([]);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  // Detectar impresoras reales instaladas en Windows y seleccionar la impresora real por defecto
  useEffect(() => {
    let active = true;
    const loadPrinters = async () => {
      const sysPrinters = await nativeCompute.listSystemPrinters();
      if (!active) return;
      const mapped: PrinterOption[] = sysPrinters.map((p) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        isReady: p.isOnline,
        isSystem: true,
        isDefault: p.isDefault,
        driver: p.driver,
        port: p.port,
      }));
      const fullList: PrinterOption[] = [...mapped, LOOMA_PDF_PRINTER];
      setAvailablePrinters(fullList);
      setSelectedPrinter((prev) => {
        // Si ya había una impresora real seleccionada y sigue existiendo, actualizar su estado en vivo
        const existing = fullList.find((p) => p.name === prev.name && prev.id !== 'looma-pdf');
        if (existing) return existing;
        // Por defecto seleccionar la impresora real del sistema (predeterminada o primera instalada)
        if (mapped.length > 0) return mapped[0];
        return LOOMA_PDF_PRINTER;
      });
    };
    void loadPrinters();
    return () => {
      active = false;
    };
  }, [activeSection]);

  // Renderizar capturas exactas del motor Canvas o SVG Rust en modo PRINT para la vista previa real
  useEffect(() => {
    if (activeSection !== 'imprimir') return;
    let active = true;
    setIsLoadingPreview(true);
    pdfExporter
      .renderPrintPreviewPages(2)
      .then((imgs) => {
        if (!active) return;
        setPreviewPageImages(imgs);
        if (imgs.length > 0 && previewPage > imgs.length) {
          setPreviewPage(imgs.length);
        }
      })
      .finally(() => {
        if (active) setIsLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [activeSection, pageSetup]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'Buenos días';
    if (hour >= 12 && hour < 19) return 'Buenas tardes';
    return 'Buenas noches';
  }, []);

  const authorInitials = useMemo(
    () =>
      authorName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('') || 'LD',
    [authorName]
  );

  const showErrorToast = (title: string, err: unknown) => {
    useToastStore.getState().showToast({
      type: 'error',
      title,
      description: err instanceof Error ? err.message : String(err),
    });
  };

  const handleNuevo = async (templateId = 'blank') => {
    const ok = await fileManager.newDocument(templateId);
    if (ok) onClose();
  };

  const handleAbrir = async () => {
    try {
      const ok = await fileManager.openDocument();
      if (ok) {
        setRecentDocs(recentDocsService.getRecentDocs());
        onClose();
      }
    } catch (err) {
      showErrorToast('Error al abrir documento', err);
    }
  };

  const handleGuardar = async () => {
    try {
      const ok = await fileManager.saveDocument();
      if (ok) {
        setRecentDocs(recentDocsService.getRecentDocs());
        useToastStore.getState().showToast({
          type: 'success',
          title: 'Documento guardado correctamente',
        });
        onClose();
      }
    } catch (err) {
      showErrorToast('Error al guardar documento', err);
    }
  };

  const handleGuardarComo = async () => {
    try {
      const ok = await fileManager.saveDocumentAs();
      if (ok) {
        setRecentDocs(recentDocsService.getRecentDocs());
        useToastStore.getState().showToast({
          type: 'success',
          title: 'Copia guardada correctamente',
        });
        onClose();
      }
    } catch (err) {
      showErrorToast('Error al guardar como', err);
    }
  };

  const handleExportPdf = async () => {
    onClose();
    await fileManager.exportPdf({
      rangeMode: printRangeMode,
      customPageRange,
      currentPage: previewPage,
      colorMode: printerSettings.colorMode,
      watermark: printerSettings.printWatermark,
    });
  };

  const handleOpenRecent = async (filePath: string) => {
    try {
      const ok = await fileManager.openRecentDocument(filePath);
      if (ok) {
        onClose();
      } else {
        setRecentDocs(recentDocsService.getRecentDocs());
      }
    } catch (err) {
      showErrorToast('No se pudo abrir el archivo reciente', err);
    }
  };

  const handleRemoveRecent = (filePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRecentDocs(recentDocsService.removeRecentDoc(filePath));
  };

  const toggleFavorite = (filePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = favorites.includes(filePath)
      ? favorites.filter((p) => p !== filePath)
      : [...favorites, filePath];
    setFavorites(updated);
    localStorage.setItem('looma_favorite_docs', JSON.stringify(updated));
  };

  const applyPrintOrientation = (orientation: PageOrientation) => {
    const isCurrentlyPortrait = pageSetup.orientation === 'portrait';
    const willBePortrait = orientation === 'portrait';
    const width = isCurrentlyPortrait !== willBePortrait ? pageSetup.height : pageSetup.width;
    const height = isCurrentlyPortrait !== willBePortrait ? pageSetup.width : pageSetup.height;
    setPageSetup({ orientation, width, height });
    executeCommand.paperSize(width, height);
    executeCommand.paperDirection(orientation);
    setOpenPrintDropdown(null);
  };

  const applyPrintPaperSize = (paperSize: PagePaperSize, wPx: number, hPx: number) => {
    const width = pageSetup.orientation === 'landscape' ? hPx : wPx;
    const height = pageSetup.orientation === 'landscape' ? wPx : hPx;
    setPageSetup({ paperSize, width, height });
    executeCommand.paperSize(width, height);
    setOpenPrintDropdown(null);
  };

  const applyPrintMargins = (top: number, bottom: number, left: number, right: number) => {
    setPageSetup({ margins: { ...pageSetup.margins, top, bottom, left, right } });
    executeCommand.setMargins(top, right, bottom, left);
    setOpenPrintDropdown(null);
  };

  const isLightHeader = appTheme === 'ivory';
  const isConstellation = appTheme === 'luminous';

  return (
    <div
      editor-component="menu"
      className="fixed inset-0 bg-[var(--looma-bg)] text-[var(--looma-text)] z-50 flex flex-col font-sans select-none overflow-hidden animate-backstage"
    >
      {/* Cabecera Backstage */}
      <header
        data-tauri-drag-region
        onDoubleClick={async (e) => {
          if ((e.target as HTMLElement).closest('button, input, form, a, [data-tauri-drag-region="false"]')) {
            return;
          }
          await windowBridge.toggleMaximize();
        }}
        className={`h-11 border-b flex items-center justify-between text-xs shrink-0 titlebar-drag-region cursor-default relative transition-colors ${
          isLightHeader
            ? 'bg-[#F6F2EA] border-[#11162B]/12 text-[#11162B]'
            : isConstellation
            ? 'bg-[#061124] border-[#7DD3FC]/16 text-[#EBF4FF]'
            : 'bg-[#0A0C12] border-[#EDEFF5]/12 text-[#EDEFF5]'
        }`}
      >
        <div className="flex items-center h-full min-w-0 titlebar-no-drag" data-tauri-drag-region="false">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen((prev) => !prev)}
            title="Menú de archivo"
            aria-label="Abrir menú de archivo"
            className={`md:hidden h-full w-10 flex items-center justify-center border-r transition-colors cursor-pointer ${
              isLightHeader
                ? 'border-[#111318]/12 hover:bg-[#111318]/6'
                : 'border-[#EDEFF5]/10 hover:bg-white/[0.06]'
            }`}
          >
            <List weight="bold" className="w-4 h-4" />
          </button>
          <div
            className={`h-full flex items-center px-3 sm:px-3.5 border-r shrink-0 ${
              isLightHeader ? 'border-[#111318]/12' : 'border-[#EDEFF5]/10'
            }`}
          >
            <LoomaWordmark size="sm" variant={isLightHeader ? 'light' : 'dark'} />
          </div>
          <div className="hidden sm:flex items-center gap-1.5 px-3 font-mono text-[11px] min-w-0">
            <span className="opacity-50 hidden lg:inline">~/docs/</span>
            <span className="truncate max-w-[160px] md:max-w-[260px]">
              {metadata.title.replace(' - Looma Docs', '')}
            </span>
          </div>
        </div>

        <div className="flex items-center h-full shrink-0 titlebar-no-drag" data-tauri-drag-region="false">
          <div
            className={`h-full flex items-center gap-2 px-2 sm:px-2.5 border-l ${
              isLightHeader ? 'border-[#111318]/12' : 'border-[#EDEFF5]/10'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveSection('cuenta')}
              title="Cuenta de Looma"
              className={`hidden sm:flex h-7 px-2 rounded-[2px] border items-center gap-2 transition-colors cursor-pointer ${
                isLightHeader
                  ? 'bg-[#F7F5F0] border-[#111318]/16 hover:border-[#2F6BFF] text-[#111318]'
                  : 'bg-[#0E1118] border-[#EDEFF5]/14 hover:border-[#22D3EE] text-[#EDEFF5]'
              }`}
            >
              <span
                className={`font-mono text-[9.5px] font-semibold ${
                  isLightHeader ? 'text-[#2F6BFF]' : 'text-[#22D3EE]'
                }`}
              >
                {authorInitials}
              </span>
              <span className="hidden lg:inline font-mono text-[10.5px]">{authorName}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="looma-keycap-primary h-7 px-2.5 sm:px-3 text-[10px]"
            >
              <ArrowLeft weight="bold" className="w-3 h-3" />
              <span className="hidden sm:inline">Volver al editor</span>
              <span className="sm:hidden">Volver</span>
            </button>
          </div>

          <WindowControls light={isLightHeader} />
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden relative">
        {isMobileSidebarOpen && (
          <div
            onClick={() => setIsMobileSidebarOpen(false)}
            className="md:hidden fixed inset-0 top-11 bg-black/60 z-20 animate-backdrop"
          />
        )}
        <div
          className={`${
            isMobileSidebarOpen
              ? 'fixed inset-y-0 top-11 left-0 z-30 flex shadow-[16px_0_48px_rgba(0,0,0,0.65)]'
              : 'hidden'
          } md:static md:flex md:shadow-none shrink-0`}
        >
          <BackstageSidebar
            activeSection={activeSection}
            onSelectSection={(sec) => {
              setActiveSection(sec);
              setIsMobileSidebarOpen(false);
            }}
            onClose={onClose}
            onGuardar={handleGuardar}
            onAbrir={handleAbrir}
          />
        </div>

        <main className="looma-theme-surface looma-backstage-main looma-drafting-grid flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 bg-[var(--looma-bg-desk)] transition-colors">
          {activeSection === 'inicio' && (
            <HomeSection
              greeting={greeting}
              recentDocs={recentDocs}
              favorites={favorites}
              onNewDocument={handleNuevo}
              onOpenDialog={handleAbrir}
              onOpenRecent={handleOpenRecent}
              onToggleFavorite={toggleFavorite}
              onRemoveRecent={handleRemoveRecent}
              onClearRecent={() => {
                recentDocsService.clearRecentDocs();
                setRecentDocs([]);
              }}
              onNavigateSection={setActiveSection}
            />
          )}

          {activeSection === 'nuevo' && <NewSection onNewDocument={handleNuevo} />}

          {activeSection === 'abrir' && (
            <OpenSection
              recentDocs={recentDocs}
              onOpenDialog={handleAbrir}
              onOpenRecent={handleOpenRecent}
            />
          )}

          {activeSection === 'guardar-como' && (
            <SaveAsSection
              defaultFileName={metadata.title.replace(' - Looma Docs', '').trim() || 'Documento1'}
              onSaveAs={handleGuardarComo}
              onExportPdf={handleExportPdf}
            />
          )}

          {activeSection === 'imprimir' && (
            <PrintSection
              printCopies={printCopies}
              setPrintCopies={setPrintCopies}
              availablePrinters={availablePrinters}
              selectedPrinter={selectedPrinter}
              setSelectedPrinter={setSelectedPrinter}
              printRangeMode={printRangeMode}
              setPrintRangeMode={setPrintRangeMode}
              customPageRange={customPageRange}
              setCustomPageRange={setCustomPageRange}
              collation={collation}
              setCollation={setCollation}
              printerSettings={printerSettings}
              setPrinterSettings={setPrinterSettings}
              previewPage={previewPage}
              setPreviewPage={setPreviewPage}
              previewZoom={previewZoom}
              setPreviewZoom={setPreviewZoom}
              openPrintDropdown={openPrintDropdown}
              setOpenPrintDropdown={setOpenPrintDropdown}
              applyPrintOrientation={applyPrintOrientation}
              applyPrintPaperSize={applyPrintPaperSize}
              applyPrintMargins={applyPrintMargins}
              onOpenPrinterProps={() => {
                if (selectedPrinter.isSystem) {
                  void nativeCompute.openPrinterProperties(selectedPrinter.name).then((ok) => {
                    if (!ok) setShowPrinterPropsModal(true);
                  });
                } else {
                  setShowPrinterPropsModal(true);
                }
              }}
              onOpenPageSetup={() => setShowPageSetupModal(true)}
              onExportPdf={handleExportPdf}
              previewPageImages={previewPageImages}
              isLoadingPreview={isLoadingPreview}
              pageSetup={pageSetup}
              pageCount={Math.max(1, previewPageImages.length || metadata.pageCount)}
              documentTitle={metadata.title}
            />
          )}

          {activeSection === 'informacion' && <InfoSection />}

          {(activeSection === 'compartir' || activeSection === 'exportar') && (
            <ShareExportSection
              mode={activeSection}
              onSaveAsDocx={handleGuardarComo}
              onExportPdf={handleExportPdf}
            />
          )}

          {activeSection === 'cuenta' && <AccountSection />}

          {activeSection === 'opciones' && <OptionsSection onClose={onClose} />}
        </main>
      </div>

      {showPageSetupModal && <PageSetupModal onClose={() => setShowPageSetupModal(false)} />}

      {showPrinterPropsModal && (
        <PrinterPropertiesModal
          printerName={selectedPrinter.name}
          settings={printerSettings}
          onApply={(newSettings) => {
            setPrinterSettings(newSettings);
            setShowPrinterPropsModal(false);
          }}
          onClose={() => setShowPrinterPropsModal(false)}
        />
      )}
    </div>
  );
};

export const BackstageView = TabArchivoModal;
