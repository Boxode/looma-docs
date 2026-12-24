use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

// ============================================================================
// Modelos de Configuración IA + MCP y Memoria Persistente por Documento
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiProviderConfig {
    pub id: String,
    pub name: String,
    /// "google" | "anthropic" | "openai" | "grok" | "custom"
    pub vendor: String,
    pub api_key: String,
    pub model: String,
    pub base_url: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpServerConfig {
    pub id: String,
    pub name: String,
    /// "http" | "stdio"
    pub transport: String,
    pub url: String,
    pub command: String,
    pub args: Vec<String>,
    pub auth_header: String,
    /// Variables de entorno adicionales para un servidor stdio (suelen llevar claves: nunca se muestran en errores).
    #[serde(default)]
    pub env: std::collections::BTreeMap<String, String>,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiConfig {
    pub active_provider_id: String,
    /// Mientras Looma One esté abierto, la IA usa su motor compartido sin que haya que elegirlo. Se apaga al elegir a mano otro proveedor.
    #[serde(default = "default_true")]
    pub auto_looma_one: bool,
    pub copilot_enabled: bool,
    pub use_mcp_in_suggestions: bool,
    pub providers: Vec<AiProviderConfig>,
    pub mcp_servers: Vec<McpServerConfig>,
}

fn default_true() -> bool {
    true
}

impl Default for AiConfig {
    fn default() -> Self {
        Self {
            // De fábrica: IA local y sin envíos automáticos mientras se escribe.
            active_provider_id: "looma-local".to_string(),
            auto_looma_one: true,
            copilot_enabled: false,
            use_mcp_in_suggestions: true,
            providers: vec![
                crate::suite::looma_gateway::default_provider(),
                AiProviderConfig {
                    id: "looma-local".to_string(),
                    name: "Looma IA Integrada (Local)".to_string(),
                    vendor: "custom".to_string(),
                    api_key: String::new(),
                    model: "looma-local".to_string(),
                    base_url: "http://127.0.0.1:11439/v1".to_string(),
                    enabled: true,
                },
                AiProviderConfig {
                    id: "google".to_string(),
                    name: "Google Gemini".to_string(),
                    vendor: "google".to_string(),
                    api_key: String::new(),
                    model: "gemini-2.5-flash".to_string(),
                    base_url: "https://generativelanguage.googleapis.com/v1beta".to_string(),
                    enabled: true,
                },
                AiProviderConfig {
                    id: "anthropic".to_string(),
                    name: "Anthropic Claude".to_string(),
                    vendor: "anthropic".to_string(),
                    api_key: String::new(),
                    model: "claude-sonnet-4-20250514".to_string(),
                    base_url: "https://api.anthropic.com/v1".to_string(),
                    enabled: true,
                },
                AiProviderConfig {
                    id: "openai".to_string(),
                    name: "OpenAI ChatGPT".to_string(),
                    vendor: "openai".to_string(),
                    api_key: String::new(),
                    model: "gpt-4o-mini".to_string(),
                    base_url: "https://api.openai.com/v1".to_string(),
                    enabled: true,
                },
                AiProviderConfig {
                    id: "grok".to_string(),
                    name: "xAI Grok".to_string(),
                    vendor: "grok".to_string(),
                    api_key: String::new(),
                    model: "grok-3-mini".to_string(),
                    base_url: "https://api.x.ai/v1".to_string(),
                    enabled: true,
                },
                AiProviderConfig {
                    id: "custom".to_string(),
                    name: "Personalizado / Ollama".to_string(),
                    vendor: "custom".to_string(),
                    api_key: String::new(),
                    model: "llama3.2".to_string(),
                    base_url: "http://localhost:11434/v1".to_string(),
                    enabled: false,
                },
            ],
            mcp_servers: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryEditEntry {
    pub timestamp: u64,
    pub action: String,
    pub snippet: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryChatMessage {
    pub timestamp: u64,
    pub role: String, // "user" | "assistant" | "mcp"
    pub content: String,
    pub provider: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentMemory {
    pub doc_id: String,
    pub title: String,
    pub file_path: Option<String>,
    pub last_updated: u64,
    pub summary: String,
    pub style_notes: String,
    pub edit_history: Vec<MemoryEditEntry>,
    pub chat_history: Vec<MemoryChatMessage>,
    pub accepted_suggestions: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentMemorySummary {
    pub doc_id: String,
    pub title: String,
    pub file_path: Option<String>,
    pub last_updated: u64,
    pub edit_count: usize,
    pub chat_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpToolInfo {
    pub name: String,
    pub description: String,
    pub input_schema: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpConnectResult {
    pub server_id: String,
    pub server_name: String,
    pub protocol_version: String,
    pub tools: Vec<McpToolInfo>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiCompletionRequest {
    pub doc_id: String,
    pub title: String,
    pub file_path: Option<String>,
    pub prompt: String,
    pub document_excerpt: String,
    pub selected_text: Option<String>,
    pub mcp_context: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiCompletionResponse {
    pub text: String,
    pub provider: String,
    pub model: String,
    pub memory: DocumentMemory,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InlineSuggestRequest {
    pub doc_id: String,
    pub title: String,
    pub file_path: Option<String>,
    pub context_before: String,
    pub document_excerpt: String,
    pub language: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InlineSuggestResponse {
    pub suggestion: String,
    pub reason: String,
    pub source: String, // "google" | "anthropic" | "openai" | "grok" | "custom" | "local"
}

// ============================================================================
// Persistencia en disco (%APPDATA%/LoomaDocs/)
// ============================================================================

pub(crate) fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub(crate) use crate::platform::paths::data_dir;

fn config_path() -> PathBuf {
    data_dir().join("ai_config.json")
}

fn memory_path() -> PathBuf {
    data_dir().join("ai_memory.json")
}

pub(crate) fn load_config_disk() -> AiConfig {
    let mut cfg = load_config_file();
    // Servidores MCP compartidos desde Looma One (no se guardan: se piden cada vez).
    cfg.mcp_servers.retain(|s| !crate::suite::looma_gateway::is_shared_mcp(s));
    cfg.mcp_servers.extend(crate::suite::looma_gateway::shared_mcp_servers());
    cfg
}

fn load_config_file() -> AiConfig {
    let path = config_path();
    if let Ok(raw) = std::fs::read_to_string(&path) {
        if let Ok(mut cfg) = serde_json::from_str::<AiConfig>(&raw) {
            let key = crate::ai::secrets::master_key();
            // Claves de una versión anterior en texto plano: se cifran ahora.
            if crate::ai::secrets::open(&mut cfg, key.as_ref()) && key.is_some() {
                let _ = save_config_disk(&cfg);
            }
            if !cfg.providers.iter().any(|p| p.id == "looma-local") {
                cfg.providers.insert(
                    0,
                    AiProviderConfig {
                        id: "looma-local".to_string(),
                        name: "Looma IA Integrada (Local)".to_string(),
                        vendor: "custom".to_string(),
                        api_key: String::new(),
                        model: "looma-local".to_string(),
                        base_url: "http://127.0.0.1:11439/v1".to_string(),
                        enabled: true,
                    },
                );
            }
            if !cfg.providers.iter().any(|p| p.id == crate::suite::looma_gateway::PROVIDER_ID) {
                // Tras «Looma IA Integrada» (si está) para no cambiar el orden que la persona ya conoce.
                let at = cfg.providers.iter().position(|p| p.id == "looma-local").map(|i| i + 1).unwrap_or(0);
                cfg.providers.insert(at, crate::suite::looma_gateway::default_provider());
            }
            return cfg;
        }
    }
    AiConfig::default()
}

pub(crate) fn save_config_disk(cfg: &AiConfig) -> Result<(), String> {
    let mut cfg = cfg.clone();
    cfg.mcp_servers.retain(|s| !crate::suite::looma_gateway::is_shared_mcp(s));
    let previous = std::fs::read_to_string(config_path()).ok().and_then(|raw| serde_json::from_str::<AiConfig>(&raw).ok());
    crate::ai::secrets::seal(&mut cfg, previous.as_ref(), crate::ai::secrets::master_key().as_ref());
    let json = serde_json::to_string_pretty(&cfg).map_err(|e| e.to_string())?;
    // Archivo temporal y renombrado: un corte a media escritura no pierde la configuración.
    let temp = config_path().with_extension("json.tmp");
    std::fs::write(&temp, json)
        .and_then(|_| std::fs::rename(&temp, config_path()))
        .map_err(|e| format!("Error al guardar configuración IA/MCP: {e}"))
}

pub(crate) fn load_memory_map() -> HashMap<String, DocumentMemory> {
    let path = memory_path();
    if let Ok(raw) = std::fs::read_to_string(&path) {
        if let Ok(map) = serde_json::from_str::<HashMap<String, DocumentMemory>>(&raw) {
            return map;
        }
    }
    HashMap::new()
}

pub(crate) fn save_memory_map(map: &HashMap<String, DocumentMemory>) -> Result<(), String> {
    let json = serde_json::to_string_pretty(map).map_err(|e| e.to_string())?;
    std::fs::write(memory_path(), json).map_err(|e| format!("Error al guardar memoria de documentos: {e}"))
}

pub(crate) fn get_or_create_doc_memory<'a>(
    map: &'a mut HashMap<String, DocumentMemory>,
    doc_id: &str,
    title: &str,
    file_path: Option<String>,
) -> &'a mut DocumentMemory {
    let key = doc_id.trim().to_lowercase();
    let entry = map.entry(key.clone()).or_insert_with(|| DocumentMemory {
        doc_id: key,
        title: title.to_string(),
        file_path: file_path.clone(),
        last_updated: now_secs(),
        summary: String::new(),
        style_notes: String::new(),
        edit_history: Vec::new(),
        chat_history: Vec::new(),
        accepted_suggestions: Vec::new(),
    });
    if !title.trim().is_empty() {
        entry.title = title.to_string();
    }
    if file_path.is_some() {
        entry.file_path = file_path;
    }
    entry
}

// ============================================================================
// Cliente MCP JSON-RPC 2.0 (HTTP / Streamable HTTP y stdio local)
// ============================================================================

pub(crate) fn parse_mcp_tools(val: &Value) -> Vec<McpToolInfo> {
    val.get("tools")
        .and_then(|t| t.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| {
                    let name = item.get("name")?.as_str()?.to_string();
                    let description = item
                        .get("description")
                        .and_then(|d| d.as_str())
                        .unwrap_or("")
                        .to_string();
                    let input_schema = item
                        .get("inputSchema")
                        .cloned()
                        .unwrap_or_else(|| json!({ "type": "object", "properties": {} }));
                    Some(McpToolInfo {
                        name,
                        description,
                        input_schema,
                    })
                })
                .collect()
        })
        .unwrap_or_default()
}

// ============================================================================
// Cliente Multi-Proveedor IA (Google Gemini, Anthropic Claude, OpenAI, Grok, Custom)
// ============================================================================

pub(crate) fn build_memory_system_prompt(mem: &DocumentMemory, mcp_context: Option<&str>) -> String {
    let mut parts = Vec::new();
    parts.push(
        "Eres el asistente inteligente integrado directamente dentro de Looma Docs (como GitHub Copilot para documentos). \
         Siempre recibes el contenido real del documento activo en el mensaje del usuario; analízalo, resúmelo, mejóralo o continúalo directamente sin pedirle al usuario que te envíe el archivo. \
         Responde siempre con precisión, coherencia y en el mismo idioma que escribe el usuario."
            .to_string(),
    );
    parts.push(format!("Documento activo: «{}».", mem.title));
    if !mem.summary.trim().is_empty() {
        parts.push(format!("Resumen recordado del documento: {}", mem.summary.trim()));
    }
    if !mem.style_notes.trim().is_empty() {
        parts.push(format!("Estilo y tono preferido: {}", mem.style_notes.trim()));
    }
    if !mem.edit_history.is_empty() {
        let recent: Vec<String> = mem
            .edit_history
            .iter()
            .rev()
            .take(8)
            .rev()
            .map(|e| format!("- [{}] {}", e.action, e.snippet))
            .collect();
        parts.push(format!("Historial reciente de ediciones en este documento:\n{}", recent.join("\n")));
    }
    if !mem.accepted_suggestions.is_empty() {
        let recent_s: Vec<String> = mem
            .accepted_suggestions
            .iter()
            .rev()
            .take(4)
            .cloned()
            .collect();
        parts.push(format!("Sugerencias previas aceptadas por el usuario:\n- {}", recent_s.join("\n- ")));
    }
    if let Some(mcp_ctx) = mcp_context {
        if !mcp_ctx.trim().is_empty() {
            parts.push(format!("Contexto adicional provisto por servidores MCP:\n{}", mcp_ctx.trim()));
        }
    }
    parts.join("\n\n")
}

pub(crate) fn build_http_agent() -> ureq::Agent {
    build_agent_with_timeouts(15, 60, 20)
}

pub(crate) fn build_agent_with_timeouts(connect_s: u64, read_s: u64, write_s: u64) -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(connect_s))
        .timeout_read(Duration::from_secs(read_s))
        .timeout_write(Duration::from_secs(write_s))
        .resolver(|addr: &str| {
            use std::net::ToSocketAddrs;
            let mut addrs: Vec<std::net::SocketAddr> = addr.to_socket_addrs()?.collect();
            // Priorizar IPv4 en Windows para evitar timeouts `os error 10060` cuando el ISP tiene IPv6 roto
            addrs.sort_by_key(|a| if a.is_ipv4() { 0 } else { 1 });
            Ok(addrs)
        })
        .build()
}

fn format_ureq_error(provider_name: &str, err: ureq::Error) -> String {
    match err {
        ureq::Error::Status(code, resp) => {
            let body = resp.into_string().unwrap_or_default();
            let detail = serde_json::from_str::<Value>(&body)
                .ok()
                .and_then(|v| {
                    v.pointer("/error/message")
                        .or_else(|| v.pointer("/message"))
                        .and_then(|m| m.as_str())
                        .map(|s| s.to_string())
                })
                .unwrap_or_else(|| body.chars().take(260).collect());
            format!("Error {} (HTTP {}): {}", provider_name, code, detail)
        }
        ureq::Error::Transport(t) => {
            let msg = t.message().unwrap_or("Error de red / tiempo de espera agotado");
            format!(
                "Error de conexión con {}: {} (verifica tu internet, proxy/firewall o el modelo configurado).",
                provider_name, msg
            )
        }
    }
}

fn call_ai_provider(
    provider: &AiProviderConfig,
    system_prompt: &str,
    user_prompt: &str,
    max_tokens: u32,
) -> Result<String, String> {
    // «Looma One»: se convierte en un proveedor compatible con OpenAI que apunta al gateway local.
    let resolved = crate::suite::looma_gateway::resolve(provider)?;
    let provider = &resolved;
    let agent = build_http_agent();

    match provider.vendor.as_str() {
        "google" => {
            if provider.api_key.trim().is_empty() {
                return Err("Falta configurar la API Key de Google Gemini.".to_string());
            }
            let base = provider.base_url.trim().trim_end_matches('/');
            let url = format!("{}/models/{}:generateContent", base, provider.model.trim());
            let payload = json!({
                "system_instruction": { "parts": [{ "text": system_prompt }] },
                "contents": [{ "role": "user", "parts": [{ "text": user_prompt }] }],
                "generationConfig": { "maxOutputTokens": max_tokens, "temperature": 0.45 }
            });
            let resp: Value = agent
                .post(&url)
                .set("Content-Type", "application/json")
                .set("x-goog-api-key", provider.api_key.trim())
                .send_json(payload)
                .map_err(|e| format_ureq_error("Google Gemini", e))?
                .into_json()
                .map_err(|e| format!("Respuesta JSON inválida de Gemini: {e}"))?;
            let text = resp
                .pointer("/candidates/0/content/parts/0/text")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            if text.is_empty() {
                return Err("Google Gemini no devolvió texto.".to_string());
            }
            Ok(text)
        }
        "anthropic" => {
            if provider.api_key.trim().is_empty() {
                return Err("Falta configurar la API Key de Anthropic Claude.".to_string());
            }
            let base = provider.base_url.trim().trim_end_matches('/');
            let url = format!("{}/messages", base);
            let payload = json!({
                "model": provider.model.trim(),
                "max_tokens": max_tokens,
                "system": system_prompt,
                "messages": [{ "role": "user", "content": user_prompt }]
            });
            let resp: Value = agent
                .post(&url)
                .set("Content-Type", "application/json")
                .set("x-api-key", provider.api_key.trim())
                .set("anthropic-version", "2023-06-01")
                .send_json(payload)
                .map_err(|e| format_ureq_error("Anthropic Claude", e))?
                .into_json()
                .map_err(|e| format!("Respuesta JSON inválida de Claude: {e}"))?;
            let text = resp
                .pointer("/content/0/text")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            if text.is_empty() {
                return Err("Anthropic Claude no devolvió texto.".to_string());
            }
            Ok(text)
        }
        // OpenAI (ChatGPT), xAI (Grok) y Custom/Ollama comparten el estándar `/chat/completions`
        _ => {
            if provider.vendor != "custom" && provider.api_key.trim().is_empty() {
                return Err(format!("Falta configurar la API Key de {}.", provider.name));
            }
            let base = provider.base_url.trim().trim_end_matches('/');
            let url = format!("{}/chat/completions", base);
            let payload = json!({
                "model": provider.model.trim(),
                "max_tokens": max_tokens,
                "temperature": 0.45,
                "messages": [
                    { "role": "system", "content": system_prompt },
                    { "role": "user", "content": user_prompt }
                ]
            });
            let mut req = agent.post(&url).set("Content-Type", "application/json");
            if !provider.api_key.trim().is_empty() {
                req = req.set("Authorization", &format!("Bearer {}", provider.api_key.trim()));
            }
            let resp: Value = req
                .send_json(payload)
                .map_err(|e| format_ureq_error(&provider.name, e))?
                .into_json()
                .map_err(|e| format!("Respuesta JSON inválida de {}: {e}", provider.name))?;
            let text = resp
                .pointer("/choices/0/message/content")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            if text.is_empty() {
                return Err(format!("{} no devolvió texto.", provider.name));
            }
            Ok(text)
        }
    }
}

// ============================================================================
// Comandos Tauri exportados
// ============================================================================

#[tauri::command]
pub fn ai_get_config() -> AiConfig {
    load_config_disk()
}

#[tauri::command]
pub fn ai_save_config(config: AiConfig) -> Result<(), String> {
    save_config_disk(&config)
}

#[tauri::command]
pub fn ai_load_doc_memory(
    doc_id: String,
    title: String,
    file_path: Option<String>,
) -> DocumentMemory {
    let mut map = load_memory_map();
    let mem = get_or_create_doc_memory(&mut map, &doc_id, &title, file_path).clone();
    let _ = save_memory_map(&map);
    mem
}

#[tauri::command]
pub fn ai_record_doc_edit(
    doc_id: String,
    title: String,
    file_path: Option<String>,
    action: String,
    snippet: String,
) -> DocumentMemory {
    let mut map = load_memory_map();
    let mem = get_or_create_doc_memory(&mut map, &doc_id, &title, file_path);
    let clean_snip: String = snippet.trim().chars().take(180).collect();
    if !clean_snip.is_empty() {
        mem.edit_history.push(MemoryEditEntry {
            timestamp: now_secs(),
            action,
            snippet: clean_snip,
        });
        if mem.edit_history.len() > 40 {
            let drop_n = mem.edit_history.len() - 40;
            mem.edit_history.drain(0..drop_n);
        }
    }
    mem.last_updated = now_secs();
    let out = mem.clone();
    let _ = save_memory_map(&map);
    out
}

#[tauri::command]
pub fn ai_update_doc_notes(
    doc_id: String,
    summary: String,
    style_notes: String,
) -> DocumentMemory {
    let mut map = load_memory_map();
    let mem = get_or_create_doc_memory(&mut map, &doc_id, &doc_id, None);
    mem.summary = summary;
    mem.style_notes = style_notes;
    mem.last_updated = now_secs();
    let out = mem.clone();
    let _ = save_memory_map(&map);
    out
}

#[tauri::command]
pub fn ai_list_doc_memories() -> Vec<DocumentMemorySummary> {
    let map = load_memory_map();
    let mut list: Vec<DocumentMemorySummary> = map
        .values()
        .map(|m| DocumentMemorySummary {
            doc_id: m.doc_id.clone(),
            title: m.title.clone(),
            file_path: m.file_path.clone(),
            last_updated: m.last_updated,
            edit_count: m.edit_history.len(),
            chat_count: m.chat_history.len(),
        })
        .collect();
    list.sort_by(|a, b| b.last_updated.cmp(&a.last_updated));
    list
}

#[tauri::command]
pub async fn mcp_connect_server(server: McpServerConfig) -> Result<McpConnectResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        // Conexión explícita = sesión nueva (descarta la anterior por si cambió la configuración)
        crate::ai::mcp_client::close_server(&server.id);
        let (protocol_version, server_name, tools) = crate::ai::mcp_client::with_session(&server, |s| {
            let tools = s.list_tools()?;
            Ok((s.protocol_version.clone(), s.server_name.clone(), tools))
        })?;
        Ok(McpConnectResult {
            server_id: server.id,
            server_name: if server_name.trim().is_empty() { server.name } else { server_name },
            protocol_version,
            tools,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn mcp_call_tool(
    server: McpServerConfig,
    tool_name: String,
    arguments: Value,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        crate::ai::mcp_client::with_session(&server, |s| s.call_tool(&tool_name, arguments.clone()))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn mcp_disconnect_server(server_id: String) {
    crate::ai::mcp_client::close_server(&server_id);
}

/// Guarda un intercambio del chat en la memoria del documento (el bucle del agente vive en el front).
#[tauri::command]
pub fn ai_append_chat(
    doc_id: String,
    title: String,
    file_path: Option<String>,
    user_text: String,
    assistant_text: String,
    provider: String,
) -> DocumentMemory {
    let mut map = load_memory_map();
    let mem = get_or_create_doc_memory(&mut map, &doc_id, &title, file_path);
    let ts = now_secs();
    mem.chat_history.push(MemoryChatMessage { timestamp: ts, role: "user".to_string(), content: user_text, provider: provider.clone() });
    mem.chat_history.push(MemoryChatMessage { timestamp: ts, role: "assistant".to_string(), content: assistant_text, provider });
    if mem.chat_history.len() > 30 {
        let drop_n = mem.chat_history.len() - 30;
        mem.chat_history.drain(0..drop_n);
    }
    mem.last_updated = ts;
    let out = mem.clone();
    let _ = save_memory_map(&map);
    out
}

#[tauri::command]
pub fn ai_clear_chat(doc_id: String) -> bool {
    let mut map = load_memory_map();
    let key = doc_id.trim().to_lowercase();
    let ok = if let Some(m) = map.get_mut(&key) { m.chat_history.clear(); true } else { false };
    let _ = save_memory_map(&map);
    ok
}

#[tauri::command]
pub async fn ai_complete(request: AiCompletionRequest) -> Result<AiCompletionResponse, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let cfg = load_config_disk();
        let provider = cfg
            .providers
            .iter()
            .find(|p| p.id == cfg.active_provider_id)
            .or_else(|| cfg.providers.first())
            .cloned()
            .ok_or_else(|| "No hay ningún proveedor IA configurado.".to_string())?;

        let mut map = load_memory_map();
        let mem_snapshot =
            get_or_create_doc_memory(&mut map, &request.doc_id, &request.title, request.file_path.clone())
                .clone();

        let sys_prompt = build_memory_system_prompt(&mem_snapshot, request.mcp_context.as_deref());
        let mut user_msg = String::new();
        if !request.document_excerpt.trim().is_empty() {
            let excerpt: String = request.document_excerpt.chars().take(8000).collect();
            user_msg.push_str(&format!("Contenido completo del documento activo «{}»:\n\"\"\"\n{}\n\"\"\"\n\n", request.title, excerpt));
        }
        if let Some(ref sel) = request.selected_text {
            if !sel.trim().is_empty() {
                user_msg.push_str(&format!("Texto seleccionado:\n\"\"\"\n{}\n\"\"\"\n\n", sel.trim()));
            }
        }
        user_msg.push_str(&format!("Solicitud del usuario:\n{}", request.prompt));

        let reply = call_ai_provider(&provider, &sys_prompt, &user_msg, 900)?;

        // Persistir conversación en la memoria propia de ESTE documento
        let mem = get_or_create_doc_memory(&mut map, &request.doc_id, &request.title, request.file_path);
        mem.chat_history.push(MemoryChatMessage {
            timestamp: now_secs(),
            role: "user".to_string(),
            content: request.prompt,
            provider: provider.name.clone(),
        });
        mem.chat_history.push(MemoryChatMessage {
            timestamp: now_secs(),
            role: "assistant".to_string(),
            content: reply.clone(),
            provider: provider.name.clone(),
        });
        if mem.chat_history.len() > 30 {
            let drop_n = mem.chat_history.len() - 30;
            mem.chat_history.drain(0..drop_n);
        }
        mem.last_updated = now_secs();
        let updated_mem = mem.clone();
        let _ = save_memory_map(&map);

        Ok(AiCompletionResponse {
            text: reply,
            provider: provider.name,
            model: provider.model,
            memory: updated_mem,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn ai_suggest_inline(request: InlineSuggestRequest) -> Result<InlineSuggestResponse, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let none = |reason: String| InlineSuggestResponse { suggestion: String::new(), reason, source: "none".to_string() };
        let cfg = load_config_disk();
        if !cfg.copilot_enabled {
            return Ok(none("Las sugerencias en gris están desactivadas.".to_string()));
        }
        let Some(provider) = cfg.providers.iter().find(|p| p.id == cfg.active_provider_id && p.enabled).cloned() else {
            return Ok(none("No hay un modelo de IA activo. Configúralo en «Modelos IA».".to_string()));
        };
        if provider.vendor != "custom" && provider.api_key.trim().is_empty() {
            return Ok(none(format!("Falta la API Key de {} en «Modelos IA».", provider.name)));
        }
        let mut map = load_memory_map();
        let mem = get_or_create_doc_memory(&mut map, &request.doc_id, &request.title, request.file_path.clone()).clone();
        let is_en = request.language.starts_with("en");
        let tail: String = request.context_before.chars().rev().take(700).collect::<String>().chars().rev().collect();
        if tail.trim().len() < 8 {
            return Ok(none(String::new()));
        }
        let system = format!(
            "{}\n\nMODO AUTOCOMPLETADO (como GitHub Copilot): continúa el texto del usuario EXACTAMENTE donde termina. \
             Devuelve SOLO el texto que falta (una frase breve, máximo 25 palabras), sin comillas, sin explicaciones, sin repetir lo ya escrito. \
             Si el texto termina a mitad de palabra, completa esa palabra. Si termina en una frase completa, empieza con un espacio y sigue la idea. \
             Escribe en {}.",
            build_memory_system_prompt(&mem, None),
            if is_en { "English" } else { "español" }
        );
        let user = format!(
            "Documento (extracto):\n{}\n\n---\nTexto justo antes del cursor (continúa desde aquí):\n{}",
            request.document_excerpt.chars().take(2400).collect::<String>(),
            tail
        );
        let step = crate::ai::agent::ChatStepRequest {
            system,
            messages: vec![crate::ai::agent::ChatMsg { role: "user".into(), content: user, tool_calls: vec![], tool_call_id: None, name: None }],
            tools: vec![],
            max_tokens: Some(120),
            temperature: Some(0.3),
            doc_id: None,
            title: None,
            file_path: None,
        };
        match crate::ai::agent::run_chat_step(&provider, &step) {
            Ok(res) => {
                let mut text = res.text.trim_matches(|c| c == '"' || c == '\n' || c == '\r').to_string();
                // El modelo a veces repite el final del texto: se recorta la parte solapada.
                let tail_trim = tail.trim_end();
                for n in (4..=tail_trim.chars().count().min(80)).rev() {
                    let suffix: String = tail_trim.chars().rev().take(n).collect::<String>().chars().rev().collect();
                    if text.starts_with(&suffix) {
                        text = text[suffix.len()..].to_string();
                        break;
                    }
                }
                // Espacio inicial si el texto termina en carácter alfanumérico y la sugerencia empieza con palabra nueva
                let ends_alnum = tail.chars().last().map(|c| c.is_alphanumeric()).unwrap_or(false);
                let starts_alnum = text.chars().next().map(|c| c.is_alphanumeric()).unwrap_or(false);
                let had_space = tail.chars().last().map(|c| c.is_whitespace()).unwrap_or(false);
                if had_space {
                    text = text.trim_start().to_string();
                } else if ends_alnum && starts_alnum && !res.text.starts_with(|c: char| c.is_alphanumeric()) {
                    text = format!(" {text}");
                }
                if text.trim().is_empty() {
                    return Ok(none(String::new()));
                }
                Ok(InlineSuggestResponse {
                    suggestion: text,
                    reason: format!("{} · {}", provider.name, provider.model),
                    source: provider.vendor,
                })
            }
            Err(e) => Ok(none(e)),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
