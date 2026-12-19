use base64::Engine as _;
use std::sync::Mutex;
use tauri::State;

use crate::engine::session::{EditOp, EditorSession, PageProof, SessionSnapshot};

pub struct AppSessionState(pub Mutex<EditorSession>);

impl Default for AppSessionState {
    fn default() -> Self {
        Self(Mutex::new(EditorSession::default()))
    }
}

#[tauri::command]
pub async fn session_open_docx(
    state: State<'_, AppSessionState>,
    base64_content: String,
) -> Result<SessionSnapshot, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64_content.trim())
        .map_err(|e| format!("Base64 inválido: {e}"))?;
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "Error de bloqueo en EditorSession".to_string())?;
    guard.open_docx(&bytes)
}

#[tauri::command]
pub fn session_click(
    state: State<'_, AppSessionState>,
    page_index: usize,
    x: f32,
    y: f32,
    double_click: bool,
) -> Result<SessionSnapshot, String> {
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "Error de bloqueo en EditorSession".to_string())?;
    guard.click(page_index, x, y, double_click)
}

#[tauri::command]
pub fn session_edit(
    state: State<'_, AppSessionState>,
    op: EditOp,
) -> Result<SessionSnapshot, String> {
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "Error de bloqueo en EditorSession".to_string())?;
    guard.apply_edit(op)
}

#[tauri::command]
pub fn session_save_docx(state: State<'_, AppSessionState>) -> Result<String, String> {
    let guard = state
        .0
        .lock()
        .map_err(|_| "Error de bloqueo en EditorSession".to_string())?;
    let doc = guard
        .current_doc()
        .ok_or_else(|| "No hay documento activo en la sesión".to_string())?;
    let bytes = crate::engine::writer::write_docx(doc)?;
    Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
}

/// Revisión ortográfica incremental estilo Word/Google Docs: el front pide revisar solo las páginas
/// visibles, de una en una, y las marcas van apareciendo página a página sin frenar la interfaz.
#[tauri::command]
pub async fn session_proof_pages(
    state: State<'_, AppSessionState>,
    window: Vec<usize>,
    pages: Vec<usize>,
) -> Result<Vec<PageProof>, String> {
    // Los diccionarios se cargan fuera del bloqueo de la sesión (la primera vez tardan unos ms).
    let _ = tauri::async_runtime::spawn_blocking(crate::commands::spellcheck::load_dictionaries_blocking).await;
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "Error de bloqueo en EditorSession".to_string())?;
    Ok(guard.proof_pages(window, pages))
}

/// Escaneo de páginas para el panel lateral de ortografía (no altera la ventana visible ni el layout).
#[tauri::command]
pub async fn session_proof_scan(
    state: State<'_, AppSessionState>,
    pages: Vec<usize>,
) -> Result<Vec<PageProof>, String> {
    let _ = tauri::async_runtime::spawn_blocking(crate::commands::spellcheck::load_dictionaries_blocking).await;
    let mut guard = state
        .0
        .lock()
        .map_err(|_| "Error de bloqueo en EditorSession".to_string())?;
    Ok(guard.scan_pages(pages))
}
