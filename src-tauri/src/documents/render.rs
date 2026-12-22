use base64::Engine as _;
use crate::engine::model::NativeLayoutResult;

/// Comando nativo asíncrono de Looma Docs:
/// Recibe un .docx en Base64, lo analiza y maqueta en 2D en un hilo de fondo en Rust
/// (sin bloquear la interfaz) y devuelve la Display List exacta paginada.
#[tauri::command]
pub async fn render_docx_native_rust(base64_content: String) -> Result<NativeLayoutResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(base64_content.trim())
            .map_err(|e| format!("Error decodificando Base64: {e}"))?;
        crate::engine::parse_and_layout_docx(&bytes)
    })
    .await
    .map_err(|e| format!("Error en hilo del motor de maquetación: {e}"))?
}
