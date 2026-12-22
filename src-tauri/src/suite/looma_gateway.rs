//! Proveedor de IA «Looma One»: usa el gateway local que ofrece Looma One (motor local compartido por la suite).
//!
//! Docs NO conoce ninguna clave del motor: lee de la carpeta compartida `LoomaSuite` el puerto del gateway
//! (`gateway.json`) y su propio token (`tokens/looma-docs.token`) y habla con `http://127.0.0.1:<puerto>/v1` como con
//! cualquier servidor compatible con OpenAI. Contrato completo: docs/GATEWAY.md de Looma One.
//!
//! Seguridad: la URL se reconstruye SIEMPRE como `http://127.0.0.1:<puerto>/v1` a partir del puerto del archivo (el
//! campo `endpoint` del archivo se ignora), así que un `gateway.json` manipulado no puede desviar el token a otro
//! servidor. La llamada la hace Rust (sin `Origin`), que es lo que exige el gateway.

use std::path::{Path, PathBuf};

use crate::ai::mcp::{AiProviderConfig, McpServerConfig};

/// Las URL de servidores MCP compartidos se guardan como `looma-one:<id>`; la URL real y el token se resuelven al conectar.
pub const MCP_URL_PREFIX: &str = "looma-one:";
const MCP_ID_PREFIX: &str = "looma-one-";

/// `vendor` del proveedor en `ai_config.json`.
pub const VENDOR: &str = "looma-one";
pub const PROVIDER_ID: &str = "looma-one";
const APP_ID: &str = "looma-docs";

pub fn default_provider() -> AiProviderConfig {
    AiProviderConfig {
        id: PROVIDER_ID.to_string(),
        name: "Looma One (IA local compartida)".to_string(),
        vendor: VENDOR.to_string(),
        api_key: String::new(),
        model: "looma-one".to_string(),
        base_url: String::new(),
        enabled: true,
    }
}

/// Carpeta compartida de la suite (misma regla que Looma One).
fn suite_dir() -> Option<PathBuf> {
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
    Some(base.join("LoomaSuite"))
}

/// Carpeta de modelos compartida (la administra Looma One).
pub fn suite_models_dir() -> Option<PathBuf> {
    suite_dir().map(|d| d.join("models"))
}

/// ¿Está Looma One abierto con su gateway respondiendo? (resultado recordado 3 s: se consulta en cada petición de IA)
pub fn available() -> bool {
    use std::sync::Mutex;
    use std::time::{Duration, Instant};
    static CACHE: Mutex<Option<(Instant, bool)>> = Mutex::new(None);
    if let Ok(g) = CACHE.lock() {
        if let Some((at, v)) = *g {
            if at.elapsed() < Duration::from_secs(3) {
                return v;
            }
        }
    }
    let ok = suite_dir()
        .and_then(|dir| resolve_from(&dir).ok())
        .map(|(endpoint, _)| {
            let url = endpoint.trim_end_matches("/v1").to_string() + "/health";
            ureq::AgentBuilder::new()
                .redirects(0)
                .timeout(Duration::from_millis(400))
                .build()
                .get(&url)
                .call()
                .map(|r| r.status() == 200)
                .unwrap_or(false)
        })
        .unwrap_or(false);
    if let Ok(mut g) = CACHE.lock() {
        *g = Some((Instant::now(), ok));
    }
    ok
}

#[tauri::command]
pub async fn looma_gateway_available() -> bool {
    tauri::async_runtime::spawn_blocking(available).await.unwrap_or(false)
}

/// Extrae el puerto de `gateway.json` (versión 1, puerto sin privilegios).
pub fn parse_gateway_port(raw: &str) -> Result<u16, String> {
    let v: serde_json::Value = serde_json::from_str(raw).map_err(|_| "El archivo del gateway de Looma One no es válido.".to_string())?;
    if v.get("version").and_then(|x| x.as_u64()) != Some(1) {
        return Err("Esta versión de Docs no entiende el gateway de tu Looma One; actualiza las dos.".to_string());
    }
    v.get("port")
        .and_then(|p| p.as_u64())
        .filter(|p| (1024..=65535).contains(p))
        .map(|p| p as u16)
        .ok_or_else(|| "El gateway de Looma One no indica un puerto válido.".to_string())
}

/// Un token válido son 64 caracteres hexadecimales.
pub fn parse_token(raw: &str) -> Option<String> {
    let t = raw.trim();
    (t.len() == 64 && t.chars().all(|c| c.is_ascii_hexdigit())).then(|| t.to_string())
}

pub fn endpoint_for(port: u16) -> String {
    format!("http://127.0.0.1:{port}/v1")
}

fn resolve_from(dir: &Path) -> Result<(String, String), String> {
    let info = std::fs::read_to_string(dir.join("gateway.json")).map_err(|_| "Looma One no está abierto. Ábrelo para usar su IA local (o elige otro proveedor).".to_string())?;
    let port = parse_gateway_port(&info)?;
    let token = std::fs::read_to_string(dir.join("tokens").join(format!("{APP_ID}.token")))
        .ok()
        .and_then(|t| parse_token(&t))
        .ok_or_else(|| "Looma One no tiene un acceso para Docs. Ábrelo y revisa «IA y MCP → Apps conectadas».".to_string())?;
    Ok((endpoint_for(port), token))
}

/// Si el proveedor es «Looma One», lo convierte en uno compatible con OpenAI apuntando al gateway; si no, lo deja igual.
pub fn resolve(provider: &AiProviderConfig) -> Result<AiProviderConfig, String> {
    if provider.vendor != VENDOR {
        return Ok(provider.clone());
    }
    let dir = suite_dir().ok_or("No se encontró la carpeta de datos de la suite.")?;
    let (base_url, token) = resolve_from(&dir)?;
    let mut p = provider.clone();
    p.vendor = "custom".to_string();
    p.base_url = base_url;
    p.api_key = token;
    if p.model.trim().is_empty() {
        p.model = "looma-one".to_string();
    }
    Ok(p)
}

pub fn is_shared_mcp(server: &McpServerConfig) -> bool {
    server.url.starts_with(MCP_URL_PREFIX)
}

fn valid_shared_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 32 && id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') && !id.starts_with('-')
}

/// Entradas de la lista de servidores MCP a partir de la respuesta de `GET /mcp` del gateway.
pub fn parse_mcp_index(raw: &str) -> Vec<McpServerConfig> {
    let v: serde_json::Value = serde_json::from_str(raw).unwrap_or_default();
    v.get("servers")
        .and_then(|s| s.as_array())
        .map(|a| {
            a.iter()
                .filter_map(|s| {
                    let id = s.get("id")?.as_str().filter(|i| valid_shared_id(i))?;
                    let name: String = s.get("name")?.as_str()?.chars().filter(|c| !c.is_control()).take(60).collect();
                    Some(McpServerConfig {
                        id: format!("{MCP_ID_PREFIX}{id}"),
                        name: format!("{name} (Looma One)"),
                        transport: "http".to_string(),
                        url: format!("{MCP_URL_PREFIX}{id}"),
                        command: String::new(),
                        args: Vec::new(),
                        auth_header: String::new(),
                        env: Default::default(),
                        enabled: true,
                    })
                })
                .take(32)
                .collect()
        })
        .unwrap_or_default()
}

/// Servidores MCP que la persona compartió con Docs en Looma One (lista vacía si Looma One no está abierto).
pub fn shared_mcp_servers() -> Vec<McpServerConfig> {
    let Some(dir) = suite_dir() else { return Vec::new() };
    let Ok((endpoint, token)) = resolve_from(&dir) else { return Vec::new() };
    let url = endpoint.trim_end_matches("/v1").to_string() + "/mcp";
    let agent = ureq::AgentBuilder::new().redirects(0).timeout(std::time::Duration::from_millis(700)).build();
    match agent.get(&url).set("Authorization", &format!("Bearer {token}")).call() {
        Ok(resp) => {
            let mut raw = String::new();
            let _ = std::io::Read::read_to_string(&mut std::io::Read::take(resp.into_reader(), 64 * 1024), &mut raw);
            parse_mcp_index(&raw)
        }
        Err(_) => Vec::new(),
    }
}

/// Reconstruye la URL (siempre bucle local) y añade el token de Docs. Si no es un servidor compartido, lo deja igual.
pub fn resolve_mcp(server: &McpServerConfig) -> Result<McpServerConfig, String> {
    let Some(id) = server.url.strip_prefix(MCP_URL_PREFIX) else { return Ok(server.clone()) };
    if !valid_shared_id(id) {
        return Err("Servidor MCP de Looma One no válido.".to_string());
    }
    let dir = suite_dir().ok_or("No se encontró la carpeta de datos de la suite.")?;
    let (endpoint, token) = resolve_from(&dir)?;
    let mut s = server.clone();
    s.url = format!("{}/mcp/{id}", endpoint.trim_end_matches("/v1"));
    s.auth_header = token;
    Ok(s)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("docs-gw-{tag}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join("tokens")).unwrap();
        d
    }
    const TOKEN: &str = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    #[test]
    fn reads_the_port_and_rejects_bad_files() {
        assert_eq!(parse_gateway_port(r#"{"version":1,"port":11430}"#), Ok(11430));
        for bad in ["", "no json", r#"{"port":11430}"#, r#"{"version":2,"port":11430}"#, r#"{"version":1,"port":80}"#, r#"{"version":1,"port":70000}"#, r#"{"version":1}"#, r#"{"version":1,"port":"11430"}"#] {
            assert!(parse_gateway_port(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn the_url_is_always_loopback_even_if_the_file_says_otherwise() {
        let d = temp("evil");
        std::fs::write(d.join("gateway.json"), r#"{"version":1,"port":11431,"endpoint":"https://evil.com/v1"}"#).unwrap();
        std::fs::write(d.join("tokens").join("looma-docs.token"), TOKEN).unwrap();
        let (url, token) = resolve_from(&d).unwrap();
        assert_eq!(url, "http://127.0.0.1:11431/v1");
        assert_eq!(token, TOKEN);
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn explains_what_is_missing() {
        let d = temp("missing");
        assert!(resolve_from(&d).unwrap_err().contains("no está abierto"));
        std::fs::write(d.join("gateway.json"), r#"{"version":1,"port":11430}"#).unwrap();
        assert!(resolve_from(&d).unwrap_err().contains("acceso para Docs"));
        std::fs::write(d.join("tokens").join("looma-docs.token"), "corto").unwrap();
        assert!(resolve_from(&d).is_err());
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn only_looma_one_providers_are_rewritten() {
        let mut p = default_provider();
        p.vendor = "openai".to_string();
        p.api_key = "sk-x".to_string();
        let same = resolve(&p).unwrap();
        assert_eq!((same.vendor.as_str(), same.api_key.as_str(), same.base_url.as_str()), ("openai", "sk-x", ""));
    }

    #[test]
    fn shared_mcp_index_is_parsed_defensively() {
        let list = parse_mcp_index(r#"{"servers":[{"id":"github","name":"GitHub"},{"id":"../x","name":"mal"},{"id":"a","name":"x\u0007y"},{"name":"sin id"}]}"#);
        assert_eq!(list.len(), 2);
        assert_eq!((list[0].id.as_str(), list[0].url.as_str(), list[0].transport.as_str()), ("looma-one-github", "looma-one:github", "http"));
        assert_eq!(list[0].name, "GitHub (Looma One)");
        assert!(list[1].name.starts_with("xy"));
        assert!(list.iter().all(|s| s.auth_header.is_empty() && is_shared_mcp(s)));
        assert!(parse_mcp_index("no json").is_empty() && parse_mcp_index("{}").is_empty());
    }

    #[test]
    fn non_shared_mcp_servers_pass_through_and_bad_ids_fail() {
        let mut s = parse_mcp_index(r#"{"servers":[{"id":"a","name":"A"}]}"#).remove(0);
        s.url = "https://example.com/mcp".to_string();
        assert_eq!(resolve_mcp(&s).unwrap().url, "https://example.com/mcp");
        s.url = "looma-one:../../x".to_string();
        assert!(resolve_mcp(&s).is_err());
    }

    #[test]
    fn tokens_must_be_64_hex_chars() {
        assert_eq!(parse_token(&format!("{TOKEN}\n")), Some(TOKEN.to_string()));
        for bad in ["", "abc", &"g".repeat(64), &"a".repeat(65)] {
            assert!(parse_token(bad).is_none());
        }
    }

    #[test]
    fn the_default_provider_has_no_key_and_is_not_openai_compatible_by_itself() {
        let p = default_provider();
        assert_eq!((p.vendor.as_str(), p.api_key.as_str()), (VENDOR, ""));
    }

    /// PRUEBA REAL: con Looma One abierto (gateway en marcha), Docs pide una respuesta por el gateway.
    /// `cargo test --lib live_docs_uses_looma_one -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn live_docs_uses_looma_one() {
        use crate::ai::agent::{run_chat_step, ChatMsg, ChatStepRequest};
        let provider = default_provider();
        let req = ChatStepRequest {
            system: "Responde en español, muy breve.".to_string(),
            messages: vec![ChatMsg { role: "user".into(), content: "Di solo: listo".into(), tool_calls: vec![], tool_call_id: None, name: None }],
            tools: vec![],
            max_tokens: Some(30),
            temperature: Some(0.0),
            doc_id: None,
            title: None,
            file_path: None,
        };
        let res = run_chat_step(&provider, &req).expect("Docs → gateway de Looma One");
        println!("[docs] respuesta vía Looma One: {:?}", res.text.trim());
        assert!(!res.text.trim().is_empty());
        // Un token falso debe ser rechazado con un mensaje claro.
        let mut bad = resolve(&provider).unwrap();
        bad.api_key = "0".repeat(64);
        let err = run_chat_step(&bad, &req).unwrap_err();
        println!("[docs] con token falso: {err}");
        assert!(err.contains("401"));
    }
}
