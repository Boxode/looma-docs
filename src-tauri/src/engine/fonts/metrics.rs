use std::collections::HashMap;
use std::path::PathBuf;
use ttf_parser::Face;

/// Métricas reales normalizadas (en fracción de `em`, es decir `valor / units_per_em`)
/// extraídas directamente de un archivo TrueType/OpenType con `ttf-parser`.
#[derive(Debug, Clone)]
pub struct LoadedFontMetrics {
    pub ascent_ratio: f32,
    pub descent_ratio: f32,
    pub line_gap_ratio: f32,
    /// Tabla rápida de avances horizontales para ASCII (0..128) en fracción de `em`.
    pub ascii_advances: [f32; 128],
    /// Avances horizontales para caracteres Unicode fuera de ASCII (acentos, ñ, €, —, etc.).
    pub unicode_advances: HashMap<char, f32>,
    pub default_advance: f32,
}

impl LoadedFontMetrics {
    /// Carga y precalcula métricas desde un archivo `.ttf`, `.otf` o `.ttc` en disco.
    pub fn from_file(path: &PathBuf, face_index: u32) -> Option<Self> {
        let data = std::fs::read(path).ok()?;
        let face = Face::parse(&data, face_index).ok()?;
        let upem = face.units_per_em() as f32;
        if upem <= 0.0 {
            return None;
        }

        let ascent_ratio = (face.ascender() as f32 / upem).clamp(0.55, 1.25);
        let descent_ratio = (face.descender().abs() as f32 / upem).clamp(0.10, 0.55);
        let line_gap_ratio = (face.line_gap().max(0) as f32 / upem).clamp(0.0, 0.35);

        let default_advance = face
            .glyph_index('n')
            .and_then(|gid| face.glyph_hor_advance(gid))
            .map(|adv| adv as f32 / upem)
            .unwrap_or(0.52);

        let mut ascii_advances = [default_advance; 128];
        for code in 0u8..128u8 {
            let ch = code as char;
            if let Some(gid) = face.glyph_index(ch) {
                if let Some(adv) = face.glyph_hor_advance(gid) {
                    ascii_advances[code as usize] = adv as f32 / upem;
                }
            }
        }

        // Precalcular caracteres latinos extendidos, español, puntuación tipográfica y viñetas
        let mut unicode_advances = HashMap::with_capacity(128);
        let common_unicode = "áéíóúÁÉÍÓÚñÑüÜ¿¡«»—–‘’“”•●○■▪▫…°€£¥§©®™±×÷·àèìòùÀÈÌÒÙâêîôûÂÊÎÔÛçÇ";
        for ch in common_unicode.chars() {
            if let Some(gid) = face.glyph_index(ch) {
                if let Some(adv) = face.glyph_hor_advance(gid) {
                    unicode_advances.insert(ch, adv as f32 / upem);
                }
            }
        }

        Some(Self {
            ascent_ratio,
            descent_ratio,
            line_gap_ratio,
            ascii_advances,
            unicode_advances,
            default_advance,
        })
    }

    #[inline]
    pub fn char_advance_em(&self, ch: char) -> f32 {
        let code = ch as u32;
        if code < 128 {
            self.ascii_advances[code as usize]
        } else if let Some(&adv) = self.unicode_advances.get(&ch) {
            adv
        } else if ch.is_whitespace() {
            self.ascii_advances[b' ' as usize]
        } else if is_wide_cjk(ch) {
            1.0
        } else {
            self.default_advance
        }
    }

    #[inline]
    pub fn measure_text_px(&self, text: &str, font_size_px: f32) -> f32 {
        let mut ems = 0.0f32;
        for ch in text.chars() {
            ems += self.char_advance_em(ch);
        }
        ems * font_size_px
    }

    #[inline]
    pub fn natural_line_height_ratio(&self) -> f32 {
        (self.ascent_ratio + self.descent_ratio + self.line_gap_ratio).max(1.12)
    }
}

#[inline]
fn is_wide_cjk(ch: char) -> bool {
    let c = ch as u32;
    (0x4E00..=0x9FFF).contains(&c)
        || (0x3040..=0x30FF).contains(&c)
        || (0xAC00..=0xD7AF).contains(&c)
        || (0xFF00..=0xFFEF).contains(&c)
}

/// Métricas heurísticas de respaldo cuando la fuente no está instalada ni tiene gemela en disco.
pub fn fallback_char_width_px(ch: char, font_size_px: f32, bold: bool, mono: bool) -> f32 {
    if mono {
        return font_size_px * 0.60;
    }
    let ratio = match ch {
        ' ' | '\u{00A0}' => 0.27,
        'i' | 'l' | 'I' | '!' | '|' | '.' | ',' | ':' | ';' | '\'' | '`' => 0.28,
        'f' | 'j' | 'r' | 't' | '(' | ')' | '[' | ']' | '{' | '}' | '-' => 0.35,
        'm' | 'w' | 'M' | 'W' | '@' | '%' | '—' => 0.80,
        'A'..='Z' | 'Á' | 'É' | 'Í' | 'Ó' | 'Ú' | 'Ñ' => 0.65,
        '0'..='9' => 0.55,
        c if is_wide_cjk(c) => 1.0,
        _ => 0.52,
    };
    font_size_px * ratio * if bold { 1.04 } else { 1.0 }
}
