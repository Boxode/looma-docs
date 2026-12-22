//! Cliente MCP (Model Context Protocol) completo: JSON-RPC 2.0 sobre HTTP «Streamable» y sobre stdio.
//!
//! Respecto a la primera versión:
//! - Hace el apretón de manos correcto: `initialize` → `notifications/initialized` → peticiones.
//! - HTTP: conserva `Mcp-Session-Id` y `MCP-Protocol-Version`, entiende respuestas JSON y SSE,
//!   ignora notificaciones intermedias y localiza la respuesta por `id`.
//! - stdio: lectura con tiempo límite (ya no se puede colgar), responde `ping` del servidor,
//!   recoge `stderr` para explicar los fallos y mata TODO el árbol de procesos (npx → node).
//! - `tools/list` con paginación (`nextCursor`).
//! - Pool de sesiones por servidor para no relanzar `npx` en cada llamada.

use crate::ai::mcp::{build_agent_with_timeouts, McpServerConfig, McpToolInfo};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

const CLIENT_PROTOCOL: &str = "2025-03-26";
const INIT_TIMEOUT: Duration = Duration::from_secs(90); // `npx` puede descargar el paquete la primera vez
const LIST_TIMEOUT: Duration = Duration::from_secs(45);
const CALL_TIMEOUT: Duration = Duration::from_secs(180);

pub struct McpSession {
    transport: Transport,
    next_id: u64,
    pub protocol_version: String,
    pub server_name: String,
    fingerprint: String,
}

enum Transport {
    Http {
        url: String,
        auth: Option<(String, String)>,
        session_id: Option<String>,
        protocol: String,
    },
    Stdio {
        child: Child,
        stdin: ChildStdin,
        rx: Receiver<String>,
        stderr: Arc<Mutex<String>>,
    },
}

fn fingerprint(server: &McpServerConfig) -> String {
    format!(
        "{}|{}|{}|{}|{}|{:?}",
        server.transport,
        server.url.trim(),
        server.command.trim(),
        server.args.join("\u{1f}"),
        server.auth_header.trim(),
        server.env
    )
}

fn parse_auth(header: &str) -> Option<(String, String)> {
    let auth = header.trim();
    if auth.is_empty() {
        return None;
    }
    // «Cabecera: valor» o solo el token (se envía como Bearer)
    if let Some((k, v)) = auth.split_once(':') {
        let key = k.trim();
        // Un token "Bearer abc" no contiene ':' — pero una URL sí; solo es cabecera si la clave parece un nombre de cabecera
        if !key.is_empty() && key.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
            return Some((key.to_string(), v.trim().to_string()));
        }
    }
    if auth.to_ascii_lowercase().starts_with("bearer ") {
        return Some(("Authorization".to_string(), auth.to_string()));
    }
    Some(("Authorization".to_string(), format!("Bearer {auth}")))
}

/// Extrae de un cuerpo JSON o SSE el mensaje JSON-RPC con el `id` pedido.
pub(crate) fn extract_rpc_response(body: &str, id: u64) -> Result<Value, String> {
    let matches_id = |v: &Value| v.get("id").and_then(|x| x.as_u64()) == Some(id);
    let trimmed = body.trim_start();
    if trimmed.starts_with('{') || trimmed.starts_with('[') {
        let v: Value = serde_json::from_str(trimmed).map_err(|e| format!("JSON MCP inválido: {e}"))?;
        if let Some(arr) = v.as_array() {
            return arr
                .iter()
                .find(|m| matches_id(m))
                .cloned()
                .ok_or_else(|| "El servidor MCP no devolvió la respuesta esperada".to_string());
        }
        return Ok(v);
    }
    // SSE: eventos separados por línea en blanco; cada evento puede tener varias líneas `data:`
    let mut event_data = String::new();
    let mut found: Option<Value> = None;
    let flush = |data: &mut String, found: &mut Option<Value>| {
        if !data.trim().is_empty() {
            if let Ok(v) = serde_json::from_str::<Value>(data.trim()) {
                if matches_id(&v) {
                    *found = Some(v);
                }
            }
        }
        data.clear();
    };
    for line in body.lines() {
        let l = line.trim_end_matches('\r');
        if l.is_empty() {
            flush(&mut event_data, &mut found);
        } else if let Some(rest) = l.strip_prefix("data:") {
            if !event_data.is_empty() {
                event_data.push('\n');
            }
            event_data.push_str(rest.strip_prefix(' ').unwrap_or(rest));
        }
    }
    flush(&mut event_data, &mut found);
    found.ok_or_else(|| "El servidor MCP no devolvió una carga JSON-RPC válida".to_string())
}

fn rpc_error_text(method: &str, err: &Value) -> String {
    let msg = err.get("message").and_then(|m| m.as_str()).unwrap_or("error desconocido");
    let code = err.get("code").map(|c| c.to_string()).unwrap_or_default();
    format!("Error MCP en «{method}» ({code}): {msg}")
}

/// Valida comando y argumentos de un servidor MCP stdio antes de lanzarlo.
/// En Windows el proceso se inicia mediante `cmd /C`, así que los metacaracteres del intérprete
/// (`& | < > ^ %`, saltos de línea, comillas, bytes nulos) permitirían encadenar comandos extra
/// a partir de un valor de configuración manipulado: se rechazan siempre, en cualquier sistema.
pub fn validate_stdio_command(command: &str, args: &[String]) -> Result<(), String> {
    const FORBIDDEN_CMD: &[char] = &['&', '|', '<', '>', '^', '%', '"', '\'', '`', ';', '$', '(', ')', '\n', '\r', '\0'];
    const FORBIDDEN_ARG: &[char] = &['&', '|', '<', '>', '^', '`', '\n', '\r', '\0'];
    let cmd = command.trim();
    if cmd.is_empty() {
        return Err("Falta el comando del servidor MCP (por ejemplo npx).".to_string());
    }
    if cmd.len() > 512 || cmd.contains(FORBIDDEN_CMD) {
        return Err("El comando MCP contiene caracteres no permitidos (& | < > ^ % ; $ comillas o saltos de línea). Indica solo el programa (p. ej. npx) y pon el resto en los argumentos.".to_string());
    }
    if args.len() > 64 {
        return Err("Demasiados argumentos para el servidor MCP.".to_string());
    }
    for a in args {
        if a.len() > 4096 || a.contains(FORBIDDEN_ARG) {
            return Err(format!("Un argumento del servidor MCP contiene caracteres no permitidos: «{}».", a.chars().take(40).collect::<String>()));
        }
        #[cfg(target_os = "windows")]
        if a.contains('%') {
            return Err("En Windows los argumentos MCP no pueden contener «%» (expansión de variables de cmd).".to_string());
        }
    }
    Ok(())
}

/// Valida las variables de entorno de un servidor stdio. Los errores solo nombran la variable, nunca su valor.
pub fn validate_stdio_env(env: &std::collections::BTreeMap<String, String>) -> Result<(), String> {
    if env.len() > 64 {
        return Err("Demasiadas variables de entorno para el servidor MCP.".to_string());
    }
    for (name, value) in env {
        let valid_name = !name.is_empty()
            && name.len() <= 128
            && !name.starts_with(|c: char| c.is_ascii_digit())
            && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
        if !valid_name {
            return Err("El nombre de una variable de entorno MCP no es válido (solo letras, números y «_»).".to_string());
        }
        if value.len() > 8192 || value.contains(['\n', '\r', '\0']) {
            return Err(format!("El valor de la variable de entorno «{name}» no es válido."));
        }
    }
    Ok(())
}

/// Entrecomilla un argumento con las reglas de Windows (las que aplican `CommandLineToArgvW` y Node).
#[cfg(any(target_os = "windows", test))]
fn quote_windows_arg(arg: &str) -> String {
    if !arg.is_empty() && !arg.contains([' ', '\t', '"']) {
        return arg.to_string();
    }
    let mut out = String::from("\"");
    let mut slashes = 0;
    for c in arg.chars() {
        if c == '\\' {
            slashes += 1;
            continue;
        }
        // Las barras solo se duplican delante de una comilla.
        out.push_str(&"\\".repeat(if c == '"' { slashes * 2 + 1 } else { slashes }));
        slashes = 0;
        out.push(c);
    }
    out.push_str(&"\\".repeat(slashes * 2));
    out.push('"');
    out
}

impl McpSession {
    /// Abre la conexión y completa el apretón de manos MCP.
    pub fn open(server: &McpServerConfig) -> Result<Self, String> {
        let fp = fingerprint(server);
        // Servidor compartido desde Looma One: URL del gateway local + token de Docs (se resuelve aquí, nunca se guarda).
        let resolved = crate::suite::looma_gateway::resolve_mcp(server)?;
        let server = &resolved;
        let mut session = if server.transport == "stdio" {
            Self::spawn_stdio(server, fp)?
        } else {
            let url = server.url.trim();
            if url.is_empty() {
                return Err("Falta la URL del servidor MCP.".to_string());
            }
            if !(url.starts_with("http://") || url.starts_with("https://")) {
                return Err("La URL del servidor MCP debe empezar por http:// o https://".to_string());
            }
            McpSession {
                transport: Transport::Http {
                    url: url.to_string(),
                    auth: parse_auth(&server.auth_header),
                    session_id: None,
                    protocol: CLIENT_PROTOCOL.to_string(),
                },
                next_id: 1,
                protocol_version: CLIENT_PROTOCOL.to_string(),
                server_name: server.name.clone(),
                fingerprint: fp,
            }
        };

        let init = session.request(
            "initialize",
            json!({
                "protocolVersion": CLIENT_PROTOCOL,
                "capabilities": {},
                "clientInfo": { "name": "Looma Docs", "version": env!("CARGO_PKG_VERSION") }
            }),
            INIT_TIMEOUT,
        )?;
        if let Some(v) = init.get("protocolVersion").and_then(|v| v.as_str()) {
            session.protocol_version = v.to_string();
            if let Transport::Http { protocol, .. } = &mut session.transport {
                *protocol = v.to_string();
            }
        }
        if let Some(n) = init.pointer("/serverInfo/name").and_then(|v| v.as_str()) {
            if !n.trim().is_empty() {
                session.server_name = n.to_string();
            }
        }
        session.notify("notifications/initialized", json!({}));
        Ok(session)
    }

    fn spawn_stdio(server: &McpServerConfig, fp: String) -> Result<Self, String> {
        let raw_cmd = server.command.trim();
        if raw_cmd.is_empty() {
            return Err("Falta el comando del servidor MCP (por ejemplo npx).".to_string());
        }
        validate_stdio_command(raw_cmd, &server.args)?;
        validate_stdio_env(&server.env)?;
        #[cfg(target_os = "windows")]
        let mut cmd = {
            use std::os::windows::process::CommandExt;
            let mut c = Command::new("cmd");
            // Con /S, cmd quita solo las comillas exteriores: así funcionan las rutas con espacios en el comando y en los argumentos.
            let line = std::iter::once(raw_cmd)
                .chain(server.args.iter().map(String::as_str))
                .map(quote_windows_arg)
                .collect::<Vec<_>>()
                .join(" ");
            c.raw_arg(format!("/S /C \"{line}\""));
            c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
            c
        };
        #[cfg(not(target_os = "windows"))]
        let mut cmd = {
            let mut c = Command::new(raw_cmd);
            c.args(&server.args);
            c
        };
        cmd.envs(&server.env);
        cmd.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
        let mut child = cmd
            .spawn()
            .map_err(|e| format!("No se pudo iniciar el proceso MCP «{raw_cmd}»: {e}"))?;
        let stdin = child.stdin.take().ok_or("No se pudo abrir stdin del proceso MCP")?;
        let stdout = child.stdout.take().ok_or("No se pudo abrir stdout del proceso MCP")?;
        let stderr_pipe = child.stderr.take();

        let (tx, rx) = mpsc::channel::<String>();
        std::thread::spawn(move || {
            let reader = BufReader::new(stdout);
            for line in reader.lines().map_while(Result::ok) {
                if tx.send(line).is_err() {
                    break;
                }
            }
        });
        let stderr_buf = Arc::new(Mutex::new(String::new()));
        if let Some(pipe) = stderr_pipe {
            let buf = stderr_buf.clone();
            std::thread::spawn(move || {
                let reader = BufReader::new(pipe);
                for line in reader.lines().map_while(Result::ok) {
                    if let Ok(mut b) = buf.lock() {
                        b.push_str(&line);
                        b.push('\n');
                        if b.len() > 4000 {
                            let cut = b.len() - 4000;
                            let cut = b.char_indices().map(|(i, _)| i).find(|&i| i >= cut).unwrap_or(0);
                            b.drain(..cut);
                        }
                    }
                }
            });
        }
        Ok(McpSession {
            transport: Transport::Stdio { child, stdin, rx, stderr: stderr_buf },
            next_id: 1,
            protocol_version: CLIENT_PROTOCOL.to_string(),
            server_name: server.name.clone(),
            fingerprint: fp,
        })
    }

    fn stderr_tail(&self) -> String {
        if let Transport::Stdio { stderr, .. } = &self.transport {
            if let Ok(b) = stderr.lock() {
                let t = b.trim();
                if !t.is_empty() {
                    let tail: String = t.chars().rev().take(400).collect::<String>().chars().rev().collect();
                    return format!(" Salida de error del servidor: {tail}");
                }
            }
        }
        String::new()
    }

    /// Notificación (sin respuesta). Los fallos se ignoran a propósito.
    fn notify(&mut self, method: &str, params: Value) {
        let body = json!({ "jsonrpc": "2.0", "method": method, "params": params });
        match &mut self.transport {
            Transport::Http { url, auth, session_id, protocol } => {
                let agent = build_agent_with_timeouts(15, 20, 20);
                let mut req = agent
                    .post(url)
                    .set("Content-Type", "application/json")
                    .set("Accept", "application/json, text/event-stream")
                    .set("MCP-Protocol-Version", protocol);
                if let Some((k, v)) = auth {
                    req = req.set(k, v);
                }
                if let Some(sid) = session_id {
                    req = req.set("Mcp-Session-Id", sid);
                }
                let _ = req.send_json(body);
            }
            Transport::Stdio { stdin, .. } => {
                if let Ok(line) = serde_json::to_string(&body) {
                    let _ = writeln!(stdin, "{line}");
                    let _ = stdin.flush();
                }
            }
        }
    }

    /// Petición con respuesta. Devuelve el campo `result`.
    pub fn request(&mut self, method: &str, params: Value, timeout: Duration) -> Result<Value, String> {
        let id = self.next_id;
        self.next_id += 1;
        let body = json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params });
        let tail_hint = self.stderr_tail();
        let server_name = self.server_name.clone();

        let message = match &mut self.transport {
            Transport::Http { url, auth, session_id, protocol } => {
                let agent = build_agent_with_timeouts(15, timeout.as_secs().max(5), 30);
                let mut req = agent
                    .post(url)
                    .set("Content-Type", "application/json")
                    .set("Accept", "application/json, text/event-stream");
                if method != "initialize" {
                    req = req.set("MCP-Protocol-Version", protocol);
                }
                if let Some((k, v)) = auth {
                    req = req.set(k, v);
                }
                if let Some(sid) = session_id {
                    req = req.set("Mcp-Session-Id", sid);
                }
                let resp = match req.send_json(body) {
                    Ok(r) => r,
                    Err(ureq::Error::Status(code, r)) => {
                        let text = r.into_string().unwrap_or_default();
                        let detail: String = text.chars().take(240).collect();
                        let hint = match code {
                            401 | 403 => " (revisa el token o la cabecera de autorización)",
                            404 | 405 if url.to_ascii_lowercase().trim_end_matches('/').ends_with("/sse") => {
                                " (esta URL parece del transporte antiguo «HTTP+SSE»; usa la URL del endpoint «Streamable HTTP», normalmente /mcp)"
                            }
                            404 => " (¿la URL es correcta? los servidores MCP suelen terminar en /mcp)",
                            _ => "",
                        };
                        return Err(format!("El servidor MCP «{server_name}» respondió HTTP {code}{hint}. {detail}"));
                    }
                    Err(ureq::Error::Transport(t)) => {
                        return Err(format!(
                            "No se pudo conectar con el servidor MCP «{server_name}»: {}",
                            t.message().unwrap_or("error de red o tiempo de espera agotado")
                        ));
                    }
                };
                if method == "initialize" {
                    if let Some(sid) = resp.header("mcp-session-id") {
                        *session_id = Some(sid.to_string());
                    }
                }
                let text = resp.into_string().map_err(|e| format!("No se pudo leer la respuesta MCP: {e}"))?;
                extract_rpc_response(&text, id)?
            }
            Transport::Stdio { stdin, rx, child, .. } => {
                let line = serde_json::to_string(&body).map_err(|e| e.to_string())?;
                writeln!(stdin, "{line}")
                    .and_then(|_| stdin.flush())
                    .map_err(|e| format!("El servidor MCP «{server_name}» se cerró antes de recibir la petición ({e}).{tail_hint}"))?;
                let deadline = Instant::now() + timeout;
                loop {
                    let left = deadline.saturating_duration_since(Instant::now());
                    match rx.recv_timeout(left) {
                        Ok(l) => {
                            let t = l.trim();
                            if t.is_empty() {
                                continue;
                            }
                            let Ok(v) = serde_json::from_str::<Value>(t) else { continue };
                            // Petición del servidor hacia el cliente (ping, roots, sampling…)
                            if v.get("method").is_some() && v.get("id").is_some() {
                                let sid = v.get("id").cloned().unwrap_or(Value::Null);
                                let m = v.get("method").and_then(|x| x.as_str()).unwrap_or("");
                                let reply = if m == "ping" {
                                    json!({ "jsonrpc": "2.0", "id": sid, "result": {} })
                                } else if m == "roots/list" {
                                    json!({ "jsonrpc": "2.0", "id": sid, "result": { "roots": [] } })
                                } else {
                                    json!({ "jsonrpc": "2.0", "id": sid, "error": { "code": -32601, "message": "Método no soportado por Looma Docs" } })
                                };
                                if let Ok(s) = serde_json::to_string(&reply) {
                                    let _ = writeln!(stdin, "{s}");
                                    let _ = stdin.flush();
                                }
                                continue;
                            }
                            if v.get("id").and_then(|x| x.as_u64()) == Some(id) {
                                break v;
                            }
                        }
                        Err(RecvTimeoutError::Timeout) => {
                            kill_tree(child);
                            return Err(format!(
                                "El servidor MCP «{server_name}» no respondió a «{method}» en {} s.{tail_hint}",
                                timeout.as_secs()
                            ));
                        }
                        Err(RecvTimeoutError::Disconnected) => {
                            let tail = self.stderr_tail();
                            return Err(format!("El servidor MCP «{server_name}» terminó inesperadamente.{tail}"));
                        }
                    }
                }
            }
        };

        if let Some(err) = message.get("error") {
            return Err(rpc_error_text(method, err));
        }
        Ok(message.get("result").cloned().unwrap_or(Value::Null))
    }

    pub fn list_tools(&mut self) -> Result<Vec<McpToolInfo>, String> {
        let mut out = Vec::new();
        let mut cursor: Option<String> = None;
        for _ in 0..20 {
            let params = match &cursor {
                Some(c) => json!({ "cursor": c }),
                None => json!({}),
            };
            let res = self.request("tools/list", params, LIST_TIMEOUT)?;
            out.extend(crate::ai::mcp::parse_mcp_tools(&res));
            cursor = res.get("nextCursor").and_then(|c| c.as_str()).map(|s| s.to_string());
            if cursor.is_none() {
                break;
            }
        }
        Ok(out)
    }

    pub fn call_tool(&mut self, name: &str, arguments: Value) -> Result<Value, String> {
        let args = if arguments.is_object() { arguments } else { json!({}) };
        self.request("tools/call", json!({ "name": name, "arguments": args }), CALL_TIMEOUT)
    }
}

impl Drop for McpSession {
    fn drop(&mut self) {
        match &mut self.transport {
            Transport::Stdio { child, .. } => kill_tree(child),
            Transport::Http { url, auth, session_id, .. } => {
                if let Some(sid) = session_id {
                    let agent = build_agent_with_timeouts(5, 5, 5);
                    let mut req = agent.delete(url).set("Mcp-Session-Id", sid);
                    if let Some((k, v)) = auth {
                        req = req.set(k, v);
                    }
                    let _ = req.call();
                }
            }
        }
    }
}

/// Mata el proceso y todos sus hijos (en Windows `cmd /C npx …` deja `node` huérfano si solo se mata `cmd`).
fn kill_tree(child: &mut Child) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        let _ = Command::new("taskkill")
            .args(["/T", "/F", "/PID", &child.id().to_string()])
            .creation_flags(0x0800_0000)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
    let _ = child.kill();
    let _ = child.wait();
}

// ───────────────────────────── Pool de sesiones ─────────────────────────────

type Slot = Arc<Mutex<Option<McpSession>>>;

fn pool() -> &'static Mutex<HashMap<String, Slot>> {
    static POOL: OnceLock<Mutex<HashMap<String, Slot>>> = OnceLock::new();
    POOL.get_or_init(|| Mutex::new(HashMap::new()))
}

fn slot_for(server_id: &str) -> Slot {
    let mut map = pool().lock().unwrap_or_else(|e| e.into_inner());
    map.entry(server_id.to_string()).or_insert_with(|| Arc::new(Mutex::new(None))).clone()
}

/// Ejecuta `f` con una sesión viva del servidor (la reutiliza o la abre). Si falla, reintenta una vez con sesión nueva.
pub fn with_session<T>(
    server: &McpServerConfig,
    mut f: impl FnMut(&mut McpSession) -> Result<T, String>,
) -> Result<T, String> {
    let slot = slot_for(&server.id);
    let mut guard = slot.lock().unwrap_or_else(|e| e.into_inner());
    let fp = fingerprint(server);

    for attempt in 0..2 {
        let reuse = matches!(guard.as_ref(), Some(s) if s.fingerprint == fp);
        if !reuse {
            *guard = None; // cierra la anterior (Drop)
            *guard = Some(McpSession::open(server)?);
        }
        let session = guard.as_mut().expect("sesión abierta");
        match f(session) {
            Ok(v) => return Ok(v),
            Err(e) => {
                // Un error del propio servidor (herramienta inexistente, argumentos inválidos…) no justifica reabrir.
                let transport_failure = e.contains("terminó") || e.contains("se cerró") || e.contains("no respondió")
                    || e.contains("No se pudo conectar") || e.contains("HTTP 404") || e.contains("HTTP 400")
                    || e.contains("session") || e.contains("sesión");
                *guard = None;
                if attempt == 1 || !transport_failure || !reuse {
                    return Err(e);
                }
            }
        }
    }
    Err("No se pudo completar la operación MCP".to_string())
}

/// Cierra todas las sesiones (se llama al salir de la aplicación).
pub fn shutdown_all() {
    let slots: Vec<Slot> = {
        let map = pool().lock().unwrap_or_else(|e| e.into_inner());
        map.values().cloned().collect()
    };
    for s in slots {
        if let Ok(mut g) = s.lock() {
            *g = None;
        }
    }
}

/// Cierra la sesión de un servidor concreto (al reconectar o eliminarlo).
pub fn close_server(server_id: &str) {
    let slot = slot_for(server_id);
    let mut g = slot.lock().unwrap_or_else(|e| e.into_inner());
    *g = None;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_json_and_sse_and_batches() {
        let v = extract_rpc_response(r#"{"jsonrpc":"2.0","id":3,"result":{"ok":1}}"#, 3).unwrap();
        assert_eq!(v["result"]["ok"], 1);
        let sse = "event: message\ndata: {\"jsonrpc\":\"2.0\",\"method\":\"notifications/progress\"}\n\nevent: message\ndata: {\"jsonrpc\":\"2.0\",\"id\":7,\"result\":{\"x\":2}}\n\n";
        assert_eq!(extract_rpc_response(sse, 7).unwrap()["result"]["x"], 2);
        let batch = r#"[{"jsonrpc":"2.0","id":1,"result":{}},{"jsonrpc":"2.0","id":2,"result":{"y":3}}]"#;
        assert_eq!(extract_rpc_response(batch, 2).unwrap()["result"]["y"], 3);
        assert!(extract_rpc_response("garbage", 1).is_err());
    }

    #[test]
    fn parses_auth_headers() {
        assert_eq!(parse_auth("abc123"), Some(("Authorization".into(), "Bearer abc123".into())));
        assert_eq!(parse_auth("Bearer abc"), Some(("Authorization".into(), "Bearer abc".into())));
        assert_eq!(parse_auth("X-Api-Key: k1"), Some(("X-Api-Key".into(), "k1".into())));
        assert_eq!(parse_auth("  "), None);
    }
}

#[cfg(test)]
mod e2e_tests {
    use super::*;
    use std::io::Read;
    use std::net::TcpListener;

    /// Absolute path of a Node fixture in `tests/`, built with the platform separator.
    fn fixture(name: &str) -> String {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("tests").join(name).to_string_lossy().into_owned()
    }

    fn stdio_server(id: &str) -> McpServerConfig {
        McpServerConfig {
            id: id.into(),
            name: "mock".into(),
            transport: "stdio".into(),
            url: String::new(),
            command: "node".into(),
            args: vec![fixture("mock_mcp_server.cjs")],
            auth_header: String::new(),
            env: Default::default(),
            enabled: true,
        }
    }

    #[test]
    fn stdio_handshake_pagination_calls_and_session_reuse() {
        let srv = stdio_server("t-stdio");
        let tools = with_session(&srv, |s| s.list_tools()).expect("list");
        assert_eq!(tools.iter().map(|t| t.name.as_str()).collect::<Vec<_>>(), vec!["echo", "sumar"], "pagination");
        let out = with_session(&srv, |s| s.call_tool("echo", json!({"text":"hola"}))).expect("call");
        assert_eq!(out["content"][0]["text"], "eco:hola");
        let sum = with_session(&srv, |s| s.call_tool("sumar", json!({"a":2,"b":3}))).expect("sum");
        assert_eq!(sum["content"][0]["text"], "5");
        let err = with_session(&srv, |s| s.call_tool("nope", json!({}))).unwrap_err();
        assert!(err.contains("Unknown tool"), "{err}");
        // after a server error the session is still usable
        assert!(with_session(&srv, |s| s.call_tool("echo", json!({"text":"x"}))).is_ok());
        close_server("t-stdio");
    }

    /// Starts the mock server from a folder with spaces and returns what it received.
    fn inspect(srv: &McpServerConfig) -> Value {
        let out = with_session(srv, |s| s.call_tool("inspect", json!({}))).expect("inspect");
        close_server(&srv.id);
        serde_json::from_str(out["content"][0]["text"].as_str().unwrap()).unwrap()
    }

    #[test]
    fn stdio_supports_spaces_env_and_sends_the_real_version() {
        let dir = std::env::temp_dir().join(format!("looma mcp con espacios {}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let script = dir.join("mock server.cjs");
        std::fs::copy(fixture("mock_mcp_server.cjs"), &script).unwrap();
        let folder = format!("{}{}", dir.to_string_lossy(), std::path::MAIN_SEPARATOR);

        let mut srv = stdio_server("t-spaces");
        srv.args = vec![script.to_string_lossy().into_owned(), folder.clone(), "a \"b\" c".into(), String::new()];
        srv.env.insert("LOOMA_TEST_KEY".into(), "s3cr%PATH%&t = ok".into());
        let seen = inspect(&srv);
        assert_eq!(seen["argv"], json!([folder, "a \"b\" c", ""]));
        assert_eq!(seen["env"], "s3cr%PATH%&t = ok");
        assert_eq!(seen["client"]["version"], env!("CARGO_PKG_VERSION"));

        // The command itself may also live in a folder with spaces (for example C:\Program Files).
        #[cfg(target_os = "windows")]
        {
            let wrapper = dir.join("mi servidor.cmd");
            std::fs::write(&wrapper, "@node \"%~dp0mock server.cjs\" %*\r\n").unwrap();
            let mut srv = stdio_server("t-spaces-cmd");
            srv.command = wrapper.to_string_lossy().into_owned();
            srv.args = vec!["C:\\Mis documentos".into(), "fin".into()];
            assert_eq!(inspect(&srv)["argv"], json!(["C:\\Mis documentos", "fin"]));
        }
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn dangerous_commands_never_start_a_process() {
        let mut srv = stdio_server("t-inject");
        srv.args.push("x & calc".into());
        assert!(McpSession::open(&srv).err().unwrap().contains("caracteres no permitidos"));
        let mut srv = stdio_server("t-inject-cmd");
        srv.command = "node & calc".into();
        assert!(McpSession::open(&srv).err().unwrap().contains("caracteres no permitidos"));
        let mut srv = stdio_server("t-inject-env");
        srv.env.insert("CLAVE".into(), "secreto\notra".into());
        let err = McpSession::open(&srv).err().unwrap();
        assert!(err.contains("CLAVE") && !err.contains("secreto"), "{err}");
    }

    #[test]
    fn stdio_missing_command_reports_cleanly_and_timeouts_do_not_hang() {
        let mut bad = stdio_server("t-bad");
        bad.args = vec![fixture("hang_server.cjs")];
        let started = Instant::now();
        let mut s = match McpSession::spawn_stdio(&bad, "x".into()) {
            Ok(s) => s,
            Err(e) => panic!("{e}"),
        };
        let r = s.request("initialize", json!({}), Duration::from_millis(600));
        assert!(r.unwrap_err().contains("no respondió"));
        assert!(started.elapsed() < Duration::from_secs(10));
    }

    #[test]
    fn http_streamable_with_session_header_and_sse() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let seen = std::thread::spawn(move || {
            let mut log: Vec<String> = Vec::new();
            for _ in 0..4 {
                let Ok((mut st, _)) = listener.accept() else { break };
                let mut buf = vec![0u8; 65536];
                let mut total = 0;
                loop {
                    let n = st.read(&mut buf[total..]).unwrap_or(0);
                    total += n;
                    let s = String::from_utf8_lossy(&buf[..total]).to_string();
                    if let Some(p) = s.find("\r\n\r\n") {
                        let len: usize = s[..p].lines().find_map(|l| l.to_ascii_lowercase().strip_prefix("content-length:").map(|v| v.trim().parse().unwrap())).unwrap_or(0);
                        if total >= p + 4 + len || n == 0 { break; }
                    } else if n == 0 { break; }
                }
                let req = String::from_utf8_lossy(&buf[..total]).to_string();
                let body = req.split("\r\n\r\n").nth(1).unwrap_or("").to_string();
                let v: Value = serde_json::from_str(&body).unwrap_or(json!({}));
                let method = v["method"].as_str().unwrap_or("").to_string();
                log.push(format!("{method}|sid={}", req.to_ascii_lowercase().contains("mcp-session-id: sess-42")));
                let (ctype, extra, payload) = match method.as_str() {
                    "initialize" => ("application/json", "Mcp-Session-Id: sess-42\r\n", json!({"jsonrpc":"2.0","id":v["id"],"result":{"protocolVersion":"2025-03-26","serverInfo":{"name":"http-mock"}}}).to_string()),
                    "notifications/initialized" => { let r = "HTTP/1.1 202 Accepted\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"; use std::io::Write; st.write_all(r.as_bytes()).unwrap(); continue; }
                    "tools/list" => ("text/event-stream", "", format!("event: message\ndata: {}\n\n", json!({"jsonrpc":"2.0","id":v["id"],"result":{"tools":[{"name":"ping","description":"p","inputSchema":{"type":"object"}}]}}))),
                    _ => ("application/json", "", json!({"jsonrpc":"2.0","id":v["id"],"result":{"content":[{"type":"text","text":"pong"}]}}).to_string()),
                };
                use std::io::Write;
                let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: {ctype}\r\n{extra}Content-Length: {}\r\nConnection: close\r\n\r\n{payload}", payload.len());
                st.write_all(resp.as_bytes()).unwrap();
            }
            log
        });
        let srv = McpServerConfig { id: "t-http".into(), name: "h".into(), transport: "http".into(), url: format!("http://127.0.0.1:{port}/mcp"), command: String::new(), args: vec![], auth_header: "tok".into(), env: Default::default(), enabled: true };
        let mut s = McpSession::open(&srv).expect("open");
        assert_eq!(s.server_name, "http-mock");
        let tools = s.list_tools().expect("tools");
        assert_eq!(tools[0].name, "ping");
        let out = s.call_tool("ping", json!({})).expect("call");
        assert_eq!(out["content"][0]["text"], "pong");
        std::mem::forget(s); // avoids the final DELETE (the mock is no longer listening)
        let log = seen.join().unwrap();
        assert_eq!(log[0], "initialize|sid=false");
        assert!(log.contains(&"notifications/initialized|sid=true".to_string()), "{log:?}");
        assert!(log.contains(&"tools/call|sid=true".to_string()), "{log:?}");
    }
}

#[cfg(test)]
mod command_validation_tests {
    use super::{quote_windows_arg, validate_stdio_command, validate_stdio_env};

    fn v(c: &str, a: &[&str]) -> Result<(), String> {
        validate_stdio_command(c, &a.iter().map(|s| s.to_string()).collect::<Vec<_>>())
    }

    #[test]
    fn accepts_normal_servers() {
        assert!(v("npx", &["-y", "@modelcontextprotocol/server-filesystem", "C:\\Users\\a\\Docs"]).is_ok());
        assert!(v("node", &["server.js", "--port=3000"]).is_ok());
        assert!(v("uvx", &["mcp-server-fetch"]).is_ok());
    }

    #[test]
    fn quotes_windows_arguments() {
        assert_eq!(quote_windows_arg("-y"), "-y");
        assert_eq!(quote_windows_arg(r"C:\a\b"), r"C:\a\b");
        assert_eq!(quote_windows_arg(r"C:\Mis documentos\"), r#""C:\Mis documentos\\""#);
        assert_eq!(quote_windows_arg(r#"a "b""#), r#""a \"b\"""#);
        assert_eq!(quote_windows_arg(""), "\"\"");
    }

    #[test]
    fn validates_environment_variables() {
        let one = |k: &str, v: &str| validate_stdio_env(&[(k.to_string(), v.to_string())].into_iter().collect());
        assert!(one("API_KEY", "a=b & c%").is_ok());
        for bad in ["", "1A", "A B", "A=B", "A-B", "A\0"] {
            assert!(one(bad, "x").is_err(), "should reject {bad:?}");
        }
        assert!(one("A", "x\0y").is_err());
        assert!(one("A", "x\ny").is_err());
    }

    #[test]
    fn a_config_saved_before_env_existed_still_loads() {
        let raw = r#"{"id":"a","name":"n","transport":"stdio","url":"","command":"npx","args":[],"authHeader":"","enabled":true}"#;
        assert!(serde_json::from_str::<crate::ai::mcp::McpServerConfig>(raw).unwrap().env.is_empty());
    }

    #[test]
    fn rejects_injection_in_command() {
        for bad in ["", "  ", "npx & calc", "npx | more", "npx; rm -rf /", "npx > out.txt", "npx\nnotepad", "$(whoami)", "`id`", "npx ^& calc", "%COMSPEC%", "npx\0"] {
            assert!(v(bad, &[]).is_err(), "should reject {bad:?}");
        }
    }

    #[test]
    fn rejects_injection_in_args() {
        for bad in ["a & calc", "a | b", "a > b", "a\nb", "x^y", "a\0"] {
            assert!(v("npx", &[bad]).is_err(), "should reject {bad:?}");
        }
        let many: Vec<String> = (0..100).map(|i| i.to_string()).collect();
        assert!(validate_stdio_command("npx", &many).is_err());
    }
}
