use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

fn read_u16_be(data: &[u8], offset: usize) -> Option<u16> {
    let bytes: [u8; 2] = data.get(offset..offset + 2)?.try_into().ok()?;
    Some(u16::from_be_bytes(bytes))
}

fn read_u32_be(data: &[u8], offset: usize) -> Option<u32> {
    let bytes: [u8; 4] = data.get(offset..offset + 4)?.try_into().ok()?;
    Some(u32::from_be_bytes(bytes))
}

fn decode_name_bytes(platform_id: u16, bytes: &[u8]) -> Option<String> {
    if platform_id == 3 || platform_id == 0 {
        if bytes.len() % 2 != 0 {
            return None;
        }
        let u16s: Vec<u16> = bytes
            .chunks_exact(2)
            .map(|c| u16::from_be_bytes([c[0], c[1]]))
            .collect();
        String::from_utf16(&u16s).ok()
    } else if platform_id == 1 {
        Some(bytes.iter().map(|&b| b as char).collect())
    } else {
        None
    }
}

/// Extrae el nombre de familia tipográfica (nameID 16 preferido, o nameID 1)
/// desde una tabla OpenType/TrueType `name` en `font_offset`.
fn parse_sfnt_family_name(data: &[u8], font_offset: usize) -> Option<String> {
    let num_tables = read_u16_be(data, font_offset + 4)? as usize;
    let dir_start = font_offset + 12;

    let mut name_table_offset = None;
    for i in 0..num_tables {
        let entry = dir_start + i * 16;
        let tag = data.get(entry..entry + 4)?;
        if tag == b"name" {
            name_table_offset = Some(read_u32_be(data, entry + 8)? as usize);
            break;
        }
    }

    let table_off = name_table_offset?;
    let count = read_u16_be(data, table_off + 2)? as usize;
    let string_storage = table_off + read_u16_be(data, table_off + 4)? as usize;

    let mut preferred_family: Option<String> = None;
    let mut basic_family: Option<String> = None;

    for i in 0..count {
        let rec = table_off + 6 + i * 12;
        let platform_id = read_u16_be(data, rec)?;
        let language_id = read_u16_be(data, rec + 4)?;
        let name_id = read_u16_be(data, rec + 6)?;
        let length = read_u16_be(data, rec + 8)? as usize;
        let str_off = read_u16_be(data, rec + 10)? as usize;

        if name_id != 1 && name_id != 16 {
            continue;
        }
        // Priorizar Windows Unicode (platform 3) o Macintosh (platform 1)
        if platform_id != 3 && platform_id != 1 && platform_id != 0 {
            continue;
        }

        let start = string_storage.checked_add(str_off)?;
        let end = start.checked_add(length)?;
        let raw = data.get(start..end)?;
        let decoded = decode_name_bytes(platform_id, raw)?;
        let trimmed = decoded.trim().to_string();
        if trimmed.is_empty() || trimmed.starts_with('.') || trimmed.starts_with('@') {
            continue;
        }

        let is_english_or_default =
            (platform_id == 3 && (language_id == 0x0409 || language_id == 0x0C0A))
                || (platform_id == 1 && language_id == 0);

        if name_id == 16 {
            if preferred_family.is_none() || is_english_or_default {
                preferred_family = Some(trimmed);
            }
        } else if name_id == 1 {
            if basic_family.is_none() || is_english_or_default {
                basic_family = Some(trimmed);
            }
        }
    }

    preferred_family.or(basic_family)
}

fn extract_font_families_from_file(path: &Path, out: &mut BTreeSet<String>) {
    let Ok(data) = fs::read(path) else {
        return;
    };
    if data.len() < 12 {
        return;
    }

    if &data[0..4] == b"ttcf" {
        if let Some(num_fonts) = read_u32_be(&data, 8) {
            let capped = (num_fonts as usize).min(16);
            for i in 0..capped {
                if let Some(off) = read_u32_be(&data, 12 + i * 4) {
                    if let Some(name) = parse_sfnt_family_name(&data, off as usize) {
                        out.insert(name);
                    }
                }
            }
        }
    } else if let Some(name) = parse_sfnt_family_name(&data, 0) {
        out.insert(name);
    }
}

fn collect_font_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();

    #[cfg(target_os = "windows")]
    {
        if let Ok(windir) = std::env::var("WINDIR") {
            dirs.push(PathBuf::from(windir).join("Fonts"));
        } else {
            dirs.push(PathBuf::from(r"C:\Windows\Fonts"));
        }
        if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
            dirs.push(
                PathBuf::from(local_app)
                    .join("Microsoft")
                    .join("Windows")
                    .join("Fonts"),
            );
        }
    }

    #[cfg(target_os = "macos")]
    {
        dirs.push(PathBuf::from("/System/Library/Fonts"));
        dirs.push(PathBuf::from("/Library/Fonts"));
        if let Ok(home) = std::env::var("HOME") {
            dirs.push(PathBuf::from(home).join("Library/Fonts"));
        }
    }

    #[cfg(target_os = "linux")]
    {
        dirs.push(PathBuf::from("/usr/share/fonts"));
        dirs.push(PathBuf::from("/usr/local/share/fonts"));
        if let Ok(home) = std::env::var("HOME") {
            let home = PathBuf::from(home);
            dirs.push(home.join(".local/share/fonts"));
            dirs.push(home.join(".fonts"));
        }
    }

    dirs
}

fn scan_dir_recursive(dir: &Path, depth: u8, out: &mut BTreeSet<String>) {
    if depth > 3 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            scan_dir_recursive(&path, depth + 1, out);
        } else if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
            let ext_lower = ext.to_ascii_lowercase();
            if matches!(ext_lower.as_str(), "ttf" | "otf" | "ttc") {
                extract_font_families_from_file(&path, out);
            }
        }
    }
}

/// Escanea de forma asíncrona y segura todas las fuentes instaladas en la computadora del usuario.
#[tauri::command]
pub async fn list_system_fonts_rust() -> Vec<String> {
    tauri::async_runtime::spawn_blocking(|| {
        let mut families = BTreeSet::new();
        for dir in collect_font_dirs() {
            if dir.exists() {
                scan_dir_recursive(&dir, 0, &mut families);
            }
        }
        families.into_iter().collect()
    })
    .await
    .unwrap_or_default()
}

