import React, { useEffect, useState } from 'react';
import { useDocumentStore, useToastStore } from '@/store';
import { useAiMcpStore } from '@/store/useAiMcpStore';
import { AI_ENABLED } from '@/config/edition';
import { useAccountStore } from '@/store/useAccountStore';
import { AccountDialog } from '@/ui/account/AccountDialog';
import { UpdateDialog } from '@/ui/dialogs/UpdateDialog';
import { useUpdateStore } from '@/store/useUpdateStore';
import { fileManager, autoSaveService, RecoverySnapshot } from '@/services/io';
import { invoke } from '@tauri-apps/api/core';
import { AiMcpPanel } from '@/ui/modals/AiMcpPanel';
import { CopilotGhostText } from '@/ui/workspace/CopilotGhostText';
import {
  AppHeader,
  RecoveryBanner,
  CloseGuard,
  MissingFontsBanner,
  SplashScreen,
  StartScreen,
  InteractiveTour,
  RibbonContainer,
  EditorCanvas,
  DocxFidelityCanvas,
  NavigationOutlinePanel,
  StatusBar,
  WordCountModal,
  SpellcheckPanel,
  HelpGuideModal,
  ToastContainer,
} from '@/ui';

export default function App() {
  const {
    appTheme,
    isAutoSaveEnabled,
    setIsAutoSaveEnabled,
    showNavigationPane,
    showSpellcheckModal,
    setShowSpellcheckModal,
    showHelpModal,
    setShowHelpModal,
    openNavigationTab,
    setZoom,
    editorViewMode,
    metadata,
  } = useDocumentStore();
  const { loadConfig, syncDocumentMemory } = useAiMcpStore();

  const [pendingRecovery, setPendingRecovery] = useState<RecoverySnapshot | null>(null);
  const [showStatusBarWordCount, setShowStatusBarWordCount] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [showStartScreen, setShowStartScreen] = useState(true);
  const [showInteractiveTour, setShowInteractiveTour] = useState(false);

  // 1. Verificar recuperación automática al iniciar y activar intervalo de autoguardado
  useEffect(() => {
    const recovery = autoSaveService.getPendingRecovery();
    if (recovery) {
      setPendingRecovery(recovery);
    }

    const interval = setInterval(() => {
      if (isAutoSaveEnabled) {
        autoSaveService.saveSnapshot();
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [isAutoSaveEnabled]);

  // 1a. Documento con el que se lanzó la app (doble clic en un .docx o «Abrir» desde Looma One)
  useEffect(() => {
    if (!(window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__) return;
    void (async () => {
      try {
        const path = await invoke<string | null>('startup_file');
        if (path && (await fileManager.openRecentDocument(path))) setShowStartScreen(false);
      } catch {
        /* sin documento de arranque */
      }
    })();
  }, []);

  // 1b. Cargar configuración IA/MCP y sincronizar memoria persistente por documento
  useEffect(() => {
    if (AI_ENABLED) void loadConfig();
    void useAccountStore.getState().init();
    return useUpdateStore.getState().startAutoChecks();
  }, [loadConfig]);

  useEffect(() => {
    if (AI_ENABLED) void syncDocumentMemory(metadata.title, metadata.filePath);
  }, [metadata.title, metadata.filePath, syncDocumentMemory]);

  // 2. Atajos de teclado universales y Zoom con Ctrl + Rueda
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && !e.shiftKey && (key === 'g' || key === 's')) {
        e.preventDefault();
        void fileManager.saveDocument();
      } else if (mod && !e.altKey && e.shiftKey && key === 's') {
        e.preventDefault();
        void fileManager.saveDocumentAs();
      } else if (mod && !e.altKey && !e.shiftKey && key === 'n') {
        e.preventDefault();
        void fileManager.newDocument();
      } else if (mod && !e.altKey && !e.shiftKey && key === 'o') {
        e.preventDefault();
        void fileManager.openDocument();
      } else if (mod && !e.altKey && !e.shiftKey && key === 'p') {
        e.preventDefault();
        void fileManager.exportPdf();
      } else if (mod && !e.altKey && !e.shiftKey && (key === 'f' || key === 'h')) {
        e.preventDefault();
        openNavigationTab('search');
      } else if (mod && !e.altKey && !e.shiftKey && key === '0') {
        e.preventDefault();
        setZoom(100);
      } else if (e.key === 'F7') {
        e.preventDefault();
        setShowSpellcheckModal(true);
      } else if (e.key === 'F1') {
        e.preventDefault();
        useDocumentStore.getState().openHelp('help');
      } else if (AI_ENABLED && (e.ctrlKey || e.metaKey) && e.shiftKey && key === 'i') {
        e.preventDefault();
        const st = useAiMcpStore.getState();
        st.setPanelOpen(!st.isPanelOpen);
      } else if (AI_ENABLED && e.altKey && e.code === 'Space') {
        e.preventDefault();
        if (useDocumentStore.getState().editorViewMode === 'canvas') {
          window.dispatchEvent(new CustomEvent('looma:copilot-trigger'));
        } else {
          useToastStore.getState().showToast(
            { title: 'Sugerencias en gris', description: 'Están disponibles en el editor normal. Pulsa «Editar contenido» en la barra del documento.', type: 'info' },
            3200
          );
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const currentZoom = useDocumentStore.getState().metadata.zoom;
        setZoom(e.deltaY < 0 ? currentZoom + 10 : currentZoom - 10);
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (useDocumentStore.getState().metadata.isModified) {
        autoSaveService.saveSnapshot();
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [openNavigationTab, setShowSpellcheckModal, setShowHelpModal, setZoom]);

  const handleRestoreRecovery = async () => {
    if (!pendingRecovery) return;
    await autoSaveService.restoreRecovery(pendingRecovery);
    setPendingRecovery(null);
  };

  const handleDiscardRecovery = () => {
    autoSaveService.clearRecovery();
    setPendingRecovery(null);
  };

  return (
    <div
      data-looma-theme={appTheme}
      className="flex flex-col h-screen w-screen overflow-hidden bg-[var(--looma-bg)] text-[var(--looma-text)] select-none"
    >
      {/* 1. Cabecera superior con identidad Looma Docs y controles nativos de ventana */}
      <AppHeader
        isAutoSaveEnabled={isAutoSaveEnabled}
        onToggleAutoSave={() => setIsAutoSaveEnabled(!isAutoSaveEnabled)}
      />

      <CloseGuard />

      {/* 2. Banner de recuperación automática de documentos */}
      <RecoveryBanner
        pendingRecovery={pendingRecovery}
        onRestore={handleRestoreRecovery}
        onDiscard={handleDiscardRecovery}
      />

      {/* 3. Cinta de opciones Ribbon con animaciones fluidas estilo Word */}
      <RibbonContainer />

      {/* 3b. Aviso de tipografías faltantes al abrir documentos externos */}
      <MissingFontsBanner />

      {/* 4. Área de trabajo principal (Lienzo del documento y Panel de navegación) */}
      <main className="flex-1 flex overflow-hidden relative">
        {showNavigationPane && editorViewMode === 'canvas' && <NavigationOutlinePanel />}
        <div className={editorViewMode === 'docx-fidelity' ? 'hidden' : 'flex-1 flex overflow-hidden'}>
          <EditorCanvas />
        </div>
        {editorViewMode === 'docx-fidelity' && <DocxFidelityCanvas />}
        {showSpellcheckModal && <SpellcheckPanel />}
        <AccountDialog />
        <UpdateDialog />
        {AI_ENABLED && <AiMcpPanel />}
        {AI_ENABLED && <CopilotGhostText />}
      </main>

      {/* 5. Barra de estado inferior con métricas, idioma, vistas y zoom */}
      <StatusBar onOpenWordCount={() => setShowStatusBarWordCount(true)} />

      {/* 6. Ventanas modales, notificaciones glass y asistentes del sistema */}
      {showStatusBarWordCount && (
        <WordCountModal onClose={() => setShowStatusBarWordCount(false)} />
      )}
      {showHelpModal && (
        <HelpGuideModal onClose={() => setShowHelpModal(false)} />
      )}
      {/* Pantalla de inicio (Home/New/Open) tras la carga inicial */}
      {!showSplash && showStartScreen && (
        <StartScreen
          onEnterEditor={(opts) => {
            setShowStartScreen(false);
            if (opts?.startTour) {
              setShowInteractiveTour(true);
            }
          }}
        />
      )}

      {/* Tour interactivo guiado con spotlight */}
      {!showSplash && !showStartScreen && showInteractiveTour && (
        <InteractiveTour onFinish={() => setShowInteractiveTour(false)} />
      )}

      {/* Pantalla de carga inicial (Splash) */}
      {showSplash && <SplashScreen onFinished={() => setShowSplash(false)} />}

      <ToastContainer />
    </div>
  );
}
