use std::fs;
use std::path::{Path, PathBuf};
use base64::prelude::*;
use crate::documents::types::{FileResult, SaveResult};

/// Tamaño máximo de un documento que se abre (evita agotar la memoria con archivos gigantes).
pub const MAX_OPEN_BYTES: u64 = 256 * 1024 * 1024;
/// Tamaño máximo de un documento que se guarda (ya decodificado).
pub const MAX_SAVE_BYTES: usize = 512 * 1024 * 1024;
const ALLOWED_EXTENSIONS: [&str; 3] = ["docx", "looma", "txt"];

/// Valida una ruta recibida desde la interfaz antes de leer o escribir.
/// La interfaz web nunca debe poder leer/sobrescribir archivos arbitrarios del sistema
/// (claves SSH, perfiles de shell, ejecutables…): solo documentos .docx, .looma y .txt,
/// sin componentes `..` ni rutas vacías o con bytes nulos.
pub fn validate_document_path(file_path: &str) -> Result<PathBuf, String> {
    let trimmed = file_path.trim();
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err("Ruta de archivo no válida".to_string());
    }
    let path = PathBuf::from(trimmed);
    if path.components().any(|c| matches!(c, std::path::Component::ParentDir)) {
        return Err("La ruta no puede contener «..»".to_string());
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    if !ALLOWED_EXTENSIONS.contains(&ext.as_str()) {
        return Err("Solo se pueden abrir o guardar documentos .docx, .looma o .txt".to_string());
    }
    Ok(path)
}

/// Lee un archivo respetando el límite de tamaño.
fn read_limited(path: &Path) -> Option<Vec<u8>> {
    let meta = fs::metadata(path).ok()?;
    if !meta.is_file() || meta.len() > MAX_OPEN_BYTES {
        return None;
    }
    fs::read(path).ok()
}

/// Todas las operaciones de disco y Base64 corren en hilos de fondo (spawn_blocking)
/// para evitar cualquier congelamiento del hilo principal de la interfaz.

#[tauri::command]
pub async fn open_file_dialog() -> Option<FileResult> {
    tauri::async_runtime::spawn_blocking(|| {
        let file = rfd::FileDialog::new()
            .add_filter("Documentos compatibles (*.docx, *.looma, *.txt)", &["docx", "looma", "txt"])
            .add_filter("Documentos de Word (*.docx)", &["docx"])
            .add_filter("Todos los archivos (*.*)", &["*"])
            .pick_file()?;
        let content_bytes = read_limited(&file)?;
        let content_b64 = BASE64_STANDARD.encode(content_bytes);
        let file_path = file.to_string_lossy().to_string();
        let file_name = file.file_name()?.to_string_lossy().to_string();
        Some(FileResult {
            file_path,
            file_name,
            content: content_b64,
        })
    })
    .await
    .ok()
    .flatten()
}

#[tauri::command]
pub async fn open_file_by_path(file_path: String) -> Option<FileResult> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = validate_document_path(&file_path).ok()?;
        let content_bytes = read_limited(&path)?;
        let content_b64 = BASE64_STANDARD.encode(content_bytes);
        let file_name = path.file_name()?.to_string_lossy().to_string();
        Some(FileResult {
            file_path,
            file_name,
            content: content_b64,
        })
    })
    .await
    .ok()
    .flatten()
}

#[tauri::command]
pub async fn save_file_dialog(default_name: String, data_base64: String) -> Option<SaveResult> {
    tauri::async_runtime::spawn_blocking(move || {
        let file = rfd::FileDialog::new()
            .set_file_name(&default_name)
            .add_filter("Documento de Word (*.docx)", &["docx"])
            .add_filter("Documento Looma (*.looma)", &["looma"])
            .add_filter("Texto sin formato (*.txt)", &["txt"])
            .save_file()?;
        let bytes = BASE64_STANDARD.decode(data_base64.trim()).ok()?;
        if bytes.len() > MAX_SAVE_BYTES {
            return None;
        }
        fs::write(&file, bytes).ok()?;
        let file_path = file.to_string_lossy().to_string();
        let file_name = file.file_name()?.to_string_lossy().to_string();
        Some(SaveResult {
            success: true,
            file_path,
            file_name,
        })
    })
    .await
    .ok()
    .flatten()
}

#[tauri::command]
pub async fn save_file_direct(file_path: String, data_base64: String) -> Option<SaveResult> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = validate_document_path(&file_path).ok()?;
        let bytes = BASE64_STANDARD.decode(data_base64.trim()).ok()?;
        if bytes.len() > MAX_SAVE_BYTES {
            return None;
        }
        // Si el destino ya existe debe ser un archivo normal (no un directorio ni un enlace a otro tipo de cosa).
        if let Ok(meta) = fs::metadata(&path) {
            if !meta.is_file() {
                return None;
            }
        }
        fs::write(&path, bytes).ok()?;
        let file_name = path.file_name()?.to_string_lossy().to_string();
        Some(SaveResult {
            success: true,
            file_path,
            file_name,
        })
    })
    .await
    .ok()
    .flatten()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_document_paths() {
        for ok in ["C:\\Users\\a\\doc.docx", "/home/a/Informe.DOCX", "nota.looma", "x/y/z.txt"] {
            assert!(validate_document_path(ok).is_ok(), "{ok}");
        }
    }

    #[test]
    fn rejects_dangerous_paths() {
        let bad = [
            "",
            "   ",
            "/etc/passwd",
            "C:\\Windows\\System32\\cmd.exe",
            "/home/a/.ssh/id_rsa",
            "/home/a/.bashrc",
            "../../secreto.docx",
            "a/../../b.docx",
            "doc.docx.exe",
            "archivo",
            "doc.docx\0.exe",
            "run.bat",
            "script.ps1",
        ];
        for b in bad {
            assert!(validate_document_path(b).is_err(), "should reject {b:?}");
        }
    }

    #[test]
    fn read_limited_rejects_directories_and_missing() {
        let dir = std::env::temp_dir();
        assert!(read_limited(&dir).is_none());
        assert!(read_limited(&dir.join("looma_no_existe_12345.docx")).is_none());
    }

    #[test]
    fn roundtrip_save_and_open_by_path() {
        let path = std::env::temp_dir().join(format!("looma_fs_test_{}.txt", std::process::id()));
        let p = path.to_string_lossy().to_string();
        let data = BASE64_STANDARD.encode("hola mundo ñandú");
        let saved = tauri::async_runtime::block_on(save_file_direct(p.clone(), data)).expect("guarda");
        assert!(saved.success);
        let opened = tauri::async_runtime::block_on(open_file_by_path(p.clone())).expect("abre");
        assert_eq!(BASE64_STANDARD.decode(opened.content).unwrap(), "hola mundo ñandú".as_bytes());
        // A disallowed extension is never written.
        let evil = std::env::temp_dir().join("looma_evil.sh").to_string_lossy().to_string();
        assert!(tauri::async_runtime::block_on(save_file_direct(evil.clone(), BASE64_STANDARD.encode("x"))).is_none());
        assert!(!Path::new(&evil).exists());
        let _ = fs::remove_file(path);
    }
}
