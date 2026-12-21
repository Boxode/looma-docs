use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs::File;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::commands::local_models::{
    self, assess, parse_catalog, recommend, roles, sort_for_display, Catalog, Hardware,
};
use crate::commands::mcp::{build_http_agent, data_dir, load_config_disk, save_config_disk};

const LOCAL_AI_PORT: u16 = 11439;
// Looma One usa 11430-11436 (gateway) y 11440+ (su motor): Docs se queda con 11439 y, si está ocupado, con 11460+.
const FALLBACK_PORT_START: u16 = 11460;
const PORT_TRIES: u16 = 20;
const ENGINE_RELEASES_API: &str = "https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=30";
const ENGINE_DOWNLOAD_PREFIX: &str = "https://github.com/ggml-org/llama.cpp/releases/download/";
const MAX_ENGINE_ARCHIVE_BYTES: u64 = 250 * 1024 * 1024;
const MAX_ENGINE_ENTRY_BYTES: u64 = 400 * 1024 * 1024;
const GIB: f64 = 1024.0 * 1024.0 * 1024.0;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalModelInfo {
    pub id: String,
    pub name: String,
    pub description: String,
    pub tier: String,
    pub size_mb: u64,
    pub min_ram_gb: u64,
    pub params_b: f64,
    pub quality: u8,
    pub filename: String,
    pub download_url: String,
    pub installed: bool,
    /// Lo descargó Looma One y Docs lo usa desde la carpeta compartida de la suite.
    pub shared: bool,
    pub active: bool,
    pub recommended: bool,
    /// "smooth" | "good" | "tight" | "heavy"
    pub fit: String,
    /// "fast" | "normal" | "slow" | "veryslow"
    pub speed: String,
    pub needs_gb: f64,
    pub est_tokens_per_s: f64,
    pub low_ram_now: bool,
    pub disk_ok: bool,
    /// "" | "lighter" | "stronger"
    pub role: String,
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
    pub available_ram_gb: f64,
    pub free_disk_gb: Option<f64>,
    pub cpu_cores: usize,
    pub safe_threads: usize,
    pub os: String,
    pub recommended_model_id: String,
    pub engine_installed: bool,
    pub running_model_id: Option<String>,
    pub endpoint_url: String,
    pub progress: Option<LocalAiProgress>,
    pub models: Vec<LocalModelInfo>,
    /// "embedded" (integrado) | "online" (actualizado desde internet)
    pub catalog_source: String,
    pub catalog_version: u32,
    pub catalog_updated: String,
    /// Looma One está abierto y comparte su IA local con Docs.
    pub looma_one_available: bool,
}

struct LocalAiInner {
    child: Option<Child>,
    running_model_id: Option<String>,
    progress: Option<LocalAiProgress>,
    port: u16,
    busy: bool,
}

pub struct LocalAiState(Mutex<LocalAiInner>);

impl Default for LocalAiState {
    fn default() -> Self {
        Self(Mutex::new(LocalAiInner {
            child: None,
            running_model_id: None,
            progress: None,
            port: LOCAL_AI_PORT,
            busy: false,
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

/// ¿El archivo existe y pesa casi lo que dice el catálogo (no es una descarga a medias)?
fn model_file_ok(path: &Path, size_mb: u64) -> bool {
    std::fs::metadata(path).map(|md| md.is_file() && md.len() >= size_mb * 1_000_000 / 10 * 9).unwrap_or(false)
}

/// Dónde está el modelo: en la carpeta de Docs o, si Looma One ya lo descargó, en la carpeta compartida de la suite
/// (se usa tal cual, sin copiarlo: no ocupa disco dos veces). Devuelve la ruta y si es la compartida.
fn locate_model(filename: &str, size_mb: u64) -> Option<(PathBuf, bool)> {
    let own = models_dir().join(filename);
    if model_file_ok(&own, size_mb) {
        return Some((own, false));
    }
    let shared = crate::commands::looma_gateway::suite_models_dir()?.join(filename);
    model_file_ok(&shared, size_mb).then_some((shared, true))
}

fn catalog_cache_path() -> PathBuf {
    data_dir().join("local-models-catalog.json")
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

// ───────────────────────── Hardware ─────────────────────────

struct HwSnapshot {
    total_gb: f64,
    available_gb: f64,
    cores: usize,
    safe_threads: usize,
    free_disk_gb: Option<f64>,
}

fn detect_cpu_cores() -> usize {
    std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4)
}

fn safe_threads_for(cores: usize) -> usize {
    (cores / 2).clamp(2, 6)
}

/// Espacio libre (en bytes) del disco donde vive `path`.
fn free_space_bytes(path: &Path) -> Option<u64> {
    let disks = sysinfo::Disks::new_with_refreshed_list().ok()?;
    let target = path.to_string_lossy().to_lowercase().replace('/', "\\");
    let norm = |p: &Path| p.to_string_lossy().to_lowercase().replace('/', "\\");
    disks
        .iter()
        .filter(|d| target.starts_with(&norm(d.mount_point())))
        .max_by_key(|d| d.mount_point().as_os_str().len())
        .map(|d| d.available_space())
}

fn detect_hardware() -> HwSnapshot {
    let (total, avail) = match sysinfo::System::new() {
        Ok(mut sys) => {
            let _ = sys.refresh_memory();
            (sys.total_memory() as f64 / GIB, sys.available_memory() as f64 / GIB)
        }
        Err(_) => (0.0, 0.0),
    };
    let cores = detect_cpu_cores();
    HwSnapshot {
        // Si el sistema no informa la memoria, se asume un equipo modesto de 8 GB.
        total_gb: if total >= 0.5 { total } else { 8.0 },
        available_gb: if total >= 0.5 { avail } else { 4.0 },
        cores,
        safe_threads: safe_threads_for(cores),
        free_disk_gb: free_space_bytes(&models_dir()).map(|b| b as f64 / GIB),
    }
}

// ───────────────────────── Catálogo ─────────────────────────

/// Catálogo vigente: el actualizado en línea (si existe y es válido) o el integrado.
fn load_catalog() -> (Catalog, &'static str) {
    let embedded = local_models::embedded_catalog();
    if let Ok(raw) = std::fs::read_to_string(catalog_cache_path()) {
        if let Ok(cached) = parse_catalog(&raw) {
            if cached.version >= embedded.version {
                return (cached, "online");
            }
        }
    }
    (embedded, "embedded")
}

fn fetch_remote_catalog() -> Result<Catalog, String> {
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(6))
        .timeout(Duration::from_secs(10))
        .build();
    let resp = agent
        .get(local_models::REMOTE_CATALOG_URL)
        .set("User-Agent", "LoomaDocs")
        .call()
        .map_err(|e| format!("No se pudo consultar el catálogo de modelos: {e}"))?;
    let mut raw = String::new();
    resp.into_reader()
        .take(300 * 1024)
        .read_to_string(&mut raw)
        .map_err(|e| format!("Catálogo ilegible: {e}"))?;
    let cat = parse_catalog(&raw)?;
    if cat.version < local_models::embedded_catalog().version {
        return Err("El catálogo en línea es más antiguo que el integrado.".to_string());
    }
    // Se guarda lo ya validado (no el texto recibido) y de forma atómica.
    let json = serde_json::to_string_pretty(&cat).map_err(|e| e.to_string())?;
    let tmp = catalog_cache_path().with_extension("tmp");
    std::fs::write(&tmp, json).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, catalog_cache_path()).map_err(|e| e.to_string())?;
    Ok(cat)
}

// ───────────────────────── Descargas ─────────────────────────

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
        .set("User-Agent", "LoomaDocs")
        .call()
        .map_err(|e| format!("Error descargando {}: {}", label, e))?;

    let total_bytes: u64 = resp
        .header("Content-Length")
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(0);

    if let Some(free) = free_space_bytes(dest.parent().unwrap_or(Path::new("."))) {
        let needed = total_bytes + 512 * 1024 * 1024;
        if total_bytes > 0 && free < needed {
            return Err(format!(
                "No hay espacio suficiente en el disco para {}: necesitas {:.1} GB libres y hay {:.1} GB.",
                label,
                needed as f64 / GIB,
                free as f64 / GIB
            ));
        }
    }

    let part_path = dest.with_extension("part");
    let result = (|| -> Result<(), String> {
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
                .map_err(|e| format!("Se interrumpió la descarga de {}: {e}", label))?;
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
        if total_bytes > 0 && downloaded != total_bytes {
            return Err(format!(
                "La descarga de {} quedó incompleta ({} de {} MB). Revisa tu conexión e inténtalo de nuevo.",
                label,
                downloaded / 1_000_000,
                total_bytes / 1_000_000
            ));
        }
        Ok(())
    })();

    if let Err(e) = result {
        let _ = std::fs::remove_file(&part_path);
        return Err(e);
    }
    if dest.exists() {
        let _ = std::fs::remove_file(dest);
    }
    std::fs::rename(&part_path, dest)
        .map_err(|e| format!("No se pudo finalizar archivo {}: {e}", label))?;
    Ok(())
}

/// Un modelo válido empieza con «GGUF» y pesa casi lo que dice el catálogo.
fn verify_gguf(path: &Path, expected_mb: u64) -> Result<(), String> {
    let mut f = File::open(path).map_err(|e| e.to_string())?;
    let mut magic = [0u8; 4];
    f.read_exact(&mut magic).map_err(|e| e.to_string())?;
    let len = f.metadata().map_err(|e| e.to_string())?.len();
    if &magic != b"GGUF" || len < expected_mb * 1_000_000 / 10 * 9 {
        return Err("El archivo descargado está dañado o incompleto.".to_string());
    }
    Ok(())
}

// ───────────────────────── Motor llama.cpp ─────────────────────────

/// Sufijo del paquete CPU de llama.cpp para este sistema.
fn engine_asset_suffix() -> Option<&'static str> {
    match (std::env::consts::OS, std::env::consts::ARCH) {
        ("windows", "x86_64") => Some("bin-win-cpu-x64.zip"),
        ("windows", "aarch64") => Some("bin-win-cpu-arm64.zip"),
        ("macos", "aarch64") => Some("bin-macos-arm64.tar.gz"),
        ("macos", "x86_64") => Some("bin-macos-x64.tar.gz"),
        ("linux", "x86_64") => Some("bin-ubuntu-x64.tar.gz"),
        ("linux", "aarch64") => Some("bin-ubuntu-arm64.tar.gz"),
        _ => None,
    }
}

/// Busca, de la más nueva a la más antigua, la primera release que traiga el paquete.
/// (La última release «estable» de llama.cpp puede no traer binarios: las compilaciones
/// van marcadas como pre-lanzamiento, así que hay que mirar la lista completa.)
fn find_engine_asset(releases: &Value, suffix: &str) -> Option<(String, String)> {
    let needle = format!("-{suffix}");
    releases.as_array()?.iter().find_map(|rel| {
        if rel.get("draft").and_then(|d| d.as_bool()).unwrap_or(false) {
            return None;
        }
        let tag = rel.get("tag_name")?.as_str()?.to_string();
        rel.get("assets")?.as_array()?.iter().find_map(|a| {
            let name = a.get("name")?.as_str()?;
            let url = a.get("browser_download_url")?.as_str()?;
            let size = a.get("size").and_then(|s| s.as_u64()).unwrap_or(0);
            if name.starts_with("llama-")
                && name.ends_with(&needle)
                && url.starts_with(ENGINE_DOWNLOAD_PREFIX)
                && size > 0
                && size <= MAX_ENGINE_ARCHIVE_BYTES
            {
                Some((tag.clone(), url.to_string()))
            } else {
                None
            }
        })
    })
}

#[cfg(windows)]
fn extract_engine(archive_path: &Path, rt_dir: &Path) -> Result<(), String> {
    let zip_bytes = std::fs::read(archive_path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(zip_bytes))
        .map_err(|e| format!("Archivo ZIP del motor corrupto: {e}"))?;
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
            let mut out = File::create(rt_dir.join(file_name)).map_err(|e| e.to_string())?;
            std::io::copy(&mut (&mut entry).take(MAX_ENGINE_ENTRY_BYTES), &mut out)
                .map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[cfg(not(windows))]
fn find_file(dir: &Path, name: &str, depth: u8) -> Option<PathBuf> {
    if depth > 4 {
        return None;
    }
    for entry in std::fs::read_dir(dir).ok()?.flatten() {
        let p = entry.path();
        let meta = std::fs::symlink_metadata(&p).ok()?;
        if meta.is_dir() {
            if let Some(found) = find_file(&p, name, depth + 1) {
                return Some(found);
            }
        } else if p.file_name().and_then(|f| f.to_str()) == Some(name) {
            return Some(p);
        }
    }
    None
}

#[cfg(not(windows))]
fn extract_engine(archive_path: &Path, rt_dir: &Path) -> Result<(), String> {
    let tmp = rt_dir.join("engine_tmp");
    let _ = std::fs::remove_dir_all(&tmp);
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let result = (|| -> Result<(), String> {
        let f = File::open(archive_path).map_err(|e| e.to_string())?;
        let mut ar = tar::Archive::new(flate2::read::GzDecoder::new(f));
        ar.set_preserve_permissions(true);
        ar.unpack(&tmp).map_err(|e| format!("Paquete del motor corrupto: {e}"))?;
        let server = find_file(&tmp, "llama-server", 0)
            .ok_or_else(|| "No se encontró llama-server dentro del paquete descargado.".to_string())?;
        let dir = server.parent().ok_or("ruta inválida")?.to_path_buf();
        for entry in std::fs::read_dir(&dir).map_err(|e| e.to_string())?.flatten() {
            let dest = rt_dir.join(entry.file_name());
            let _ = std::fs::remove_file(&dest);
            std::fs::rename(entry.path(), &dest).map_err(|e| e.to_string())?;
        }
        use std::os::unix::fs::PermissionsExt;
        let exe = rt_dir.join("llama-server");
        std::fs::set_permissions(&exe, std::fs::Permissions::from_mode(0o755)).map_err(|e| e.to_string())?;
        Ok(())
    })();
    let _ = std::fs::remove_dir_all(&tmp);
    result
}

fn ensure_llama_server_installed(app: &AppHandle, state: &LocalAiState) -> Result<PathBuf, String> {
    let exe = server_exe_path();
    if exe.exists() {
        return Ok(exe);
    }
    let suffix = engine_asset_suffix().ok_or_else(|| {
        format!(
            "La IA local aún no está disponible para {} ({}).",
            std::env::consts::OS,
            std::env::consts::ARCH
        )
    })?;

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

    let releases: Value = build_http_agent()
        .get(ENGINE_RELEASES_API)
        .set("User-Agent", "LoomaDocs")
        .set("Accept", "application/vnd.github+json")
        .call()
        .map_err(|e| format!("No se pudo consultar el motor llama.cpp en GitHub: {e}"))?
        .into_json()
        .map_err(|e| format!("Respuesta de GitHub inválida: {e}"))?;

    let (_tag, asset_url) = find_engine_asset(&releases, suffix)
        .ok_or_else(|| format!("No se encontró el paquete de llama.cpp para este sistema ({suffix})."))?;

    let archive_path = runtime_dir().join(if suffix.ends_with(".zip") {
        "llama-runtime.zip"
    } else {
        "llama-runtime.tar.gz"
    });
    download_file_with_progress(
        &asset_url,
        &archive_path,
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

    let extracted = extract_engine(&archive_path, &runtime_dir());
    let _ = std::fs::remove_file(&archive_path);
    extracted?;

    if !exe.exists() {
        return Err("No se encontró el motor dentro del paquete descargado.".to_string());
    }
    Ok(exe)
}

// ───────────────────────── Estado ─────────────────────────

fn pick_port() -> Option<u16> {
    std::iter::once(LOCAL_AI_PORT)
        .chain(FALLBACK_PORT_START..FALLBACK_PORT_START + PORT_TRIES)
        .find(|p| std::net::TcpListener::bind(("127.0.0.1", *p)).is_ok())
}

fn build_status(state: &LocalAiState) -> LocalAiStatus {
    let hw = detect_hardware();
    let (catalog, source) = load_catalog();
    let engine_installed = server_exe_path().exists();

    let (running_model_id, progress, port) = if let Ok(mut g) = state.0.lock() {
        if let Some(ref mut ch) = g.child {
            if let Ok(Some(_)) = ch.try_wait() {
                g.child = None;
                g.running_model_id = None;
            }
        }
        (g.running_model_id.clone(), g.progress.clone(), g.port)
    } else {
        (None, None, LOCAL_AI_PORT)
    };

    let profile = Hardware {
        total_ram_gb: hw.total_gb,
        available_ram_gb: hw.available_gb,
        safe_threads: hw.safe_threads,
        free_disk_gb: hw.free_disk_gb,
    };
    let rec = recommend(&catalog.models, &profile).unwrap_or_default();
    let (lighter, stronger) = roles(&catalog.models, &profile, &rec);

    let mut rows: Vec<_> = catalog
        .models
        .iter()
        .cloned()
        .map(|m| {
            let a = assess(&m, &profile);
            (m, a)
        })
        .collect();
    sort_for_display(&mut rows, &rec);

    let models = rows
        .into_iter()
        .map(|(m, a)| {
            let located = locate_model(&m.filename, m.size_mb);
            let installed = located.is_some();
            let shared = located.map(|(_, s)| s).unwrap_or(false);
            let role = if lighter.as_deref() == Some(m.id.as_str()) {
                "lighter"
            } else if stronger.as_deref() == Some(m.id.as_str()) {
                "stronger"
            } else {
                ""
            };
            LocalModelInfo {
                active: running_model_id.as_deref() == Some(m.id.as_str()),
                recommended: rec == m.id,
                fit: serde_json::to_value(a.fit).ok().and_then(|v| v.as_str().map(String::from)).unwrap_or_default(),
                speed: serde_json::to_value(a.speed).ok().and_then(|v| v.as_str().map(String::from)).unwrap_or_default(),
                needs_gb: (a.needs_gb * 10.0).round() / 10.0,
                est_tokens_per_s: a.est_tokens_per_s,
                low_ram_now: a.low_ram_now,
                disk_ok: a.disk_ok || installed,
                role: role.to_string(),
                installed,
                shared,
                id: m.id,
                name: m.name,
                description: m.description,
                tier: m.tier,
                size_mb: m.size_mb,
                min_ram_gb: m.min_ram_gb,
                params_b: m.params_b,
                quality: m.quality,
                filename: m.filename,
                download_url: m.url,
            }
        })
        .collect();

    LocalAiStatus {
        system_ram_gb: hw.total_gb.round() as u64,
        available_ram_gb: (hw.available_gb * 10.0).round() / 10.0,
        free_disk_gb: hw.free_disk_gb.map(|g| (g * 10.0).round() / 10.0),
        cpu_cores: hw.cores,
        safe_threads: hw.safe_threads,
        os: std::env::consts::OS.to_string(),
        recommended_model_id: rec,
        engine_installed,
        running_model_id,
        endpoint_url: format!("http://127.0.0.1:{}/v1", port),
        progress,
        models,
        catalog_source: source.to_string(),
        catalog_version: catalog.version,
        catalog_updated: catalog.updated,
        looma_one_available: crate::commands::looma_gateway::available(),
    }
}

#[tauri::command]
pub fn local_ai_get_status(state: State<'_, LocalAiState>) -> LocalAiStatus {
    build_status(&state)
}

/// Consulta en internet si hay modelos nuevos en el catálogo (no falla si no hay conexión).
#[tauri::command]
pub async fn local_ai_refresh_catalog(app: AppHandle) -> Result<LocalAiStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<LocalAiState>();
        fetch_remote_catalog()?;
        Ok(build_status(&state))
    })
    .await
    .map_err(|e| e.to_string())?
}

fn stop_child(g: &mut LocalAiInner) {
    if let Some(ref mut ch) = g.child {
        let _ = ch.kill();
        let _ = ch.wait();
    }
    g.child = None;
    g.running_model_id = None;
}

#[tauri::command]
pub fn local_ai_stop(state: State<'_, LocalAiState>) -> LocalAiStatus {
    if let Ok(mut g) = state.0.lock() {
        stop_child(&mut g);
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
            stop_child(&mut g);
        }
    }
    let (catalog, _) = load_catalog();
    if let Some(m) = catalog.models.iter().find(|m| m.id == model_id) {
        let p = models_dir().join(&m.filename);
        if p.exists() {
            std::fs::remove_file(&p).map_err(|e| format!("No se pudo eliminar modelo: {e}"))?;
        } else if locate_model(&m.filename, m.size_mb).is_some_and(|(_, shared)| shared) {
            return Err("Este modelo lo administra Looma One (carpeta compartida de la suite). Quítalo desde Looma One → IA y MCP.".to_string());
        }
    }
    Ok(build_status(&state))
}

fn log_tail(path: &Path) -> String {
    let text = std::fs::read_to_string(path).unwrap_or_default();
    let lines: Vec<&str> = text.lines().filter(|l| !l.trim().is_empty()).collect();
    let start = lines.len().saturating_sub(6);
    lines[start..].join(" | ")
}

fn install_and_start(app: &AppHandle, model_id: &str) -> Result<LocalAiStatus, String> {
    let state = app.state::<LocalAiState>();
    let (catalog, _) = load_catalog();
    let model = catalog
        .models
        .iter()
        .find(|m| m.id == model_id)
        .cloned()
        .ok_or_else(|| format!("Modelo local desconocido: {}", model_id))?;

    // 1. Instalar runtime llama.cpp si hace falta
    let exe_path = ensure_llama_server_installed(app, &state)?;

    // 2. Descargar modelo .gguf si hace falta (y comprobar que no esté dañado)
    let (model_path, shared) = match locate_model(&model.filename, model.size_mb) {
        Some(found) => found,
        None => (models_dir().join(&model.filename), false),
    };
    let already = shared || model_file_ok(&model_path, model.size_mb);
    if !already {
        download_file_with_progress(
            &model.url,
            &model_path,
            "model",
            &format!("Descargando {}...", model.name),
            app,
            &state,
        )?;
    }
    if let Err(e) = verify_gguf(&model_path, model.size_mb) {
        // Un archivo dañado de Docs se descarta; uno de la carpeta compartida es de Looma One y no se toca.
        if !shared {
            let _ = std::fs::remove_file(&model_path);
        }
        return Err(e);
    }

    // 3. Detener instancia previa si existía y elegir un puerto libre
    let port = {
        let mut g = state.0.lock().map_err(|_| "estado bloqueado".to_string())?;
        stop_child(&mut g);
        // Pequeña espera para que el sistema libere el puerto del proceso anterior.
        drop(g);
        std::thread::sleep(Duration::from_millis(300));
        pick_port().ok_or_else(|| {
            "No hay un puerto local libre para iniciar la IA. Cierra otros programas de IA local e inténtalo de nuevo.".to_string()
        })?
    };

    emit_progress(
        app,
        &state,
        Some(LocalAiProgress {
            stage: "starting".to_string(),
            label: format!("Cargando {} en memoria (puede tardar un poco)...", model.name),
            downloaded_bytes: 0,
            total_bytes: 0,
            percent: 100,
        }),
    );

    // 4. Lanzar llama-server con hilos seguros y prioridad baja (BELOW_NORMAL) en Windows
    let safe_threads = safe_threads_for(detect_cpu_cores());
    let log_path = runtime_dir().join("llama-server.log");
    let log = File::create(&log_path).map_err(|e| e.to_string())?;
    let log_err = log.try_clone().map_err(|e| e.to_string())?;
    let mut cmd = Command::new(&exe_path);
    cmd.current_dir(runtime_dir())
        .args([
            "-m",
            model_path.to_string_lossy().as_ref(),
            "--host",
            "127.0.0.1",
            "--port",
            &port.to_string(),
            "-t",
            &safe_threads.to_string(),
            "-c",
            "4096",
            "--no-webui",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::from(log))
        .stderr(Stdio::from(log_err));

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
        g.running_model_id = Some(model.id.clone());
        g.port = port;
    }

    // 5. Esperar a que /health responda 200 OK (los modelos grandes tardan en cargarse).
    let health_url = format!("http://127.0.0.1:{}/health", port);
    let health_agent = ureq::AgentBuilder::new().timeout(Duration::from_secs(2)).build();
    let load_budget = Duration::from_secs(60 + model.size_mb / 40);
    let deadline = Instant::now() + load_budget;
    let mut failure: Option<String> = None;
    let mut ready = false;
    while Instant::now() < deadline {
        if let Ok(mut g) = state.0.lock() {
            if let Some(ref mut ch) = g.child {
                if let Ok(Some(status)) = ch.try_wait() {
                    failure = Some(format!(
                        "El motor IA local se cerró al iniciar ({}). {}",
                        status,
                        log_tail(&log_path)
                    ));
                    g.child = None;
                    g.running_model_id = None;
                    break;
                }
            }
        }
        if let Ok(resp) = health_agent.get(&health_url).call() {
            if resp.status() == 200 {
                ready = true;
                break;
            }
        }
        std::thread::sleep(Duration::from_millis(400));
    }

    emit_progress(app, &state, None);

    if !ready {
        if let Ok(mut g) = state.0.lock() {
            stop_child(&mut g);
        }
        return Err(failure.unwrap_or_else(|| {
            "El motor IA local tardó demasiado en iniciar. Prueba con un modelo más ligero.".to_string()
        }));
    }

    // 6. Activar automáticamente el proveedor `looma-local` en ai_config.json
    let mut cfg = load_config_disk();
    cfg.active_provider_id = "looma-local".to_string();
    if let Some(p) = cfg.providers.iter_mut().find(|p| p.id == "looma-local") {
        p.enabled = true;
        p.model = model.id.clone();
        p.base_url = format!("http://127.0.0.1:{}/v1", port);
    }
    let _ = save_config_disk(&cfg);

    Ok(build_status(&state))
}

#[tauri::command]
pub async fn local_ai_install_and_start(
    model_id: String,
    app: AppHandle,
) -> Result<LocalAiStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<LocalAiState>();
        {
            let mut g = state.0.lock().map_err(|_| "estado bloqueado".to_string())?;
            if g.busy {
                return Err("Ya hay una instalación de IA local en curso. Espera a que termine.".to_string());
            }
            g.busy = true;
        }
        let result = install_and_start(&app, &model_id);
        if let Ok(mut g) = state.0.lock() {
            g.busy = false;
            if result.is_err() {
                g.progress = None;
            }
        }
        if result.is_err() {
            let _ = app.emit("local-ai-progress", Option::<LocalAiProgress>::None);
        }
        result
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn release(tag: &str, draft: bool, names: &[&str]) -> Value {
        json!({
            "tag_name": tag,
            "draft": draft,
            "assets": names.iter().map(|n| json!({
                "name": n,
                "size": 28_000_000u64,
                "browser_download_url": format!("{ENGINE_DOWNLOAD_PREFIX}{tag}/{n}")
            })).collect::<Vec<_>>()
        })
    }

    #[test]
    fn busca_el_motor_en_releases_aunque_la_ultima_no_traiga_binarios() {
        // Caso real: la release «latest» solo trae un archivo de texto; las compilaciones
        // van como pre-lanzamientos más abajo en la lista.
        let releases = json!([
            release("v1.2.0", false, &["nightly-tag.txt"]),
            release("b13525", false, &[
                "cudart-llama-b13525-bin-win-cuda-12.4-x64.zip",
                "llama-b13525-bin-win-cuda-12.4-x64.zip",
                "llama-b13525-bin-win-cpu-x64.zip",
                "llama-b13525-bin-ubuntu-cuda-12.8-x64.tar.gz",
                "llama-b13525-bin-ubuntu-x64.tar.gz",
                "llama-b13525-bin-macos-arm64.tar.gz",
            ]),
            release("b13524", false, &["llama-b13524-bin-win-cpu-x64.zip"]),
        ]);
        let (tag, url) = find_engine_asset(&releases, "bin-win-cpu-x64.zip").unwrap();
        assert_eq!(tag, "b13525");
        assert!(url.ends_with("/llama-b13525-bin-win-cpu-x64.zip"));
        // No confunde el paquete CPU de Linux con el de CUDA.
        let (_, url) = find_engine_asset(&releases, "bin-ubuntu-x64.tar.gz").unwrap();
        assert!(url.ends_with("llama-b13525-bin-ubuntu-x64.tar.gz"));
        assert!(find_engine_asset(&releases, "bin-macos-arm64.tar.gz").is_some());
        assert!(find_engine_asset(&releases, "bin-macos-x64.tar.gz").is_none());
    }

    #[test]
    fn ignora_borradores_y_origenes_ajenos() {
        let mut evil = release("b1", false, &["llama-b1-bin-win-cpu-x64.zip"]);
        evil["assets"][0]["browser_download_url"] = json!("https://evil.example/llama-b1-bin-win-cpu-x64.zip");
        let releases = json!([
            release("b3", true, &["llama-b3-bin-win-cpu-x64.zip"]),
            evil,
            release("b0", false, &["llama-b0-bin-win-cpu-x64.zip"]),
        ]);
        let (tag, _) = find_engine_asset(&releases, "bin-win-cpu-x64.zip").unwrap();
        assert_eq!(tag, "b0");
        assert!(find_engine_asset(&json!({}), "bin-win-cpu-x64.zip").is_none());
        assert!(find_engine_asset(&json!([]), "bin-win-cpu-x64.zip").is_none());
        // Paquetes de tamaño absurdo se descartan.
        let mut huge = release("b9", false, &["llama-b9-bin-win-cpu-x64.zip"]);
        huge["assets"][0]["size"] = json!(MAX_ENGINE_ARCHIVE_BYTES + 1);
        assert!(find_engine_asset(&json!([huge]), "bin-win-cpu-x64.zip").is_none());
    }

    #[test]
    fn el_sistema_actual_tiene_motor_soportado() {
        assert!(engine_asset_suffix().is_some());
    }

    #[test]
    fn verifica_archivos_gguf() {
        let dir = std::env::temp_dir().join(format!("looma-gguf-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let ok = dir.join("ok.gguf");
        let mut data = b"GGUF".to_vec();
        data.resize(2_000_000, 0);
        std::fs::write(&ok, &data).unwrap();
        assert!(verify_gguf(&ok, 2).is_ok());
        assert!(verify_gguf(&ok, 100).is_err(), "incompleto");
        let html = dir.join("html.gguf");
        std::fs::write(&html, b"<html>error</html>".repeat(200_000)).unwrap();
        assert!(verify_gguf(&html, 3).is_err(), "no es GGUF");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn detecta_el_hardware_real() {
        let hw = detect_hardware();
        assert!(hw.total_gb >= 1.0 && hw.total_gb < 8192.0);
        assert!(hw.available_gb <= hw.total_gb + 0.5);
        assert!(hw.cores >= 1 && (2..=6).contains(&hw.safe_threads));
    }

    #[test]
    fn el_estado_trae_catalogo_ordenado_con_un_recomendado() {
        let st = build_status(&LocalAiState::default());
        assert!(st.models.len() >= 12);
        assert_eq!(st.models.iter().filter(|m| m.recommended).count(), 1);
        assert!(st.models[0].recommended);
        assert!(st.models.iter().all(|m| ["smooth", "good", "tight", "heavy"].contains(&m.fit.as_str())));
        assert!(st.models.iter().all(|m| ["fast", "normal", "slow", "veryslow"].contains(&m.speed.as_str())));
    }

    #[test]
    fn docs_no_usa_los_puertos_de_looma_one() {
        // Looma One: gateway 11430-11436 y motor desde 11440.
        assert_eq!(LOCAL_AI_PORT, 11439);
        assert!(FALLBACK_PORT_START > 11449);
        let p = pick_port().unwrap();
        assert!(p == LOCAL_AI_PORT || p >= FALLBACK_PORT_START);
    }

    #[test]
    fn un_modelo_a_medias_no_cuenta_como_instalado() {
        let dir = std::env::temp_dir().join(format!("looma-model-ok-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let f = dir.join("m.gguf");
        std::fs::write(&f, vec![0u8; 1_000_000]).unwrap();
        assert!(model_file_ok(&f, 1));
        assert!(!model_file_ok(&f, 2), "pesa menos del 90% de lo esperado");
        assert!(!model_file_ok(&dir.join("no-existe.gguf"), 1));
        assert!(!model_file_ok(&dir, 1), "una carpeta no es un modelo");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn un_puerto_ocupado_se_salta() {
        let l = std::net::TcpListener::bind(("127.0.0.1", LOCAL_AI_PORT));
        if let Ok(_guard) = l {
            let p = pick_port().unwrap();
            assert_ne!(p, LOCAL_AI_PORT);
        }
    }
}
