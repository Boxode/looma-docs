pub mod metrics;

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock};
use ttf_parser::{fonts_in_collection, name_id, Face};

use metrics::{fallback_char_width_px, LoadedFontMetrics};

#[derive(Debug, Clone)]
struct FontEntry {
    display_name: String,
    path: PathBuf,
    face_index: u32,
    bold: bool,
    italic: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
struct FontCacheKey {
    family: String,
    bold: bool,
    italic: bool,
}

/// Catálogo global de fuentes del sistema (escaneado una sola vez) con carga perezosa
/// de métricas reales vía `ttf-parser` y tabla de fuentes gemelas (estilo WordCraft).
pub struct FontMetricsEngine {
    /// Mapa: nombre de familia normalizado en minúsculas -> variantes en disco.
    catalog: HashMap<String, Vec<FontEntry>>,
    /// Caché de métricas ya parseadas por `(familia, bold, italic)`.
    cache: Mutex<HashMap<FontCacheKey, Option<Arc<LoadedFontMetrics>>>>,
}

static GLOBAL_FONT_ENGINE: OnceLock<FontMetricsEngine> = OnceLock::new();

impl FontMetricsEngine {
    pub fn global() -> &'static FontMetricsEngine {
        GLOBAL_FONT_ENGINE.get_or_init(FontMetricsEngine::scan_system_fonts)
    }

    fn scan_system_fonts() -> Self {
        let mut catalog: HashMap<String, Vec<FontEntry>> = HashMap::new();
        let mut dirs: Vec<PathBuf> = Vec::new();

        #[cfg(target_os = "windows")]
        {
            if let Ok(windir) = std::env::var("WINDIR") {
                dirs.push(PathBuf::from(windir).join("Fonts"));
            } else {
                dirs.push(PathBuf::from(r"C:\Windows\Fonts"));
            }
            if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
                dirs.push(PathBuf::from(local_app).join("Microsoft").join("Windows").join("Fonts"));
            }
        }
        #[cfg(target_os = "macos")]
        {
            dirs.push(PathBuf::from("/System/Library/Fonts"));
            dirs.push(PathBuf::from("/Library/Fonts"));
        }
        #[cfg(all(unix, not(target_os = "macos")))]
        {
            dirs.push(PathBuf::from("/usr/share/fonts"));
            dirs.push(PathBuf::from("/usr/local/share/fonts"));
        }

        for dir in dirs {
            let Ok(entries) = std::fs::read_dir(&dir) else {
                continue;
            };
            for entry in entries.flatten() {
                let path = entry.path();
                let ext = path
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|s| s.to_ascii_lowercase())
                    .unwrap_or_default();
                if !matches!(ext.as_str(), "ttf" | "otf" | "ttc") {
                    continue;
                }
                let Ok(bytes) = std::fs::read(&path) else {
                    continue;
                };
                let count = if ext == "ttc" {
                    fonts_in_collection(&bytes).unwrap_or(1).min(16)
                } else {
                    1
                };
                for idx in 0..count {
                    let Ok(face) = Face::parse(&bytes, idx) else {
                        continue;
                    };
                    let family = extract_family_name(&face);
                    if family.is_empty() {
                        continue;
                    }
                    let bold = face.is_bold() || face.weight().to_number() >= 600;
                    let italic = face.is_italic() || face.is_oblique();
                    let key = normalize_family(&family);
                    catalog.entry(key).or_default().push(FontEntry {
                        display_name: family,
                        path: path.clone(),
                        face_index: idx,
                        bold,
                        italic,
                    });
                }
            }
        }

        Self {
            catalog,
            cache: Mutex::new(HashMap::new()),
        }
    }

    fn resolve_entry(&self, family: &str, bold: bool, italic: bool) -> Option<FontEntry> {
        let norm = normalize_family(family);
        if let Some(entries) = self.catalog.get(&norm) {
            return pick_best_variant(entries, bold, italic);
        }
        // Tabla de fuentes gemelas (métricas equivalentes a Word / WordCraft)
        for twin in metric_twins(&norm) {
            if let Some(entries) = self.catalog.get(*twin) {
                return pick_best_variant(entries, bold, italic);
            }
        }
        // Fallback universal: Arial (sans) o Times New Roman (serif) o Consolas (mono)
        let fallback = if is_mono_name(&norm) {
            "consolas"
        } else if is_serif_name(&norm) {
            "times new roman"
        } else {
            "arial"
        };
        self.catalog
            .get(fallback)
            .and_then(|e| pick_best_variant(e, bold, italic))
    }

    /// Devuelve el nombre exacto de la fuente instalada en el sistema que se usó para medir,
    /// garantizando correspondencia 1:1 entre el ancho calculado en Rust y el renderizado SVG.
    pub fn resolved_family(&self, family: &str, bold: bool, italic: bool) -> String {
        self.resolve_entry(family, bold, italic)
            .map(|e| e.display_name)
            .unwrap_or_else(|| "Arial".to_string())
    }

    pub fn metrics_for(&self, family: &str, bold: bool, italic: bool) -> Option<Arc<LoadedFontMetrics>> {
        let key = FontCacheKey {
            family: normalize_family(family),
            bold,
            italic,
        };
        if let Ok(guard) = self.cache.lock() {
            if let Some(cached) = guard.get(&key) {
                return cached.clone();
            }
        }
        let loaded = self
            .resolve_entry(family, bold, italic)
            .and_then(|e| LoadedFontMetrics::from_file(&e.path, e.face_index))
            .map(Arc::new);
        if let Ok(mut guard) = self.cache.lock() {
            guard.insert(key, loaded.clone());
        }
        loaded
    }

    pub fn measure_text(&self, family: &str, bold: bool, italic: bool, font_size_px: f32, text: &str) -> f32 {
        if let Some(m) = self.metrics_for(family, bold, italic) {
            m.measure_text_px(text, font_size_px)
        } else {
            let mono = is_mono_name(&normalize_family(family));
            text.chars()
                .map(|ch| fallback_char_width_px(ch, font_size_px, bold, mono))
                .sum()
        }
    }

    pub fn measure_char(&self, family: &str, bold: bool, italic: bool, font_size_px: f32, ch: char) -> f32 {
        if let Some(m) = self.metrics_for(family, bold, italic) {
            m.char_advance_em(ch) * font_size_px
        } else {
            let mono = is_mono_name(&normalize_family(family));
            fallback_char_width_px(ch, font_size_px, bold, mono)
        }
    }

    pub fn ascent_ratio(&self, family: &str, bold: bool, italic: bool) -> f32 {
        self.metrics_for(family, bold, italic)
            .map(|m| m.ascent_ratio)
            .unwrap_or(0.82)
    }

    pub fn natural_line_ratio(&self, family: &str, bold: bool, italic: bool) -> f32 {
        self.metrics_for(family, bold, italic)
            .map(|m| m.natural_line_height_ratio())
            .unwrap_or(1.16)
    }
}

fn pick_best_variant(entries: &[FontEntry], bold: bool, italic: bool) -> Option<FontEntry> {
    entries
        .iter()
        .min_by_key(|e| {
            let b_pen = if e.bold == bold { 0 } else { 2 };
            let i_pen = if e.italic == italic { 0 } else { 1 };
            b_pen + i_pen
        })
        .cloned()
}

fn extract_family_name(face: &Face<'_>) -> String {
    // Preferir Typographic Family (16), luego Family (1)
    for target_id in [name_id::TYPOGRAPHIC_FAMILY, name_id::FAMILY] {
        for name in face.names() {
            if name.name_id == target_id && name.is_unicode() {
                if let Some(s) = name.to_string() {
                    let trimmed = s.trim();
                    if !trimmed.is_empty() {
                        return trimmed.to_string();
                    }
                }
            }
        }
    }
    String::new()
}

fn normalize_family(s: &str) -> String {
    s.trim().trim_matches(|c| c == '"' || c == '\'').to_ascii_lowercase()
}

fn is_mono_name(norm: &str) -> bool {
    norm.contains("mono")
        || norm.contains("courier")
        || norm.contains("consolas")
        || norm.contains("code")
}

fn is_serif_name(norm: &str) -> bool {
    norm.contains("serif")
        || norm.contains("times")
        || norm.contains("georgia")
        || norm.contains("cambria")
        || norm.contains("garamond")
        || norm.contains("palatino")
        || norm.contains("book")
}

fn metric_twins(norm: &str) -> &'static [&'static str] {
    match norm {
        "aptos" | "aptos display" | "inter" | "roboto" | "open sans" | "lato" | "montserrat"
        | "poppins" | "helvetica" | "helvetica neue" | "carlito" | "liberation sans" => {
            &["calibri", "segoe ui", "arial"]
        }
        "times" | "liberation serif" | "caladea" | "merriweather" | "playfair display" => {
            &["times new roman", "cambria", "georgia"]
        }
        "courier" | "liberation mono" | "fira code" | "jetbrains mono" => {
            &["consolas", "courier new"]
        }
        _ => &[],
    }
}
