//! Soporte nativo para iniciar sesión con la cuenta de Looma (Supabase) desde la app de escritorio.
//!
//! El inicio de sesión con proveedores (Google, GitHub, Microsoft) usa el navegador del sistema:
//! 1. `account_oauth_listen` abre un puerto local efímero (solo 127.0.0.1) y devuelve su número.
//! 2. La interfaz pide a Supabase la URL de autorización con `redirectTo=http://127.0.0.1:<puerto>/callback`
//!    y la abre con `open_external_url`.
//! 3. Al terminar, el navegador vuelve a ese puerto; se emite el evento `looma-oauth-callback` con el
//!    `code` (PKCE: sin el verificador guardado en la app, el código no sirve a nadie más).

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

const LISTEN_TIMEOUT: Duration = Duration::from_secs(300);
const MAX_REQUEST_BYTES: usize = 8 * 1024;

/// Solo se abren fuera de la app direcciones https de Looma y de Supabase (inicio de sesión / registro).
pub fn is_allowed_external_url(url: &str) -> bool {
    if url.len() > 4096 || url.chars().any(|c| c.is_control() || c.is_whitespace() || c == '"' || c == '<' || c == '>' || c == '`' || c == '^') {
        return false;
    }
    let Some(rest) = url.strip_prefix("https://") else { return false };
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    // Sin credenciales incrustadas (user@host) ni puertos raros.
    if authority.contains('@') || authority.contains('\\') {
        return false;
    }
    let host = authority.split(':').next().unwrap_or("").to_ascii_lowercase();
    if authority.contains(':') && authority.split(':').nth(1) != Some("443") {
        return false;
    }
    // Wiktionary: enlace a la fuente de los sinónimos.
    host == "languagetool.org" || host == "freedictionaryapi.com" || host == "es.wiktionary.org" || host == "en.wiktionary.org" || host == "getlooma.one" || host.ends_with(".getlooma.one") || host.ends_with(".supabase.co")
}

#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    if !is_allowed_external_url(&url) {
        return Err("Dirección no permitida".to_string());
    }
    #[cfg(target_os = "windows")]
    let res = {
        use std::os::windows::process::CommandExt;
        // rundll32 recibe la URL como argumento propio (sin pasar por cmd), así «&» no se interpreta.
        std::process::Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", &url])
            .creation_flags(0x0800_0000)
            .spawn()
    };
    #[cfg(target_os = "macos")]
    let res = std::process::Command::new("open").arg(&url).spawn();
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let res = std::process::Command::new("xdg-open").arg(&url).spawn();
    res.map(|_| ()).map_err(|e| format!("No se pudo abrir el navegador: {e}"))
}

/// Extrae `code` y `error` de la primera línea de una petición HTTP `GET /callback?...`.
pub fn parse_callback(request: &str) -> Option<(Option<String>, Option<String>)> {
    let line = request.lines().next()?;
    let mut parts = line.split(' ');
    if parts.next()? != "GET" {
        return None;
    }
    let target = parts.next()?;
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    if path != "/callback" {
        return None;
    }
    let (mut code, mut error) = (None, None);
    for pair in query.split('&') {
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        let v = percent_decode(v);
        if v.len() > 2048 {
            continue;
        }
        match k {
            "code" => code = Some(v),
            "error" | "error_description" if error.is_none() => error = Some(v),
            _ => {}
        }
    }
    Some((code, error))
}

fn percent_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        match b[i] {
            b'+' => out.push(b' '),
            b'%' if i + 2 < b.len() => {
                let hex = std::str::from_utf8(&b[i + 1..i + 3]).ok().and_then(|h| u8::from_str_radix(h, 16).ok());
                if let Some(v) = hex {
                    out.push(v);
                    i += 2;
                } else {
                    out.push(b'%');
                }
            }
            c => out.push(c),
        }
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

const DONE_PAGE: &str = "<!doctype html><html lang=\"es\"><meta charset=\"utf-8\"><title>Looma Docs</title><body style=\"font-family:system-ui;background:#05060A;color:#EDEFF5;display:grid;place-items:center;height:100vh;margin:0\"><div style=\"text-align:center\"><h1 style=\"font-weight:600\">Listo ✓</h1><p>Ya puedes volver a Looma Docs. Puedes cerrar esta pestaña.</p></div></body></html>";

fn handle_connection(mut stream: TcpStream) -> Option<(Option<String>, Option<String>)> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let mut buf = vec![0u8; MAX_REQUEST_BYTES];
    let mut total = 0;
    while total < buf.len() {
        match stream.read(&mut buf[total..]) {
            Ok(0) => break,
            Ok(n) => {
                total += n;
                if buf[..total].windows(4).any(|w| w == b"\r\n\r\n") {
                    break;
                }
            }
            Err(_) => break,
        }
    }
    let request = String::from_utf8_lossy(&buf[..total]).into_owned();
    let parsed = parse_callback(&request);
    let (status, body) = if parsed.is_some() { ("200 OK", DONE_PAGE) } else { ("404 Not Found", "No encontrado") };
    let resp = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.write_all(resp.as_bytes());
    parsed
}

/// Abre un puerto local efímero y espera (hasta 5 min) el retorno del navegador. Devuelve el puerto.
#[tauri::command]
pub fn account_oauth_listen(app: AppHandle) -> Result<u16, String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("No se pudo abrir el puerto local: {e}"))?;
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    std::thread::spawn(move || {
        let started = Instant::now();
        while started.elapsed() < LISTEN_TIMEOUT {
            match listener.accept() {
                Ok((stream, addr)) => {
                    if !addr.ip().is_loopback() {
                        continue;
                    }
                    let _ = stream.set_nonblocking(false);
                    if let Some((code, error)) = handle_connection(stream) {
                        let _ = app.emit("looma-oauth-callback", serde_json::json!({ "code": code, "error": error }));
                        return;
                    }
                }
                Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(100)),
                Err(_) => break,
            }
        }
        let _ = app.emit("looma-oauth-callback", serde_json::json!({ "code": null, "error": "timeout" }));
    });
    Ok(port)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn allows_only_looma_and_supabase_https() {
        for ok in [
            "https://getlooma.one/signup",
            "https://www.getlooma.one/login?x=1&y=2",
            "https://abcdxyz.supabase.co/auth/v1/authorize?provider=google&redirect_to=http%3A%2F%2F127.0.0.1%3A5555%2Fcallback",
            "https://getlooma.one:443/x",
        ] {
            assert!(is_allowed_external_url(ok), "{ok}");
        }
    }

    #[test]
    fn rejects_everything_else() {
        for bad in [
            "http://getlooma.one",
            "https://evil.com",
            "https://getlooma.one.evil.com/",
            "https://evilgetlooma.one/",
            "https://getlooma.one@evil.com/",
            "https://evil.com\\@getlooma.one/",
            "https://getlooma.one:8443/",
            "file:///C:/Windows/System32/cmd.exe",
            "javascript:alert(1)",
            "https://getlooma.one/ with space",
            "https://getlooma.one/\nx",
            "https://x.supabase.co.evil.com/",
            "ms-msdt:/id",
            "",
        ] {
            assert!(!is_allowed_external_url(bad), "should reject {bad:?}");
        }
    }

    #[test]
    fn parses_oauth_callbacks() {
        let r = parse_callback("GET /callback?code=abc%2D123&state=x HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n").unwrap();
        assert_eq!(r.0.as_deref(), Some("abc-123"));
        let e = parse_callback("GET /callback?error=access_denied&error_description=No+autorizado HTTP/1.1").unwrap();
        assert_eq!(e.1.as_deref(), Some("access_denied"));
        assert!(parse_callback("GET /otra?code=1 HTTP/1.1").is_none());
        assert!(parse_callback("POST /callback?code=1 HTTP/1.1").is_none());
        assert!(parse_callback("").is_none());
        assert!(parse_callback("GET").is_none());
        let long = format!("GET /callback?code={} HTTP/1.1", "a".repeat(5000));
        assert_eq!(parse_callback(&long).unwrap().0, None);
    }

    #[test]
    fn percent_decoding_is_safe_with_truncated_input() {
        assert_eq!(percent_decode("a%2"), "a%2");
        assert_eq!(percent_decode("%"), "%");
        assert_eq!(percent_decode("%zz"), "%zz");
        assert_eq!(percent_decode("%41%42"), "AB");
        assert_eq!(percent_decode("a+b"), "a b");
    }

    #[test]
    fn loopback_roundtrip() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let h = std::thread::spawn(move || {
            let (s, _) = listener.accept().unwrap();
            handle_connection(s)
        });
        let mut c = TcpStream::connect(("127.0.0.1", port)).unwrap();
        c.write_all(b"GET /callback?code=zzz HTTP/1.1\r\nHost: x\r\n\r\n").unwrap();
        let mut resp = String::new();
        c.read_to_string(&mut resp).unwrap();
        assert!(resp.starts_with("HTTP/1.1 200"));
        assert_eq!(h.join().unwrap().unwrap().0.as_deref(), Some("zzz"));
    }
}
