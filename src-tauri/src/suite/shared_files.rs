//! Lista de documentos recientes compartida con Looma One (pantalla «Archivos» de la suite) y apertura desde la línea
//! de comandos.
//!
//! Docs escribe SOLO su propio archivo `LoomaSuite/recent/looma-docs.json` (un escritor por archivo). Looma One lo lee
//! como dato no confiable. Formato: `{ "version": 1, "items": [{ "path", "title", "updatedMs" }] }`.

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

use crate::documents::files::validate_document_path;

const MAX_ITEMS: usize = 12;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
struct Item {
    path: String,
    title: String,
    updated_ms: u64,
}

#[derive(Serialize, Deserialize, Default)]
struct RecentFile {
    #[serde(default)]
    version: u32,
    #[serde(default)]
    items: Vec<Item>,
}

fn suite_recent_file() -> Option<PathBuf> {
    let base = if cfg!(target_os = "windows") {
        std::env::var_os("APPDATA").map(PathBuf::from)?
    } else {
        let home = std::env::var_os("HOME").map(PathBuf::from)?;
        if cfg!(target_os = "macos") {
            home.join("Library").join("Application Support")
        } else {
            home.join(".local").join("share")
        }
    };
    Some(base.join("LoomaSuite").join("recent").join("looma-docs.json"))
}

fn suite_dir() -> Option<PathBuf> {
    suite_recent_file().and_then(|f| f.parent().and_then(|p| p.parent()).map(Path::to_path_buf))
}

/// Pide `GET /account` al gateway de Looma One (sólo bucle local, sin dependencias de red). Devuelve el cuerpo JSON.
fn fetch_account(port: u16, token: &str) -> Option<String> {
    use std::io::{Read, Write};
    use std::net::{Ipv4Addr, SocketAddr, TcpStream};
    use std::time::Duration;
    let mut s = TcpStream::connect_timeout(&SocketAddr::from((Ipv4Addr::LOCALHOST, port)), Duration::from_millis(600)).ok()?;
    s.set_read_timeout(Some(Duration::from_millis(1500))).ok()?;
    s.set_write_timeout(Some(Duration::from_millis(600))).ok()?;
    // Una sola escritura: la petición viaja en un único paquete.
    let req = format!("GET /account HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nAuthorization: Bearer {token}\r\nConnection: close\r\n\r\n");
    s.write_all(req.as_bytes()).ok()?;
    let mut raw = Vec::new();
    s.take(700 * 1024).read_to_end(&mut raw).ok()?;
    let text = String::from_utf8(raw).ok()?;
    let (head, body) = text.split_once("\r\n\r\n")?;
    head.starts_with("HTTP/1.1 200").then(|| body.to_string())
}

fn account_from(dir: &Path) -> Option<String> {
    let info: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(dir.join("gateway.json")).ok()?).ok()?;
    let port = info.get("port")?.as_u64().filter(|p| (1024..=65535).contains(p))? as u16;
    let token = std::fs::read_to_string(dir.join("tokens").join("looma-docs.token")).ok()?;
    let token = token.trim();
    (token.len() == 64 && token.chars().all(|c| c.is_ascii_hexdigit())).then_some(())?;
    fetch_account(port, token)
}

/// Identidad (nombre, correo y foto) de quien inició sesión en Looma One. Nunca tokens de sesión.
/// `Some(json)`: Looma One respondió (con o sin sesión). `None`: no está abierto o no hay gateway.
#[tauri::command]
pub fn looma_one_account() -> Option<String> {
    account_from(&suite_dir()?)
}

fn now_ms() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn load(file: &Path) -> RecentFile {
    std::fs::read_to_string(file).ok().and_then(|r| serde_json::from_str(&r).ok()).unwrap_or_default()
}

fn save(file: &Path, f: &RecentFile) -> Result<(), String> {
    if let Some(dir) = file.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(f).map_err(|e| e.to_string())?;
    let tmp = file.with_extension("tmp");
    std::fs::write(&tmp, json).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, file).map_err(|e| e.to_string())
}

/// Solo rutas absolutas de documentos de Docs.
fn acceptable(path: &str) -> bool {
    Path::new(path).is_absolute() && validate_document_path(path).is_ok()
}

fn touch_in(file: &Path, path: &str, title: &str, now: u64) -> Result<(), String> {
    if !acceptable(path) {
        return Ok(());
    }
    let mut f = load(file);
    f.version = 1;
    f.items.retain(|i| i.path != path && acceptable(&i.path));
    f.items.insert(0, Item { path: path.to_string(), title: title.chars().filter(|c| !c.is_control()).take(120).collect(), updated_ms: now });
    f.items.truncate(MAX_ITEMS);
    save(file, &f)
}

fn forget_in(file: &Path, path: Option<&str>) -> Result<(), String> {
    let mut f = load(file);
    f.version = 1;
    match path {
        Some(p) => f.items.retain(|i| i.path != p),
        None => f.items.clear(),
    }
    save(file, &f)
}

/// Anota (o sube al principio) un documento abierto o guardado. Rutas no absolutas se ignoran sin error.
#[tauri::command]
pub fn suite_recent_touch(path: String, title: String) -> Result<(), String> {
    let Some(file) = suite_recent_file() else { return Ok(()) };
    touch_in(&file, &path, &title, now_ms())
}

/// Quita un documento (o todos si no se indica ruta).
#[tauri::command]
pub fn suite_recent_forget(path: Option<String>) -> Result<(), String> {
    let Some(file) = suite_recent_file() else { return Ok(()) };
    forget_in(&file, path.as_deref())
}

/// Documento con el que se lanzó la app (doble clic en un .docx o «Abrir» desde Looma One), si es válido.
pub fn startup_file_from(args: impl IntoIterator<Item = String>) -> Option<String> {
    let arg = args.into_iter().skip(1).find(|a| !a.starts_with('-'))?;
    let p = Path::new(&arg);
    (p.is_absolute() && p.is_file() && validate_document_path(&arg).is_ok()).then_some(arg)
}

#[tauri::command]
pub fn startup_file() -> Option<String> {
    startup_file_from(std::env::args())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("docs-suite-{tag}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn touch_moves_to_front_and_caps() {
        let d = tmp("touch");
        let f = d.join("recent").join("looma-docs.json");
        let doc = |n: &str| d.join(n).to_string_lossy().to_string();
        for i in 0..15 {
            touch_in(&f, &doc(&format!("{i}.docx")), "t", 100 + i as u64).unwrap();
        }
        touch_in(&f, &doc("3.docx"), "Tres", 999).unwrap();
        let l = load(&f);
        assert_eq!(l.items.len(), MAX_ITEMS);
        assert_eq!((l.items[0].title.as_str(), l.items[0].updated_ms), ("Tres", 999));
        assert_eq!(l.items.iter().filter(|i| Path::new(&i.path).file_name().is_some_and(|n| n == "3.docx")).count(), 1);
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn ignores_relative_and_foreign_paths_and_can_forget() {
        let d = tmp("forget");
        let f = d.join("looma-docs.json");
        touch_in(&f, "relativo.docx", "x", 1).unwrap();
        touch_in(&f, &d.join("virus.exe").to_string_lossy(), "x", 1).unwrap();
        assert!(!f.exists(), "nada válido: no se crea el archivo");
        let a = d.join("a.docx").to_string_lossy().to_string();
        let b = d.join("b.docx").to_string_lossy().to_string();
        touch_in(&f, &a, "A", 1).unwrap();
        touch_in(&f, &b, "B", 2).unwrap();
        forget_in(&f, Some(&a)).unwrap();
        assert_eq!(load(&f).items.len(), 1);
        forget_in(&f, None).unwrap();
        assert!(load(&f).items.is_empty());
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn startup_file_only_accepts_an_existing_document() {
        let d = tmp("startup");
        let doc = d.join("a.docx");
        std::fs::write(&doc, b"x").unwrap();
        let arg = doc.to_string_lossy().to_string();
        let args = |v: &[&str]| v.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        assert_eq!(startup_file_from(vec!["app.exe".to_string(), arg.clone()]), Some(arg.clone()));
        assert_eq!(startup_file_from(vec!["app.exe".to_string(), "--flag".to_string(), arg.clone()]), Some(arg));
        assert_eq!(startup_file_from(args(&["app.exe"])), None);
        assert_eq!(startup_file_from(args(&["app.exe", "relativo.docx"])), None);
        assert_eq!(startup_file_from(vec!["app.exe".to_string(), d.join("no-existe.docx").to_string_lossy().to_string()]), None);
        let exe = d.join("x.exe");
        std::fs::write(&exe, b"x").unwrap();
        assert_eq!(startup_file_from(vec!["app.exe".to_string(), exe.to_string_lossy().to_string()]), None);
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn reads_the_identity_from_the_looma_one_gateway_with_the_docs_token() {
        use std::io::{Read, Write};
        let server = std::net::TcpListener::bind(("127.0.0.1", 0)).unwrap();
        let port = server.local_addr().unwrap().port();
        let token = "ab".repeat(32);
        let want = format!("Authorization: Bearer {token}");
        let handle = std::thread::spawn(move || {
            let (mut c, _) = server.accept().unwrap();
            let mut buf = [0u8; 2048];
            let n = c.read(&mut buf).unwrap();
            let req = String::from_utf8_lossy(&buf[..n]).to_string();
            let body = r#"{"signedIn":true,"id":"u1","name":"Ana"}"#;
            write!(c, "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len()).unwrap();
            req
        });
        let dir = tmp("account");
        std::fs::create_dir_all(dir.join("tokens")).unwrap();
        std::fs::write(dir.join("gateway.json"), format!(r#"{{"version":1,"port":{port}}}"#)).unwrap();
        std::fs::write(dir.join("tokens").join("looma-docs.token"), &token).unwrap();
        let got = account_from(&dir).expect("debía responder");
        assert!(got.contains(r#""signedIn":true"#) && got.contains("Ana"));
        let req = handle.join().unwrap();
        assert!(req.starts_with("GET /account HTTP/1.1") && req.contains(&want), "{req}");
        // Sin gateway.json o con un token mal formado: Looma One «no está».
        std::fs::write(dir.join("tokens").join("looma-docs.token"), "corto").unwrap();
        assert!(account_from(&dir).is_none());
        std::fs::remove_file(dir.join("gateway.json")).unwrap();
        assert!(account_from(&dir).is_none());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
