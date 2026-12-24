//! Sugerencias ortográficas en línea (servidor compatible con LanguageTool), opcionales.
//! Solo envía la palabra marcada y la anterior. El diccionario interno sigue siendo el respaldo.

use std::io::Read;
use std::time::Duration;

const TIMEOUT: Duration = Duration::from_millis(2500);
const MAX_RESPONSE: u64 = 256 * 1024;
const MAX_WORD_CHARS: usize = 64;
const MAX_SUGGESTIONS: usize = 6;

/// Acepta `https` hacia cualquier servidor, o `http` solo hacia este mismo equipo.
fn check_endpoint(base: &str) -> Result<String, String> {
    let base = base.trim().trim_end_matches('/');
    let invalid = || "La dirección del servidor no es válida.".to_string();
    if base.chars().any(|c| c.is_whitespace() || c.is_control() || matches!(c, '@' | '?' | '#' | '\\')) {
        return Err(invalid());
    }
    let (secure, rest) = match (base.strip_prefix("https://"), base.strip_prefix("http://")) {
        (Some(rest), _) => (true, rest),
        (_, Some(rest)) => (false, rest),
        _ => return Err(invalid()),
    };
    let authority = rest.split('/').next().unwrap_or_default();
    if authority.is_empty() {
        return Err(invalid());
    }
    // La API pública de LanguageTool prohíbe las peticiones automáticas desde aplicaciones.
    let host = authority.split(':').next().unwrap_or_default().trim_end_matches('.').to_ascii_lowercase();
    if host == "api.languagetool.org" || host == "api.languagetoolplus.com" {
        return Err("La API pública de LanguageTool no admite este uso; configura tu propio servidor.".into());
    }
    if !secure {
        let local = ["localhost", "127.0.0.1", "[::1]"].iter().any(|host| {
            authority.strip_prefix(host).is_some_and(|tail| {
                tail.is_empty() || tail.strip_prefix(':').is_some_and(|port| port.parse::<u16>().is_ok())
            })
        });
        if !local {
            return Err("Sin cifrado (http) solo se permite un servidor en este equipo; usa https.".into());
        }
    }
    let root = base.strip_suffix("/v2/check").or_else(|| base.strip_suffix("/v2")).unwrap_or(base);
    Ok(format!("{root}/v2/check"))
}

/// Toma solo las correcciones que cubren exactamente la palabra (posiciones en UTF-16, como LanguageTool).
fn replacements_for(body: &serde_json::Value, start: usize, length: usize) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    let matches = body["matches"].as_array().into_iter().flatten();
    for m in matches.filter(|m| m["offset"].as_u64() == Some(start as u64) && m["length"].as_u64() == Some(length as u64)) {
        for value in m["replacements"].as_array().into_iter().flatten().filter_map(|r| r["value"].as_str()) {
            let usable = !value.is_empty() && value.chars().count() <= MAX_WORD_CHARS && !value.chars().any(char::is_control);
            if usable && out.len() < MAX_SUGGESTIONS && !out.iter().any(|o| o == value) {
                out.push(value.to_string());
            }
        }
    }
    out
}

fn request(url: &str, word: &str, prev: Option<&str>, language: &str) -> Result<Vec<String>, String> {
    let endpoint = check_endpoint(url)?;
    let word = word.trim();
    if word.is_empty() || word.chars().count() > MAX_WORD_CHARS {
        return Ok(Vec::new());
    }
    let prev = prev.map(str::trim).filter(|p| !p.is_empty() && p.chars().count() <= MAX_WORD_CHARS);
    let text = prev.map_or_else(|| word.to_string(), |p| format!("{p} {word}"));
    let start = prev.map_or(0, |p| p.encode_utf16().count() + 1);

    let mut form = vec![("text", text.as_str()), ("language", language)];
    if language == "auto" {
        form.push(("preferredVariants", "en-US"));
    }
    // Sin redirecciones: el texto solo viaja a la dirección que la persona escribió.
    let response = ureq::AgentBuilder::new()
        .timeout(TIMEOUT)
        .redirects(0)
        .build()
        .post(&endpoint)
        .send_form(&form)
        .map_err(|_| "No se pudo consultar el servidor de sugerencias.".to_string())?;

    let mut raw = String::new();
    response
        .into_reader()
        .take(MAX_RESPONSE)
        .read_to_string(&mut raw)
        .map_err(|_| "La respuesta del servidor no se pudo leer.".to_string())?;
    let body: serde_json::Value = serde_json::from_str(&raw).map_err(|_| "El servidor no respondió como LanguageTool.".to_string())?;
    if !body["matches"].is_array() {
        return Err("El servidor no respondió como LanguageTool.".into());
    }
    Ok(replacements_for(&body, start, word.encode_utf16().count()))
}

#[tauri::command]
pub async fn spellcheck_suggest_online(url: String, word: String, prev: Option<String>, language: String) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || request(&url, &word, prev.as_deref(), &language))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use std::net::TcpListener;

    /// Servidor de un solo uso: devuelve `reply` y entrega el cuerpo recibido.
    fn serve(reply: String) -> (String, std::thread::JoinHandle<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://127.0.0.1:{}", listener.local_addr().unwrap().port());
        let handle = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut got = Vec::new();
            let mut buf = [0u8; 1024];
            loop {
                let n = stream.read(&mut buf).unwrap();
                got.extend_from_slice(&buf[..n]);
                let text = String::from_utf8_lossy(&got).into_owned();
                if let Some((head, body)) = text.split_once("\r\n\r\n") {
                    let length = head
                        .lines()
                        .find_map(|l| l.to_ascii_lowercase().strip_prefix("content-length:").and_then(|v| v.trim().parse::<usize>().ok()))
                        .unwrap_or(0);
                    if body.len() >= length || n == 0 {
                        stream.write_all(reply.as_bytes()).unwrap();
                        return text;
                    }
                }
            }
        });
        (url, handle)
    }

    fn ok(body: &str) -> String {
        format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len())
    }

    #[test]
    fn endpoint_requires_https_except_on_this_computer() {
        for good in ["https://lt.example.com", "http://localhost:8081", "http://127.0.0.1:8081/", "http://[::1]:8081/v2"] {
            assert!(check_endpoint(good).unwrap().ends_with("/v2/check"), "{good}");
        }
        for bad in [
            "http://example.com",
            "http://localhost.example.com",
            "http://localhost:80@example.com",
            "ftp://localhost",
            "https://",
            "https://a b",
            "https://api.languagetool.org/v2",
            "https://API.LanguageTool.org.:443",
            "https://api.languagetoolplus.com",
            "https://x.com/?q=1",
        ] {
            assert!(check_endpoint(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn sends_only_the_word_and_the_previous_one_and_keeps_matching_replacements() {
        let body = r#"{"matches":[
            {"offset":0,"length":3,"replacements":[{"value":"otra"}]},
            {"offset":4,"length":5,"replacements":[{"value":"canción"},{"value":"canción"},{"value":"cansón"}]}]}"#;
        let (url, server) = serve(ok(body));
        let out = request(&url, "cancio", None.or(Some("una")), "es").unwrap();
        assert!(out.is_empty(), "length must match the word");
        let sent = server.join().unwrap();
        assert!(sent.starts_with("POST /v2/check"));
        assert!(sent.ends_with("text=una+cancio&language=es"), "{sent}");

        let (url, _server) = serve(ok(body));
        assert_eq!(request(&url, "cansi", Some("una"), "es").unwrap(), ["canción", "cansón"]);
    }

    #[test]
    fn redirects_and_foreign_answers_are_errors() {
        let redirect = "HTTP/1.1 302 Found\r\nLocation: http://example.com/\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        for reply in [redirect.to_string(), ok("<html></html>"), ok("{}")] {
            let (url, _server) = serve(reply);
            assert!(request(&url, "hola", None, "auto").is_err());
        }
    }
}
