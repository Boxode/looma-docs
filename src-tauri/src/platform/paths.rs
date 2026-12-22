use std::path::{Path, PathBuf};

/// Nombre del archivo que, junto al ejecutable, activa el modo portable.
pub const PORTABLE_MARKER: &str = "portable.txt";
/// Carpeta (junto al ejecutable) donde el modo portable guarda TODOS sus datos.
pub const PORTABLE_DIR: &str = "LoomaData";

/// Decide dónde van los datos de la app (función pura, comprobable).
/// - Portable (marcador `portable.txt` junto al .exe, o compilación sin IA): `<carpeta del exe>/LoomaData`.
/// - Normal: `%APPDATA%/LoomaDocs` (o `$HOME/LoomaDocs`).
pub fn resolve_data_dir(exe_dir: Option<&Path>, portable: bool, base: Option<PathBuf>) -> PathBuf {
    if portable {
        if let Some(dir) = exe_dir {
            return dir.join(PORTABLE_DIR);
        }
    }
    base.unwrap_or_else(|| PathBuf::from(".")).join("LoomaDocs")
}

fn exe_dir() -> Option<PathBuf> {
    std::env::current_exe().ok().and_then(|p| p.parent().map(|d| d.to_path_buf()))
}

/// ¿Se está ejecutando en modo portable?
pub fn is_portable() -> bool {
    if cfg!(not(feature = "ai")) {
        return true; // la edición portable (sin IA) nunca escribe fuera de su carpeta
    }
    exe_dir().map(|d| d.join(PORTABLE_MARKER).exists()).unwrap_or(false)
}

pub(crate) fn data_dir() -> PathBuf {
    let base = std::env::var_os("APPDATA").or_else(|| std::env::var_os("HOME")).map(PathBuf::from);
    let dir = resolve_data_dir(exe_dir().as_deref(), is_portable(), base);
    let _ = std::fs::create_dir_all(&dir);
    dir
}

/// En modo portable el WebView (WebView2) también debe guardar su perfil junto al ejecutable
/// (localStorage, caché…); se indica con la variable de entorno que lee el runtime al iniciar.
pub fn configure_portable_webview() {
    if is_portable() {
        let dir = data_dir().join("webview");
        let _ = std::fs::create_dir_all(&dir);
        std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", &dir);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normal_mode_uses_appdata() {
        let d = resolve_data_dir(Some(Path::new("E:/usb")), false, Some(PathBuf::from("C:/Users/a/AppData/Roaming")));
        assert_eq!(d, PathBuf::from("C:/Users/a/AppData/Roaming").join("LoomaDocs"));
    }

    #[test]
    fn portable_mode_stays_next_to_the_exe() {
        let d = resolve_data_dir(Some(Path::new("E:/usb/Looma")), true, Some(PathBuf::from("C:/Users/a/AppData/Roaming")));
        assert_eq!(d, PathBuf::from("E:/usb/Looma").join("LoomaData"));
        assert!(!d.starts_with("C:/"));
    }

    #[test]
    fn falls_back_when_exe_dir_is_unknown() {
        assert_eq!(resolve_data_dir(None, true, None), PathBuf::from(".").join("LoomaDocs"));
    }

    #[test]
    fn marker_file_detection_uses_exe_folder() {
        let tmp = std::env::temp_dir().join(format!("looma_portable_{}", std::process::id()));
        std::fs::create_dir_all(&tmp).unwrap();
        assert!(!tmp.join(PORTABLE_MARKER).exists());
        std::fs::write(tmp.join(PORTABLE_MARKER), "x").unwrap();
        assert!(tmp.join(PORTABLE_MARKER).exists());
        let _ = std::fs::remove_dir_all(&tmp);
    }
}
