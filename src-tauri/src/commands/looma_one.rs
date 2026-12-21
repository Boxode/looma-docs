//! Integración con Looma One (el centro que instala y actualiza la suite Looma).
//! La app solo puede abrir dos enlaces `looma://` exactos (lista cerrada): nada que venga de la
//! interfaz o de la red puede lanzar otros protocolos.

use std::process::Command;

/// Enlaces profundos permitidos (los mismos del catálogo de la web de Looma One).
pub const ALLOWED_DEEP_LINKS: [&str; 2] = ["looma://open", "looma://install/looma-docs"];

pub fn is_allowed_deep_link(link: &str) -> bool {
    ALLOWED_DEEP_LINKS.contains(&link)
}

/// ¿Está Looma One instalado? Se detecta por el protocolo `looma://` que registra al instalarse.
#[tauri::command]
pub fn looma_one_installed() -> bool {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        Command::new("reg")
            .args(["query", r"HKCU\Software\Classes\looma", "/ve"])
            .creation_flags(0x0800_0000)
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
            || Command::new("reg")
                .args(["query", r"HKCR\looma", "/ve"])
                .creation_flags(0x0800_0000)
                .output()
                .map(|o| o.status.success())
                .unwrap_or(false)
    }
    #[cfg(target_os = "macos")]
    {
        let home = std::env::var("HOME").unwrap_or_default();
        ["/Applications/Looma One.app".to_string(), format!("{home}/Applications/Looma One.app")]
            .iter()
            .any(|p| std::path::Path::new(p).exists())
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        Command::new("xdg-mime")
            .args(["query", "default", "x-scheme-handler/looma"])
            .output()
            .map(|o| !String::from_utf8_lossy(&o.stdout).trim().is_empty())
            .unwrap_or(false)
    }
}

/// Abre Looma One con uno de los enlaces permitidos.
#[tauri::command]
pub fn open_looma_one(link: String) -> Result<(), String> {
    if !is_allowed_deep_link(&link) {
        return Err("Enlace no permitido".to_string());
    }
    #[cfg(target_os = "windows")]
    let res = {
        use std::os::windows::process::CommandExt;
        Command::new("rundll32.exe").args(["url.dll,FileProtocolHandler", &link]).creation_flags(0x0800_0000).spawn()
    };
    #[cfg(target_os = "macos")]
    let res = Command::new("open").arg(&link).spawn();
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let res = Command::new("xdg-open").arg(&link).spawn();
    res.map(|_| ()).map_err(|e| format!("No se pudo abrir Looma One: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_exact_deep_links_are_allowed() {
        assert!(is_allowed_deep_link("looma://open"));
        assert!(is_allowed_deep_link("looma://install/looma-docs"));
        for bad in [
            "", "looma://", "looma://open/", "looma://open?x=1", "looma://install/looma-sheets", "looma://install/../x",
            "LOOMA://open", "http://getlooma.one", "file:///C:/Windows/System32/calc.exe", "ms-msdt:/x", "looma://open & calc", " looma://open",
        ] {
            assert!(!is_allowed_deep_link(bad), "debería rechazar {bad:?}");
        }
    }

    #[test]
    fn open_rejects_disallowed_links_without_spawning() {
        assert!(open_looma_one("looma://evil".into()).is_err());
        assert!(open_looma_one("calc.exe".into()).is_err());
    }

    #[test]
    fn installed_probe_never_panics() {
        let _ = looma_one_installed();
    }
}
