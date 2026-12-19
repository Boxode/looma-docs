use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs::File;
use std::io::{Cursor, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::commands::mcp::{build_http_agent, data_dir, load_config_disk, save_config_disk};

const LOCAL_AI_PORT: u16 = 11439;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalModelInfo {
    pub id: String,
    pub name: String,
    pub description: String,
    pub size_mb: u64,
    pub min_ram_gb: u64,
    pub filename: String,
    pub download_url: String,
    pub installed: bool,
    pub active: bool,
    pub recommended: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalAiProgress {
    pub stage: String, // "engine" | "model" | "starting" | "ready" | "error"
    pub label: String,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub percent: u8,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalAiStatus {
    pub system_ram_gb: u64,
    pub cpu_cores: usize,
    pub safe_threads: usize,
    pub recommended_model_id: String,
    pub engine_installed: bool,
    pub running_model_id: Option<String>,
    pub endpoint_url: String,
    pub progress: Option<LocalAiProgress>,
    pub models: Vec<LocalModelInfo>,
}

struct LocalAiInner {
    child: Option<Child>,
    running_model_id: Option<String>,
    progress: Option<LocalAiProgress>,
}

pub struct LocalAiState(Mutex<LocalAiInner>);

impl Default for LocalAiState {
    fn default() -> Self {
        Self(Mutex::new(LocalAiInner {
            child: None,
            running_model_id: None,
            progress: None,
        }))
    }
}

impl Drop for LocalAiState {
    fn drop(&mut self) {
        if let Ok(mut guard) = self.0.lock() {
            if let Some(ref mut child) = guard.child {
                let _ = child.kill();
                let _ = child.wait();
            }
        }
    }
}

fn runtime_dir() -> PathBuf {
    let dir = data_dir().join("runtime");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

fn models_dir() -> PathBuf {
    let dir = data_dir().join("models");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

fn server_exe_path() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        runtime_dir().join("llama-server.exe")
    }
    #[cfg(not(target_os = "windows"))]
    {
        runtime_dir().join("llama-server")
    }
}

fn detect_system_ram_gb() -> u64 {
    static CACHED_RAM: OnceLock<u64> = OnceLock::new();
    *CACHED_RAM.get_or_init(|| {
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            let mut cmd = Command::new("powershell");
            cmd.args([
                "-NoProfile",
                "-Command",
                "[math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)",
            ])
            .creation_flags(0x08000000);
            if let Ok(out) = cmd.output() {
                if let Ok(s) = String::from_utf8(out.stdout) {
                    if let Ok(gb) = s.trim().parse::<u64>() {
                        if gb > 0 {
                            return gb;
                        }
                    }
                }
            }
        }
        8
    })
}

fn detect_cpu_cores() -> usize {
    std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(4)
}

fn recommend_model_for_ram(ram_gb: u64) -> &'static str {
    if ram_gb <= 8 {
        "gemma-3-1b"
    } else if ram_gb <= 12 {
        "qwen2.5-1.5b"
    } else if ram_gb <= 20 {
        "qwen2.5-3b"
    } else {
        "gemma-3-4b"
    }
}

fn curated_models() -> Vec<(&'static str, &'static str, &'static str, u64, u64, &'static str, &'static str)> {
    vec![
        (
            "gemma-3-1b",
            "Gemma 3 1B (Ultraligero)",
            "Ideal para PCs de 4–8 GB RAM. Instantáneo para sugerencias Copilot y corrección rápida.",
            806,
            4,
            "google_gemma-3-1b-it-Q4_K_M.gguf",
            "https://huggingface.co/bartowski/google_gemma-3-1b-it-GGUF/resolve/main/google_gemma-3-1b-it-Q4_K_M.gguf",
        ),
        (
            "qwen2.5-1.5b",
            "Qwen 2.5 1.5B (Ligero ES/EN)",
            "Mejor equilibrio en PCs modestas (8 GB RAM). Excelente español, resúmenes y coherencia.",
            1120,
            6,
            "qwen2.5-1.5b-instruct-q4_k_m.gguf",
            "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf",
        ),
        (
            "qwen2.5-3b",
            "Qwen 2.5 3B (Equilibrado)",
            "Gran calidad de redacción, tablas y documentos largos para equipos de 8–16 GB RAM.",
            1930,
            8,
            "qwen2.5-3b-instruct-q4_k_m.gguf",
            "https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf",
        ),
        (
            "gemma-3-4b",
            "Gemma 3 4B (Alta Calidad)",
            "Máxima fluidez y coherencia editorial en local. Ideal para equipos con 16–32 GB RAM.",
            2490,
            12,
            "google_gemma-3-4b-it-Q4_K_M.gguf",
            "https://huggingface.co/bartowski/google_gemma-3-4b-it-GGUF/resolve/main/google_gemma-3-4b-it-Q4_K_M.gguf",
        ),
    ]
}

fn emit_progress(app: &AppHandle, state: &LocalAiState, prog: Option<LocalAiProgress>) {
    if let Ok(mut g) = state.0.lock() {
        g.progress = prog.clone();
    }
    let _ = app.emit("local-ai-progress", &prog);
}

fn download_file_with_progress(
    url: &str,
    dest: &Path,
    stage: &str,
    label: &str,
    app: &AppHandle,
    state: &LocalAiState,
) -> Result<(), String> {
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(20))
        .timeout_read(Duration::from_secs(120))
        .resolver(|addr: &str| {
            use std::net::ToSocketAddrs;
            let mut addrs: Vec<std::net::SocketAddr> = addr.to_socket_addrs()?.collect();
            addrs.sort_by_key(|a| if a.is_ipv4() { 0 } else { 1 });
            Ok(addrs)
        })
        .build();

    let resp = agent
        .get(url)
        .set("User-Agent", "LoomaDocs/1.0")
        .call()
        .map_err(|e| format!("Error descargando {}: {}", label, e))?;

    let total_bytes: u64 = resp
        .header("Content-Length")
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(0);

    let part_path = dest.with_extension("part");
    let mut file = File::create(&part_path)
        .map_err(|e| format!("No se pudo crear archivo temporal: {e}"))?;
    let mut reader = resp.into_reader();
    let mut buf = [0u8; 65536];
    let mut downloaded: u64 = 0;
    let mut last_emit = Instant::now();

    emit_progress(
        app,
        state,
        Some(LocalAiProgress {
            stage: stage.to_string(),
            label: label.to_string(),
            downloaded_bytes: 0,
            total_bytes,
            percent: 0,
        }),
    );

    loop {
        let n = reader
            .read(&mut buf)
            .map_err(|e| format!("Error leyendo descarga de {}: {e}", label))?;
        if n == 0 {
            break;
        }
        file.write_all(&buf[..n])
            .map_err(|e| format!("Error guardando {}: {e}", label))?;
        downloaded += n as u64;

        if last_emit.elapsed() >= Duration::from_millis(250) {
            let pct = if total_bytes > 0 {
                ((downloaded as f64 / total_bytes as f64) * 100.0).min(99.0) as u8
            } else {
                0
            };
            emit_progress(
                app,
                state,
                Some(LocalAiProgress {
                    stage: stage.to_string(),
                    label: label.to_string(),
                    downloaded_bytes: downloaded,
                    total_bytes,
                    percent: pct,
                }),
            );
            last_emit = Instant::now();
        }
    }

    file.flush().ok();
    drop(file);
    if dest.exists() {
        let _ = std::fs::remove_file(dest);
    }
    std::fs::rename(&part_path, dest)
        .map_err(|e| format!("No se pudo finalizar archivo {}: {e}", label))?;
    Ok(())
}

fn ensure_llama_server_installed(app: &AppHandle, state: &LocalAiState) -> Result<PathBuf, String> {
    let exe = server_exe_path();
    if exe.exists() {
        return Ok(exe);
    }

    emit_progress(
        app,
        state,
        Some(LocalAiProgress {
            stage: "engine".to_string(),
            label: "Buscando motor llama.cpp compatible...".to_string(),
            downloaded_bytes: 0,
            total_bytes: 0,
            percent: 0,
        }),
    );

    let agent = build_http_agent();
    let release: Value = agent
        .get("https://api.github.com/repos/ggml-org/llama.cpp/releases/latest")
        .set("User-Agent", "LoomaDocs/1.0")
        .set("Accept", "application/vnd.github+json")
        .call()
        .map_err(|e| format!("No se pudo consultar motor llama.cpp en GitHub: {e}"))?
        .into_json()
        .map_err(|e| format!("Respuesta GitHub inválida: {e}"))?;

    let asset_url = release
        .get("assets")
        .and_then(|a| a.as_array())
        .and_then(|arr| {
            arr.iter().find_map(|item| {
                let name = item.get("name")?.as_str()?;
                let url = item.get("browser_download_url")?.as_str()?;
                if name.ends_with(".zip") && name.contains("win-cpu-x64") {
                    Some(url.to_string())
                } else {
                    None
                }
            })
        })
        .ok_or_else(|| "No se encontró el binario Windows CPU x64 de llama.cpp.".to_string())?;

    let zip_path = runtime_dir().join("llama-runtime.zip");
    download_file_with_progress(
        &asset_url,
        &zip_path,
        "engine",
        "Descargando motor IA local (llama.cpp)...",
        app,
        state,
    )?;

    emit_progress(
        app,
        state,
        Some(LocalAiProgress {
            stage: "engine".to_string(),
            label: "Extrayendo motor IA local...".to_string(),
            downloaded_bytes: 0,
            total_bytes: 0,
            percent: 100,
        }),
    );

    let zip_bytes = std::fs::read(&zip_path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(Cursor::new(zip_bytes))
        .map_err(|e| format!("Archivo ZIP del motor corrupto: {e}"))?;

    let rt_dir = runtime_dir();
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        let name = entry.name().map(|n| n.to_string()).unwrap_or_default();
        if entry.is_dir() {
            continue;
        }
        let file_name = Path::new(&name)
            .file_name()
            .and_then(|f| f.to_str())
            .unwrap_or("");
        if file_name == "llama-server.exe" || file_name.ends_with(".dll") {
            let out_path = rt_dir.join(file_name);
            let mut out = File::create(&out_path).map_err(|e| e.to_string())?;
            std::io::copy(&mut entry, &mut out).map_err(|e| e.to_string())?;
        }
    }
    let _ = std::fs::remove_file(&zip_path);

    if !exe.exists() {
        return Err("No se encontró llama-server.exe dentro del paquete descargado.".to_string());
    }
    Ok(exe)
}

fn build_status(state: &LocalAiState) -> LocalAiStatus {
    let ram_gb = detect_system_ram_gb();
    let cpu_cores = detect_cpu_cores();
    let safe_threads = (cpu_cores / 2).clamp(2, 6);
    let rec = recommend_model_for_ram(ram_gb).to_string();
    let engine_installed = server_exe_path().exists();

    let (running_model_id, progress) = if let Ok(mut g) = state.0.lock() {
        // Verificar si el proceso sigue vivo
        if let Some(ref mut ch) = g.child {
            if let Ok(Some(_)) = ch.try_wait() {
                g.child = None;
                g.running_model_id = None;
            }
        }
        (g.running_model_id.clone(), g.progress.clone())
    } else {
        (None, None)
    };

    let mdir = models_dir();
    let models = curated_models()
        .into_iter()
        .map(|(id, name, desc, size_mb, min_ram_gb, filename, url)| {
            let installed = mdir.join(filename).exists();
            let active = running_model_id.as_deref() == Some(id);
            LocalModelInfo {
                id: id.to_string(),
                name: name.to_string(),
                description: desc.to_string(),
                size_mb,
                min_ram_gb,
                filename: filename.to_string(),
                download_url: url.to_string(),
                installed,
                active,
                recommended: rec == id,
            }
        })
        .collect();

    LocalAiStatus {
        system_ram_gb: ram_gb,
        cpu_cores,
        safe_threads,
        recommended_model_id: rec,
        engine_installed,
        running_model_id,
        endpoint_url: format!("http://127.0.0.1:{}/v1", LOCAL_AI_PORT),
        progress,
        models,
    }
}

#[tauri::command]
pub fn local_ai_get_status(state: State<'_, LocalAiState>) -> LocalAiStatus {
    build_status(&state)
}

#[tauri::command]
pub fn local_ai_stop(state: State<'_, LocalAiState>) -> LocalAiStatus {
    if let Ok(mut g) = state.0.lock() {
        if let Some(ref mut ch) = g.child {
            let _ = ch.kill();
            let _ = ch.wait();
        }
        g.child = None;
        g.running_model_id = None;
        g.progress = None;
    }
    build_status(&state)
}

#[tauri::command]
pub fn local_ai_delete_model(
    model_id: String,
    state: State<'_, LocalAiState>,
) -> Result<LocalAiStatus, String> {
    if let Ok(mut g) = state.0.lock() {
        if g.running_model_id.as_deref() == Some(model_id.as_str()) {
            if let Some(ref mut ch) = g.child {
                let _ = ch.kill();
                let _ = ch.wait();
            }
            g.child = None;
            g.running_model_id = None;
        }
    }
    if let Some((_, _, _, _, _, filename, _)) =
        curated_models().into_iter().find(|m| m.0 == model_id)
    {
        let p = models_dir().join(filename);
        if p.exists() {
            std::fs::remove_file(&p).map_err(|e| format!("No se pudo eliminar modelo: {e}"))?;
        }
    }
    Ok(build_status(&state))
}

#[tauri::command]
pub async fn local_ai_install_and_start(
    model_id: String,
    app: AppHandle,
) -> Result<LocalAiStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<LocalAiState>();
        let model_meta = curated_models()
            .into_iter()
            .find(|m| m.0 == model_id)
            .ok_or_else(|| format!("Modelo local desconocido: {}", model_id))?;
        let (id, name, _desc, _size, _ram, filename, url) = model_meta;

        // 1. Instalar runtime llama.cpp si hace falta
        let exe_path = ensure_llama_server_installed(&app, &state)?;

        // 2. Descargar modelo .gguf si hace falta
        let model_path = models_dir().join(filename);
        if !model_path.exists() {
            download_file_with_progress(
                url,
                &model_path,
                "model",
                &format!("Descargando {}...", name),
                &app,
                &state,
            )?;
        }

        // 3. Detener instancia previa si existía
        if let Ok(mut g) = state.0.lock() {
            if let Some(ref mut ch) = g.child {
                let _ = ch.kill();
                let _ = ch.wait();
            }
            g.child = None;
            g.running_model_id = None;
        }

        emit_progress(
            &app,
            &state,
            Some(LocalAiProgress {
                stage: "starting".to_string(),
                label: format!("Iniciando {} en modo ligero (sin trabar el sistema)...", name),
                downloaded_bytes: 0,
                total_bytes: 0,
                percent: 100,
            }),
        );

        // 4. Lanzar llama-server con hilos seguros y prioridad baja (BELOW_NORMAL) en Windows
        let safe_threads = (detect_cpu_cores() / 2).clamp(2, 6);
        let mut cmd = Command::new(&exe_path);
        cmd.args([
            "-m",
            model_path.to_string_lossy().as_ref(),
            "--host",
            "127.0.0.1",
            "--port",
            &LOCAL_AI_PORT.to_string(),
            "-t",
            &safe_threads.to_string(),
            "-c",
            "4096",
            "--no-webui",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            // CREATE_NO_WINDOW (0x08000000) | BELOW_NORMAL_PRIORITY_CLASS (0x00004000)
            cmd.creation_flags(0x08000000 | 0x00004000);
        }

        let child = cmd
            .spawn()
            .map_err(|e| format!("No se pudo iniciar motor IA local: {e}"))?;

        if let Ok(mut g) = state.0.lock() {
            g.child = Some(child);
            g.running_model_id = Some(id.to_string());
        }

        // 5. Esperar a que /health responda 200 OK
        let health_url = format!("http://127.0.0.1:{}/health", LOCAL_AI_PORT);
        let health_agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_secs(2))
            .build();
        let deadline = Instant::now() + Duration::from_secs(30);
        let mut ready = false;
        while Instant::now() < deadline {
            if let Ok(resp) = health_agent.get(&health_url).call() {
                if resp.status() == 200 {
                    ready = true;
                    break;
                }
            }
            std::thread::sleep(Duration::from_millis(400));
        }

        emit_progress(&app, &state, None);

        if !ready {
            return Err("El motor IA local tardó demasiado en iniciar. Intenta con un modelo más ligero.".to_string());
        }

        // 6. Activar automáticamente el proveedor `looma-local` en ai_config.json
        let mut cfg = load_config_disk();
        cfg.active_provider_id = "looma-local".to_string();
        if let Some(p) = cfg.providers.iter_mut().find(|p| p.id == "looma-local") {
            p.enabled = true;
            p.model = id.to_string();
            p.base_url = format!("http://127.0.0.1:{}/v1", LOCAL_AI_PORT);
        }
        let _ = save_config_disk(&cfg);

        Ok(build_status(&state))
    })
    .await
    .map_err(|e| e.to_string())?
}
