/** Versión de la app instalada (se toma de src-tauri/tauri.conf.json al compilar). */
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';

/** Repositorio que publica las versiones (GitHub Releases). */
export const UPDATE_REPO = 'Boxode/looma-docs';
/** Página de la web de Looma One desde donde se descarga la nueva versión. */
export const WEB_DOWNLOAD_URL = 'https://getlooma.one/apps/docs';
/** Enlaces profundos de Looma One (deben coincidir con la lista cerrada de Rust). */
export const LOOMA_ONE_UPDATE_LINK = 'looma://install/looma-docs';

/** Cada cuánto se vuelve a buscar mientras la app sigue abierta (el límite de GitHub sin clave es 60/h). */
export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
