import { invoke } from '@tauri-apps/api/core';

/**
 * Puente unificado de control de ventanas para Looma Docs
 * Compatible nativamente con Rust / Tauri v2, Electron y navegador
 */
export const windowBridge = {
  minimize: async () => {
    try {
      const w = window as any;
      if (w.__TAURI_INTERNALS__) {
        return await invoke('minimize_window');
      }
      if (w.electronAPI?.minimizeWindow) {
        return await w.electronAPI.minimizeWindow();
      }
    } catch (e) {
      console.warn('Error al minimizar ventana:', e);
    }
  },

  toggleMaximize: async () => {
    try {
      const w = window as any;
      if (w.__TAURI_INTERNALS__) {
        return await invoke('toggle_maximize_window');
      }
      if (w.electronAPI?.toggleMaximizeWindow) {
        return await w.electronAPI.toggleMaximizeWindow();
      }
    } catch (e) {
      console.warn('Error al alternar maximizado:', e);
    }
  },

  close: async () => {
    try {
      const w = window as any;
      if (w.__TAURI_INTERNALS__) {
        return await invoke('close_window');
      }
      if (w.electronAPI?.closeWindow) {
        return await w.electronAPI.closeWindow();
      }
      window.close();
    } catch (e) {
      console.warn('Error al cerrar ventana:', e);
    }
  },

  isMaximized: async (): Promise<boolean> => {
    try {
      const w = window as any;
      if (w.__TAURI_INTERNALS__) {
        return Boolean(await invoke('is_window_maximized'));
      }
      if (w.electronAPI?.isWindowMaximized) {
        return Boolean(await w.electronAPI.isWindowMaximized());
      }
    } catch {
      // fallback
    }
    return false;
  },
};
