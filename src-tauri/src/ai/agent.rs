//! Chat con herramientas («function calling») normalizado para todos los proveedores.
//!
//! El bucle del agente vive en el front (necesita tocar el editor); aquí solo se hace UN paso:
//! mensajes neutrales + herramientas → texto y/o llamadas a herramientas, en el formato de cada proveedor.

use crate::ai::mcp::{build_agent_with_timeouts, load_config_disk, AiProviderConfig};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolCall {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub arguments: Value,
    /// Datos opacos del proveedor que hay que devolver tal cual (p. ej. `thoughtSignature` de Gemini).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub extra: Option<Value>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatMsg {
    /// "user" | "assistant" | "tool"
    pub role: String,
    #[serde(default)]
    pub content: String,
    #[serde(default)]
    pub tool_calls: Vec<ToolCall>,
    #[serde(default)]
    pub tool_call_id: Option<String>,
    #[serde(default)]
    pub name: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolDef {
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub input_schema: Value,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatStepRequest {
    pub system: String,
    pub messages: Vec<ChatMsg>,
    #[serde(default)]
    pub tools: Vec<ToolDef>,
    #[serde(default)]
    pub max_tokens: Option<u32>,
    #[serde(default)]
    pub temperature: Option<f32>,
    /// Si viene el documento, se antepone la memoria persistente de ese documento al `system`.
    #[serde(default)]
    pub doc_id: Option<String>,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub file_path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatStepResponse {
    pub text: String,
    pub tool_calls: Vec<ToolCall>,
    pub provider: String,
    pub model: String,
    pub stop_reason: String,
}

// ───────────────────────── esquemas JSON ─────────────────────────

fn object_schema(schema: &Value) -> Value {
    if schema.is_object() && schema.get("type").is_some() {
        schema.clone()
    } else {
        json!({ "type": "object", "properties": {} })
    }
}

/// Gemini solo acepta un subconjunto de OpenAPI: se quitan las claves que rechaza.
pub(crate) fn sanitize_for_gemini(schema: &Value) -> Value {
    match schema {
        Value::Object(map) => {
            let mut out = Map::new();
            for (k, v) in map {
                if matches!(
                    k.as_str(),
                    "$schema" | "$id" | "$ref" | "$defs" | "definitions" | "additionalProperties" | "default"
                        | "examples" | "title" | "patternProperties" | "const" | "exclusiveMinimum" | "exclusiveMaximum"
                        | "oneOf" | "allOf" | "not" | "if" | "then" | "else"
                ) {
                    continue;
                }
                if k == "type" {
                    // `["string","null"]` → "string"
                    if let Some(arr) = v.as_array() {
                        let first = arr.iter().filter_map(|t| t.as_str()).find(|t| *t != "null").unwrap_or("string");
                        out.insert(k.clone(), json!(first));
                        continue;
                    }
                }
                if k == "anyOf" {
                    // Nos quedamos con la primera alternativa no nula
                    if let Some(arr) = v.as_array() {
                        if let Some(first) = arr.iter().find(|s| s.get("type").and_then(|t| t.as_str()) != Some("null")) {
                            if let Value::Object(inner) = sanitize_for_gemini(first) {
                                for (ik, iv) in inner {
                                    out.entry(ik).or_insert(iv);
                                }
                            }
                        }
                    }
                    continue;
                }
                out.insert(k.clone(), sanitize_for_gemini(v));
            }
            if out.get("type").and_then(|t| t.as_str()) == Some("object") && !out.contains_key("properties") {
                out.insert("properties".into(), json!({}));
            }
            Value::Object(out)
        }
        Value::Array(arr) => Value::Array(arr.iter().map(sanitize_for_gemini).collect()),
        other => other.clone(),
    }
}

// ───────────────────────── construcción de peticiones ─────────────────────────

pub(crate) fn build_openai_payload(provider: &AiProviderConfig, req: &ChatStepRequest, with_tools: bool) -> Value {
    let mut messages = vec![json!({ "role": "system", "content": req.system })];
    for m in &req.messages {
        match m.role.as_str() {
            "assistant" => {
                let mut msg = json!({ "role": "assistant", "content": m.content });
                if !m.tool_calls.is_empty() {
                    let calls: Vec<Value> = m
                        .tool_calls
                        .iter()
                        .map(|c| {
                            json!({
                                "id": c.id,
                                "type": "function",
                                "function": { "name": c.name, "arguments": serde_json::to_string(&c.arguments).unwrap_or_else(|_| "{}".into()) }
                            })
                        })
                        .collect();
                    msg["tool_calls"] = Value::Array(calls);
                }
                messages.push(msg);
            }
            "tool" => messages.push(json!({
                "role": "tool",
                "tool_call_id": m.tool_call_id.clone().unwrap_or_default(),
                "content": m.content
            })),
            _ => messages.push(json!({ "role": "user", "content": m.content })),
        }
    }
    let max_tokens = req.max_tokens.unwrap_or(1200);
    let mut payload = json!({ "model": provider.model.trim(), "messages": messages });
    let model = provider.model.trim().to_ascii_lowercase();
    let reasoning_model = provider.vendor == "openai"
        && (model.starts_with("o1") || model.starts_with("o3") || model.starts_with("o4") || model.starts_with("gpt-5"));
    if provider.vendor == "openai" {
        payload["max_completion_tokens"] = json!(max_tokens.max(if reasoning_model { 2000 } else { 0 }));
    } else {
        payload["max_tokens"] = json!(max_tokens);
    }
    if !reasoning_model {
        payload["temperature"] = json!(req.temperature.unwrap_or(0.4));
    }
    if with_tools && !req.tools.is_empty() {
        payload["tools"] = Value::Array(
            req.tools
                .iter()
                .map(|t| {
                    json!({
                        "type": "function",
                        "function": { "name": t.name, "description": t.description, "parameters": object_schema(&t.input_schema) }
                    })
                })
                .collect(),
        );
        payload["tool_choice"] = json!("auto");
    }
    payload
}

pub(crate) fn build_anthropic_payload(provider: &AiProviderConfig, req: &ChatStepRequest) -> Value {
    let mut messages: Vec<Value> = Vec::new();
    // Anthropic exige alternancia user/assistant: se fusionan mensajes consecutivos del mismo rol.
    let mut push = |role: &str, blocks: Vec<Value>| {
        if blocks.is_empty() {
            return;
        }
        if let Some(last) = messages.last_mut() {
            if last["role"] == role {
                if let Some(arr) = last["content"].as_array_mut() {
                    arr.extend(blocks);
                    return;
                }
            }
        }
        messages.push(json!({ "role": role, "content": blocks }));
    };
    for m in &req.messages {
        match m.role.as_str() {
            "assistant" => {
                let mut blocks = Vec::new();
                if !m.content.trim().is_empty() {
                    blocks.push(json!({ "type": "text", "text": m.content }));
                }
                for c in &m.tool_calls {
                    blocks.push(json!({ "type": "tool_use", "id": c.id, "name": c.name, "input": if c.arguments.is_object() { c.arguments.clone() } else { json!({}) } }));
                }
                push("assistant", blocks);
            }
            "tool" => push(
                "user",
                vec![json!({ "type": "tool_result", "tool_use_id": m.tool_call_id.clone().unwrap_or_default(), "content": m.content })],
            ),
            _ => push("user", vec![json!({ "type": "text", "text": m.content })]),
        }
    }
    let mut payload = json!({
        "model": provider.model.trim(),
        "max_tokens": req.max_tokens.unwrap_or(1200),
        "system": req.system,
        "messages": messages,
        "temperature": req.temperature.unwrap_or(0.4)
    });
    if !req.tools.is_empty() {
        payload["tools"] = Value::Array(
            req.tools
                .iter()
                .map(|t| json!({ "name": t.name, "description": t.description, "input_schema": object_schema(&t.input_schema) }))
                .collect(),
        );
    }
    payload
}

pub(crate) fn build_gemini_payload(req: &ChatStepRequest, model: &str, max_default: u32) -> Value {
    let mut contents: Vec<Value> = Vec::new();
    let mut push = |role: &str, parts: Vec<Value>| {
        if parts.is_empty() {
            return;
        }
        if let Some(last) = contents.last_mut() {
            if last["role"] == role {
                if let Some(arr) = last["parts"].as_array_mut() {
                    arr.extend(parts);
                    return;
                }
            }
        }
        contents.push(json!({ "role": role, "parts": parts }));
    };
    for m in &req.messages {
        match m.role.as_str() {
            "assistant" => {
                let mut parts = Vec::new();
                if !m.content.trim().is_empty() {
                    parts.push(json!({ "text": m.content }));
                }
                for c in &m.tool_calls {
                    let mut part = json!({ "functionCall": { "name": c.name, "args": if c.arguments.is_object() { c.arguments.clone() } else { json!({}) } } });
                    if let Some(sig) = &c.extra {
                        part["thoughtSignature"] = sig.clone();
                    }
                    parts.push(part);
                }
                push("model", parts);
            }
            "tool" => push(
                "user",
                vec![json!({ "functionResponse": { "name": m.name.clone().unwrap_or_default(), "response": { "result": m.content } } })],
            ),
            _ => push("user", vec![json!({ "text": m.content })]),
        }
    }
    let mut payload = json!({
        "system_instruction": { "parts": [{ "text": req.system }] },
        "contents": contents,
        "generationConfig": { "maxOutputTokens": req.max_tokens.unwrap_or(max_default), "temperature": req.temperature.unwrap_or(0.4) }
    });
    // Los modelos «flash» 2.5 gastan el presupuesto de salida en «pensar»; en peticiones cortas se desactiva.
    let m = model.to_ascii_lowercase();
    if m.contains("2.5") && m.contains("flash") && req.tools.is_empty() {
        payload["generationConfig"]["thinkingConfig"] = json!({ "thinkingBudget": 0 });
    }
    if !req.tools.is_empty() {
        payload["tools"] = json!([{
            "functionDeclarations": req.tools.iter().map(|t| {
                let mut d = json!({ "name": t.name, "description": t.description });
                let schema = sanitize_for_gemini(&object_schema(&t.input_schema));
                let has_props = schema.get("properties").and_then(|p| p.as_object()).map(|p| !p.is_empty()).unwrap_or(false);
                if has_props {
                    d["parameters"] = schema;
                }
                d
            }).collect::<Vec<_>>()
        }]);
    }
    payload
}

// ───────────────────────── interpretación de respuestas ─────────────────────────

pub(crate) fn parse_openai_response(resp: &Value) -> Result<(String, Vec<ToolCall>, String), String> {
    let msg = resp.pointer("/choices/0/message").ok_or("Respuesta sin mensaje del modelo")?;
    let mut text = msg.get("content").and_then(|c| c.as_str()).unwrap_or("").to_string();
    if text.is_empty() {
        // Algunos servidores devuelven el contenido como lista de partes
        if let Some(parts) = msg.get("content").and_then(|c| c.as_array()) {
            text = parts.iter().filter_map(|p| p.get("text").and_then(|t| t.as_str())).collect::<Vec<_>>().join("");
        }
    }
    let mut calls = Vec::new();
    if let Some(arr) = msg.get("tool_calls").and_then(|t| t.as_array()) {
        for (i, c) in arr.iter().enumerate() {
            let name = c.pointer("/function/name").and_then(|n| n.as_str()).unwrap_or("").to_string();
            if name.is_empty() {
                continue;
            }
            let raw_args = c.pointer("/function/arguments");
            let arguments = match raw_args {
                Some(Value::String(s)) if !s.trim().is_empty() => serde_json::from_str(s).unwrap_or_else(|_| json!({})),
                Some(v @ Value::Object(_)) => v.clone(),
                _ => json!({}),
            };
            let id = c.get("id").and_then(|x| x.as_str()).map(|s| s.to_string()).unwrap_or_else(|| format!("call_{i}"));
            calls.push(ToolCall { id, name, arguments, extra: None });
        }
    }
    let stop = resp.pointer("/choices/0/finish_reason").and_then(|s| s.as_str()).unwrap_or("").to_string();
    Ok((text, calls, stop))
}

pub(crate) fn parse_anthropic_response(resp: &Value) -> Result<(String, Vec<ToolCall>, String), String> {
    let blocks = resp.get("content").and_then(|c| c.as_array()).ok_or("Respuesta sin contenido de Claude")?;
    let mut text = String::new();
    let mut calls = Vec::new();
    for b in blocks {
        match b.get("type").and_then(|t| t.as_str()) {
            Some("text") => text.push_str(b.get("text").and_then(|t| t.as_str()).unwrap_or("")),
            Some("tool_use") => calls.push(ToolCall {
                id: b.get("id").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                name: b.get("name").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                arguments: b.get("input").cloned().unwrap_or_else(|| json!({})),
                extra: None,
            }),
            _ => {}
        }
    }
    let stop = resp.get("stop_reason").and_then(|s| s.as_str()).unwrap_or("").to_string();
    Ok((text, calls, stop))
}

pub(crate) fn parse_gemini_response(resp: &Value) -> Result<(String, Vec<ToolCall>, String), String> {
    if let Some(reason) = resp.pointer("/promptFeedback/blockReason").and_then(|r| r.as_str()) {
        return Err(format!("Gemini bloqueó la solicitud ({reason})."));
    }
    let parts = resp.pointer("/candidates/0/content/parts").and_then(|p| p.as_array());
    let mut text = String::new();
    let mut calls = Vec::new();
    if let Some(parts) = parts {
        for (i, p) in parts.iter().enumerate() {
            if p.get("thought").and_then(|t| t.as_bool()) == Some(true) {
                continue;
            }
            if let Some(t) = p.get("text").and_then(|t| t.as_str()) {
                text.push_str(t);
            }
            if let Some(fc) = p.get("functionCall") {
                calls.push(ToolCall {
                    id: format!("call_{i}"),
                    name: fc.get("name").and_then(|n| n.as_str()).unwrap_or("").to_string(),
                    arguments: fc.get("args").cloned().unwrap_or_else(|| json!({})),
                    extra: p.get("thoughtSignature").cloned(),
                });
            }
        }
    }
    let stop = resp.pointer("/candidates/0/finishReason").and_then(|s| s.as_str()).unwrap_or("").to_string();
    Ok((text, calls, stop))
}

// ───────────────────────── ejecución ─────────────────────────

fn http_error(provider: &AiProviderConfig, err: ureq::Error) -> String {
    match err {
        ureq::Error::Status(code, resp) => {
            let body = resp.into_string().unwrap_or_default();
            let detail = serde_json::from_str::<Value>(&body)
                .ok()
                .and_then(|v| {
                    v.pointer("/error/message")
                        .or_else(|| v.pointer("/message"))
                        .or_else(|| v.pointer("/error"))
                        .and_then(|m| m.as_str().map(|s| s.to_string()))
                })
                .unwrap_or_else(|| body.chars().take(260).collect());
            let hint = match code {
                401 | 403 if provider.id == crate::suite::looma_gateway::PROVIDER_ID => " Looma One cambió o revocó el acceso de Docs; vuelve a intentarlo (si sigue, revisa «IA y MCP → Apps conectadas» en Looma One).",
                401 | 403 => " Revisa la API Key del proveedor.",
                404 => " Revisa el nombre del modelo y la URL base.",
                429 => " Se alcanzó el límite de uso del proveedor; espera un momento o revisa tu plan.",
                _ => "",
            };
            format!("Error {} (HTTP {}): {}.{}", provider.name, code, detail.trim_end_matches('.'), hint)
        }
        ureq::Error::Transport(t) => {
            let msg = t.message().unwrap_or("error de red o tiempo de espera agotado");
            if provider.id == crate::suite::looma_gateway::PROVIDER_ID {
                "Looma One dejó de responder. Comprueba que sigue abierto (o elige otro proveedor).".to_string()
            } else if provider.id == "looma-local" {
                "La IA local no está iniciada. Abre «Modelos IA» y pulsa «Activar» en un modelo local.".to_string()
            } else if provider.base_url.contains("localhost") || provider.base_url.contains("127.0.0.1") {
                format!("No se pudo conectar con {} en {} ({msg}). ¿El servidor local está en marcha?", provider.name, provider.base_url)
            } else {
                format!("Error de conexión con {}: {msg} (revisa internet, proxy o firewall).", provider.name)
            }
        }
    }
}

fn check_credentials(provider: &AiProviderConfig) -> Result<(), String> {
    if provider.vendor != "custom" && provider.api_key.trim().is_empty() {
        return Err(format!("Falta configurar la API Key de {} (pestaña «Modelos IA»).", provider.name));
    }
    if provider.model.trim().is_empty() {
        return Err(format!("Falta indicar el modelo de {}.", provider.name));
    }
    Ok(())
}

pub fn run_chat_step(provider: &AiProviderConfig, req: &ChatStepRequest) -> Result<ChatStepResponse, String> {
    // «Looma One»: se convierte en un proveedor compatible con OpenAI que apunta al gateway local.
    let resolved = crate::suite::looma_gateway::resolve(provider)?;
    let provider = &resolved;
    check_credentials(provider)?;
    let agent = build_agent_with_timeouts(15, 120, 30);
    let base = provider.base_url.trim().trim_end_matches('/');

    let (text, tool_calls, stop_reason) = match provider.vendor.as_str() {
        "google" => {
            let url = format!("{}/models/{}:generateContent", base, provider.model.trim());
            let payload = build_gemini_payload(req, &provider.model, 1200);
            let resp: Value = agent
                .post(&url)
                .set("Content-Type", "application/json")
                .set("x-goog-api-key", provider.api_key.trim())
                .send_json(payload)
                .map_err(|e| http_error(provider, e))?
                .into_json()
                .map_err(|e| format!("Respuesta JSON inválida de Gemini: {e}"))?;
            parse_gemini_response(&resp)?
        }
        "anthropic" => {
            let url = format!("{}/messages", base);
            let payload = build_anthropic_payload(provider, req);
            let resp: Value = agent
                .post(&url)
                .set("Content-Type", "application/json")
                .set("x-api-key", provider.api_key.trim())
                .set("anthropic-version", "2023-06-01")
                .send_json(payload)
                .map_err(|e| http_error(provider, e))?
                .into_json()
                .map_err(|e| format!("Respuesta JSON inválida de Claude: {e}"))?;
            parse_anthropic_response(&resp)?
        }
        _ => {
            let url = format!("{}/chat/completions", base);
            let send = |with_tools: bool| -> Result<ureq::Response, ureq::Error> {
                let payload = build_openai_payload(provider, req, with_tools);
                let mut r = agent.post(&url).set("Content-Type", "application/json");
                if !provider.api_key.trim().is_empty() {
                    r = r.set("Authorization", &format!("Bearer {}", provider.api_key.trim()));
                }
                r.send_json(payload)
            };
            let resp = match send(true).map(|r| r.into_json::<Value>()) {
                Ok(Ok(v)) => v,
                Ok(Err(e)) => return Err(format!("Respuesta JSON inválida de {}: {e}", provider.name)),
                // Modelos locales pequeños a veces no admiten herramientas: se reintenta sin ellas.
                Err(ureq::Error::Status(400 | 422, _)) if !req.tools.is_empty() => send(false)
                    .map_err(|e| http_error(provider, e))?
                    .into_json::<Value>()
                    .map_err(|e| format!("Respuesta JSON inválida de {}: {e}", provider.name))?,
                Err(e) => return Err(http_error(provider, e)),
            };
            parse_openai_response(&resp)?
        }
    };

    if text.trim().is_empty() && tool_calls.is_empty() {
        return Err(format!("{} no devolvió texto.", provider.name));
    }
    Ok(ChatStepResponse {
        text,
        tool_calls,
        provider: provider.name.clone(),
        model: provider.model.clone(),
        stop_reason,
    })
}

/// Elige el proveedor a usar: el que la persona marcó o, si Looma One está abierto y no eligió otro a mano, el de Looma One.
/// Devuelve también el proveedor «de respaldo» (el marcado) cuando se eligió Looma One automáticamente.
pub fn pick_provider(cfg: &crate::ai::mcp::AiConfig, gateway_up: bool) -> Result<(AiProviderConfig, Option<AiProviderConfig>), String> {
    let chosen = cfg
        .providers
        .iter()
        .find(|p| p.id == cfg.active_provider_id)
        .or_else(|| cfg.providers.first())
        .cloned()
        .ok_or_else(|| "No hay ningún proveedor IA configurado.".to_string())?;
    if cfg.auto_looma_one && gateway_up && chosen.vendor != crate::suite::looma_gateway::VENDOR {
        if let Some(one) = cfg.providers.iter().find(|p| p.vendor == crate::suite::looma_gateway::VENDOR && p.enabled) {
            // El respaldo solo puede ser local: el texto nunca pasa a la nube sin que la persona lo haya elegido.
            let fallback = Some(chosen).filter(|p| is_local_endpoint(&p.base_url));
            return Ok((one.clone(), fallback));
        }
    }
    Ok((chosen, None))
}

/// ¿La dirección apunta a este mismo equipo?
fn is_local_endpoint(url: &str) -> bool {
    let rest = url.strip_prefix("http://").or_else(|| url.strip_prefix("https://")).unwrap_or_default();
    let authority = rest.split(['/', '?', '#']).next().unwrap_or_default();
    let host = if authority.starts_with('[') { authority.split_inclusive(']').next() } else { authority.split(':').next() };
    !authority.contains('@') && matches!(host, Some("localhost" | "127.0.0.1" | "[::1]"))
}

pub fn active_provider() -> Result<AiProviderConfig, String> {
    let cfg = load_config_disk();
    pick_provider(&cfg, crate::suite::looma_gateway::available()).map(|(p, _)| p)
}

#[tauri::command]
pub async fn ai_chat_step(mut request: ChatStepRequest) -> Result<ChatStepResponse, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let cfg = load_config_disk();
        let (provider, fallback) = pick_provider(&cfg, crate::suite::looma_gateway::available())?;
        if let Some(doc_id) = request.doc_id.clone() {
            let mut map = crate::ai::mcp::load_memory_map();
            let title = request.title.clone().unwrap_or_default();
            let mem = crate::ai::mcp::get_or_create_doc_memory(&mut map, &doc_id, &title, request.file_path.clone()).clone();
            request.system = format!("{}\n\n{}", crate::ai::mcp::build_memory_system_prompt(&mem, None), request.system);
        }
        match run_chat_step(&provider, &request) {
            // Looma One estaba abierto pero no pudo responder (sin modelo, ocupado…): se sigue con el proveedor de siempre.
            Err(_) if fallback.is_some() => run_chat_step(fallback.as_ref().unwrap(), &request),
            other => other,
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Prueba rápida de un proveedor con los datos que hay ahora en pantalla (aunque no estén guardados).
#[tauri::command]
pub async fn ai_test_provider(provider: AiProviderConfig) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let started = std::time::Instant::now();
        let req = ChatStepRequest {
            system: "Responde con una sola palabra.".to_string(),
            messages: vec![ChatMsg { role: "user".into(), content: "Di: listo".into(), tool_calls: vec![], tool_call_id: None, name: None }],
            tools: vec![],
            max_tokens: Some(40),
            temperature: Some(0.0),
            doc_id: None,
            title: None,
            file_path: None,
        };
        let res = run_chat_step(&provider, &req)?;
        Ok(format!("{} respondió en {} ms: «{}»", res.model, started.elapsed().as_millis(), res.text.trim().chars().take(60).collect::<String>()))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Lista los modelos que ofrece el proveedor (para elegir en un desplegable).
#[tauri::command]
pub async fn ai_list_models(provider: AiProviderConfig) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let provider = crate::suite::looma_gateway::resolve(&provider)?;
        if provider.vendor != "custom" && provider.api_key.trim().is_empty() {
            return Err(format!("Falta la API Key de {}.", provider.name));
        }
        let agent = build_agent_with_timeouts(15, 30, 15);
        let base = provider.base_url.trim().trim_end_matches('/');
        let mut names: Vec<String> = Vec::new();
        match provider.vendor.as_str() {
            "google" => {
                let resp: Value = agent
                    .get(&format!("{base}/models?pageSize=100"))
                    .set("x-goog-api-key", provider.api_key.trim())
                    .call()
                    .map_err(|e| http_error(&provider, e))?
                    .into_json()
                    .map_err(|e| e.to_string())?;
                for m in resp.get("models").and_then(|m| m.as_array()).cloned().unwrap_or_default() {
                    let supports = m
                        .get("supportedGenerationMethods")
                        .and_then(|s| s.as_array())
                        .map(|a| a.iter().any(|x| x == "generateContent"))
                        .unwrap_or(true);
                    if let (true, Some(n)) = (supports, m.get("name").and_then(|n| n.as_str())) {
                        names.push(n.trim_start_matches("models/").to_string());
                    }
                }
            }
            "anthropic" => {
                let resp: Value = agent
                    .get(&format!("{base}/models?limit=100"))
                    .set("x-api-key", provider.api_key.trim())
                    .set("anthropic-version", "2023-06-01")
                    .call()
                    .map_err(|e| http_error(&provider, e))?
                    .into_json()
                    .map_err(|e| e.to_string())?;
                for m in resp.get("data").and_then(|m| m.as_array()).cloned().unwrap_or_default() {
                    if let Some(id) = m.get("id").and_then(|n| n.as_str()) {
                        names.push(id.to_string());
                    }
                }
            }
            _ => {
                let mut r = agent.get(&format!("{base}/models"));
                if !provider.api_key.trim().is_empty() {
                    r = r.set("Authorization", &format!("Bearer {}", provider.api_key.trim()));
                }
                let resp: Value = r.call().map_err(|e| http_error(&provider, e))?.into_json().map_err(|e| e.to_string())?;
                for m in resp.get("data").and_then(|m| m.as_array()).cloned().unwrap_or_default() {
                    if let Some(id) = m.get("id").and_then(|n| n.as_str()) {
                        names.push(id.to_string());
                    }
                }
            }
        }
        names.sort();
        names.dedup();
        Ok(names)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;

    fn provider(vendor: &str) -> AiProviderConfig {
        AiProviderConfig {
            id: vendor.into(),
            name: vendor.into(),
            vendor: vendor.into(),
            api_key: "k".into(),
            model: "m".into(),
            base_url: "http://x".into(),
            enabled: true,
        }
    }

    fn cfg_with(active: &str, auto: bool) -> crate::ai::mcp::AiConfig {
        let mut c = crate::ai::mcp::AiConfig::default();
        c.active_provider_id = active.to_string();
        c.auto_looma_one = auto;
        c
    }

    #[test]
    fn usa_looma_one_solo_si_esta_abierto_y_la_persona_no_eligio_otro() {
        // Looma One abierto + modo automático: gana Looma One y queda el elegido como respaldo.
        let (p, fallback) = pick_provider(&cfg_with("google", true), true).unwrap();
        assert_eq!(p.vendor, "looma-one");
        assert!(fallback.is_none(), "a cloud provider is never a silent fallback");
        let (_, fallback) = pick_provider(&cfg_with("looma-local", true), true).unwrap();
        assert_eq!(fallback.unwrap().id, "looma-local");
        assert!(is_local_endpoint("http://[::1]:11434/v1"));
        for remote in ["http://localhost.evil.com/v1", "http://localhost:1@evil.com", "https://api.openai.com/v1"] {
            assert!(!is_local_endpoint(remote), "{remote}");
        }
        // Looma One cerrado: se usa el proveedor de siempre.
        let (p, fallback) = pick_provider(&cfg_with("google", true), false).unwrap();
        assert_eq!(p.id, "google");
        assert!(fallback.is_none());
        // La persona eligió otro a mano (modo automático apagado): se respeta aunque Looma One esté abierto.
        let (p, fallback) = pick_provider(&cfg_with("anthropic", false), true).unwrap();
        assert_eq!(p.id, "anthropic");
        assert!(fallback.is_none());
        // Si ya eligió Looma One, no hay respaldo que aplicar.
        let (p, fallback) = pick_provider(&cfg_with("looma-one", true), true).unwrap();
        assert_eq!(p.vendor, "looma-one");
        assert!(fallback.is_none());
    }

    #[test]
    fn un_proveedor_looma_one_desactivado_no_se_impone() {
        let mut c = cfg_with("google", true);
        for p in c.providers.iter_mut().filter(|p| p.vendor == "looma-one") {
            p.enabled = false;
        }
        let (p, _) = pick_provider(&c, true).unwrap();
        assert_eq!(p.id, "google");
    }

    #[test]
    fn la_configuracion_antigua_sin_el_campo_arranca_en_automatico() {
        let json = r#"{"activeProviderId":"google","copilotEnabled":true,"useMcpInSuggestions":true,"providers":[],"mcpServers":[]}"#;
        let c: crate::ai::mcp::AiConfig = serde_json::from_str(json).unwrap();
        assert!(c.auto_looma_one);
    }

    fn sample_request() -> ChatStepRequest {
        ChatStepRequest {
            system: "sys".into(),
            messages: vec![
                ChatMsg { role: "user".into(), content: "hola".into(), tool_calls: vec![], tool_call_id: None, name: None },
                ChatMsg {
                    role: "assistant".into(),
                    content: "".into(),
                    tool_calls: vec![
                        ToolCall { id: "a".into(), name: "leer".into(), arguments: json!({"x":1}), extra: None },
                        ToolCall { id: "b".into(), name: "otra".into(), arguments: json!({}), extra: None },
                    ],
                    tool_call_id: None,
                    name: None,
                },
                ChatMsg { role: "tool".into(), content: "r1".into(), tool_calls: vec![], tool_call_id: Some("a".into()), name: Some("leer".into()) },
                ChatMsg { role: "tool".into(), content: "r2".into(), tool_calls: vec![], tool_call_id: Some("b".into()), name: Some("otra".into()) },
            ],
            tools: vec![ToolDef {
                name: "leer".into(),
                description: "Lee".into(),
                input_schema: json!({"type":"object","properties":{"x":{"type":["integer","null"],"default":1}},"additionalProperties":false,"$schema":"x"}),
            }],
            max_tokens: None,
            temperature: None,
            doc_id: None,
            title: None,
            file_path: None,
        }
    }

    #[test]
    fn openai_payload_and_parse() {
        let p = build_openai_payload(&provider("grok"), &sample_request(), true);
        assert_eq!(p["messages"][2]["tool_calls"][0]["function"]["name"], "leer");
        assert_eq!(p["messages"][2]["tool_calls"][0]["function"]["arguments"], "{\"x\":1}");
        assert_eq!(p["messages"][3]["role"], "tool");
        assert_eq!(p["tools"][0]["function"]["name"], "leer");
        assert!(p.get("max_tokens").is_some());
        let o = build_openai_payload(&provider("openai"), &sample_request(), false);
        assert!(o.get("tools").is_none());
        assert!(o.get("max_completion_tokens").is_some());

        let resp = json!({"choices":[{"finish_reason":"tool_calls","message":{"content":null,"tool_calls":[
            {"id":"c1","type":"function","function":{"name":"leer","arguments":"{\"x\":2}"}}]}}]});
        let (text, calls, stop) = parse_openai_response(&resp).unwrap();
        assert!(text.is_empty());
        assert_eq!(calls[0].arguments["x"], 2);
        assert_eq!(stop, "tool_calls");
    }

    #[test]
    fn anthropic_merges_tool_results_and_parses_tool_use() {
        let p = build_anthropic_payload(&provider("anthropic"), &sample_request());
        let msgs = p["messages"].as_array().unwrap();
        assert_eq!(msgs.len(), 3, "user / assistant / user (2 merged results)");
        assert_eq!(msgs[1]["content"][0]["type"], "tool_use");
        assert_eq!(msgs[2]["content"].as_array().unwrap().len(), 2);
        assert_eq!(msgs[2]["content"][0]["tool_use_id"], "a");
        assert_eq!(p["tools"][0]["input_schema"]["type"], "object");

        let resp = json!({"content":[{"type":"text","text":"ok"},{"type":"tool_use","id":"t1","name":"leer","input":{"x":5}}],"stop_reason":"tool_use"});
        let (text, calls, stop) = parse_anthropic_response(&resp).unwrap();
        assert_eq!(text, "ok");
        assert_eq!(calls[0].id, "t1");
        assert_eq!(stop, "tool_use");
    }

    #[test]
    fn gemini_payload_sanitizes_schema_and_roundtrips_signature() {
        let p = build_gemini_payload(&sample_request(), "gemini-2.5-flash", 100);
        let contents = p["contents"].as_array().unwrap();
        assert_eq!(contents[1]["role"], "model");
        assert_eq!(contents[2]["role"], "user");
        assert_eq!(contents[2]["parts"].as_array().unwrap().len(), 2, "merged tool responses");
        let params = &p["tools"][0]["functionDeclarations"][0]["parameters"];
        assert!(params.get("additionalProperties").is_none());
        assert!(params.get("$schema").is_none());
        assert_eq!(params["properties"]["x"]["type"], "integer");
        assert!(params["properties"]["x"].get("default").is_none());

        let resp = json!({"candidates":[{"content":{"parts":[{"text":"hi"},{"functionCall":{"name":"leer","args":{"x":1}},"thoughtSignature":"SIG"}]},"finishReason":"STOP"}]});
        let (text, calls, _) = parse_gemini_response(&resp).unwrap();
        assert_eq!(text, "hi");
        assert_eq!(calls[0].extra, Some(json!("SIG")));
        let mut req = sample_request();
        req.messages[1].tool_calls[0].extra = Some(json!("SIG"));
        let p2 = build_gemini_payload(&req, "gemini-2.5-flash", 100);
        assert_eq!(p2["contents"][1]["parts"][0]["thoughtSignature"], "SIG");
    }

    /// Fake HTTP server: checks that the chat step arrives with tools and returns a tool call.
    #[test]
    fn chat_step_against_mock_openai_server() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let handle = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut buf = vec![0u8; 65536];
            let mut total = 0;
            // read headers + full body
            loop {
                let n = stream.read(&mut buf[total..]).unwrap();
                total += n;
                let s = String::from_utf8_lossy(&buf[..total]).to_string();
                if let Some(pos) = s.find("\r\n\r\n") {
                    let len: usize = s[..pos]
                        .lines()
                        .find_map(|l| l.to_ascii_lowercase().strip_prefix("content-length:").map(|v| v.trim().parse().unwrap()))
                        .unwrap_or(0);
                    if total >= pos + 4 + len {
                        break;
                    }
                }
            }
            let req_text = String::from_utf8_lossy(&buf[..total]).to_string();
            let body = json!({"choices":[{"finish_reason":"tool_calls","message":{"content":"voy a leer","tool_calls":[
                {"id":"z1","type":"function","function":{"name":"looma_read_document","arguments":"{}"}}]}}]}).to_string();
            let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
            stream.write_all(resp.as_bytes()).unwrap();
            req_text
        });
        let mut p = provider("custom");
        p.base_url = format!("http://127.0.0.1:{port}/v1");
        p.api_key = String::new();
        let mut req = sample_request();
        req.tools[0].name = "looma_read_document".into();
        let res = run_chat_step(&p, &req).unwrap();
        assert_eq!(res.tool_calls[0].name, "looma_read_document");
        assert_eq!(res.text, "voy a leer");
        let seen = handle.join().unwrap();
        assert!(seen.contains("/v1/chat/completions"));
        assert!(seen.contains("\"tools\""));
        assert!(seen.contains("looma_read_document"));
    }
}
