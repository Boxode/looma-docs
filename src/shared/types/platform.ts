export interface FileResult {
  filePath: string;
  fileName: string;
  content: string;
}

export interface SaveResult {
  success: boolean;
  filePath: string;
  fileName: string;
}

export interface DocumentStats {
  wordCount: number;
  charCount: number;
  charCountNoSpaces: number;
}

export interface PlatformAPI {
  openFile: () => Promise<FileResult | null>;
  openFileByPath: (filePath: string) => Promise<FileResult | null>;
  saveFile: (args: {
    defaultName: string;
    dataBase64: string;
  }) => Promise<SaveResult | false>;
  saveFileDirect: (args: {
    filePath: string;
    dataBase64: string;
  }) => Promise<SaveResult | false>;
  minimizeWindow?: () => Promise<void>;
  toggleMaximizeWindow?: () => Promise<void>;
  closeWindow?: () => Promise<void>;
  isWindowMaximized?: () => Promise<boolean>;
}

declare global {
  interface Window {
    electronAPI?: PlatformAPI;
    __TAURI_INTERNALS__?: {
      invoke: (cmd: string, args?: Record<string, unknown>) => Promise<any>;
    };
  }
}
