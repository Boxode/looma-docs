import { invoke } from '@tauri-apps/api/core';

/**
 * Inicializa el puente de comunicación nativo entre React y el núcleo en Rust (Tauri v2).
 * Polyfillea la API de ventanas y archivos para que funcione de manera transparente y unificada.
 */
export function setupTauriBridge() {
  if (typeof window === 'undefined') return;

  const isTauri = Boolean((window as any).__TAURI_INTERNALS__);

  if (isTauri) {
    (window as any).electronAPI = {
      openFile: async () => {
        try {
          return await invoke('open_file_dialog');
        } catch (err) {
          console.error('[Tauri Bridge] Error en open_file_dialog:', err);
          return null;
        }
      },

      openFileByPath: async (filePath: string) => {
        try {
          return await invoke('open_file_by_path', { filePath });
        } catch (err) {
          console.error('[Tauri Bridge] Error en open_file_by_path:', err);
          return null;
        }
      },

      saveFile: async (args: { defaultName: string; dataBase64: string }) => {
        try {
          return await invoke('save_file_dialog', {
            defaultName: args.defaultName,
            dataBase64: args.dataBase64,
          });
        } catch (err) {
          console.error('[Tauri Bridge] Error en save_file_dialog:', err);
          return false;
        }
      },

      saveFileDirect: async (args: { filePath: string; dataBase64: string }) => {
        try {
          return await invoke('save_file_direct', {
            filePath: args.filePath,
            dataBase64: args.dataBase64,
          });
        } catch (err) {
          console.error('[Tauri Bridge] Error en save_file_direct:', err);
          return false;
        }
      },

      minimizeWindow: async () => {
        try {
          return await invoke('minimize_window');
        } catch (err) {
          console.error('[Tauri Bridge] Error al minimizar ventana:', err);
        }
      },

      toggleMaximizeWindow: async () => {
        try {
          return await invoke('toggle_maximize_window');
        } catch (err) {
          console.error('[Tauri Bridge] Error al alternar maximizado:', err);
        }
      },

      closeWindow: async () => {
        try {
          return await invoke('close_window');
        } catch (err) {
          console.error('[Tauri Bridge] Error al cerrar ventana:', err);
        }
      },

      isWindowMaximized: async () => {
        try {
          return Boolean(await invoke('is_window_maximized'));
        } catch {
          return false;
        }
      },
    };
  }
}
