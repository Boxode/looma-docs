use roxmltree::{Document as XmlDoc, Node};
use std::collections::HashMap;

use crate::engine::geom::emu_to_px;
use crate::engine::model::{GradientStop, PaintFill, StrokeStyle};

/// Paleta de tema extraída de `word/theme/theme1.xml`.
#[derive(Debug, Clone)]
pub struct ThemePalette {
    pub colors: HashMap<String, String>,
    pub major_font: String,
    pub minor_font: String,
}

impl Default for ThemePalette {
    fn default() -> Self {
        let mut colors = HashMap::new();
        for (k, v) in [
            ("dk1", "#000000"),
            ("lt1", "#ffffff"),
            ("dk2", "#1f497d"),
            ("lt2", "#eeece1"),
            ("accent1", "#4f81bd"),
            ("accent2", "#c0504d"),
            ("accent3", "#9bbb59"),
            ("accent4", "#8064a2"),
            ("accent5", "#4bacc6"),
            ("accent6", "#f79646"),
            ("hlink", "#0000ff"),
            ("folHlink", "#800080"),
            ("tx1", "#000000"),
            ("bg1", "#ffffff"),
            ("tx2", "#1f497d"),
            ("bg2", "#eeece1"),
        ] {
            colors.insert(k.to_string(), v.to_string());
        }
        Self {
            colors,
            major_font: "Arial".to_string(),
            minor_font: "Arial".to_string(),
        }
    }
}

pub fn parse_theme(xml: &str) -> ThemePalette {
    let mut palette = ThemePalette::default();
    let Ok(doc) = XmlDoc::parse(xml) else {
        return palette;
    };
    for node in doc.descendants().filter(|n| n.is_element()) {
        let tag = node.tag_name().name();
        if matches!(
            tag,
            "dk1" | "lt1" | "dk2" | "lt2" | "accent1" | "accent2" | "accent3" | "accent4" | "accent5" | "accent6" | "hlink" | "folHlink"
        ) {
            for ch in node.children().filter(|c| c.is_element()) {
                let ctag = ch.tag_name().name();
                if ctag == "srgbClr" {
                    if let Some(v) = attr(&ch, "val") {
                        palette.colors.insert(tag.to_string(), format!("#{}", v));
                    }
                } else if ctag == "sysClr" {
                    if let Some(v) = attr(&ch, "lastClr") {
                        palette.colors.insert(tag.to_string(), format!("#{}", v));
                    }
                }
            }
        } else if tag == "majorFont" {
            if let Some(latin) = child_named(&node, "latin") {
                if let Some(tf) = attr(&latin, "typeface") {
                    if !tf.is_empty() {
                        palette.major_font = tf.to_string();
                    }
                }
            }
        } else if tag == "minorFont" {
            if let Some(latin) = child_named(&node, "latin") {
                if let Some(tf) = attr(&latin, "typeface") {
                    if !tf.is_empty() {
                        palette.minor_font = tf.to_string();
                    }
                }
            }
        }
    }
    if let Some(c) = palette.colors.get("dk1").cloned() {
        palette.colors.insert("tx1".to_string(), c);
    }
    if let Some(c) = palette.colors.get("lt1").cloned() {
        palette.colors.insert("bg1".to_string(), c);
    }
    if let Some(c) = palette.colors.get("dk2").cloned() {
        palette.colors.insert("tx2".to_string(), c);
    }
    if let Some(c) = palette.colors.get("lt2").cloned() {
        palette.colors.insert("bg2".to_string(), c);
    }
    palette
}

#[inline]
pub fn attr<'a, 'd>(node: &Node<'a, 'd>, local_name: &str) -> Option<&'a str> {
    node.attributes()
        .find(|a| a.name() == local_name)
        .map(|a| a.value())
}

#[inline]
pub fn child_named<'a, 'd>(node: &Node<'a, 'd>, local_name: &str) -> Option<Node<'a, 'd>> {
    node.children()
        .find(|c| c.is_element() && c.tag_name().name() == local_name)
}

pub fn parse_hex_color(s: &str) -> Option<(u8, u8, u8)> {
    let h = s.trim().trim_start_matches('#');
    if h.len() != 6 {
        return None;
    }
    let r = u8::from_str_radix(&h[0..2], 16).ok()?;
    let g = u8::from_str_radix(&h[2..4], 16).ok()?;
    let b = u8::from_str_radix(&h[4..6], 16).ok()?;
    Some((r, g, b))
}

pub fn apply_lum_mod_off(hex: &str, lum_mod: Option<f32>, lum_off: Option<f32>) -> String {
    let Some((r, g, b)) = parse_hex_color(hex) else {
        return hex.to_string();
    };
    let m = lum_mod.unwrap_or(1.0);
    let o = lum_off.unwrap_or(0.0);
    let tr = |c: u8| -> u8 { ((c as f32 / 255.0 * m + o).clamp(0.0, 1.0) * 255.0).round() as u8 };
    format!("#{:02x}{:02x}{:02x}", tr(r), tr(g), tr(b))
}

pub fn apply_tint_or_shade(hex: &str, tint: Option<f32>, shade: Option<f32>) -> String {
    let Some((r, g, b)) = parse_hex_color(hex) else {
        return hex.to_string();
    };
    let mut rf = r as f32 / 255.0;
    let mut gf = g as f32 / 255.0;
    let mut bf = b as f32 / 255.0;
    if let Some(t) = tint {
        rf = rf * t + (1.0 - t);
        gf = gf * t + (1.0 - t);
        bf = bf * t + (1.0 - t);
    }
    if let Some(s) = shade {
        rf *= s;
        gf *= s;
        bf *= s;
    }
    format!(
        "#{:02x}{:02x}{:02x}",
        (rf.clamp(0.0, 1.0) * 255.0).round() as u8,
        (gf.clamp(0.0, 1.0) * 255.0).round() as u8,
        (bf.clamp(0.0, 1.0) * 255.0).round() as u8,
    )
}

pub fn resolve_drawing_color(parent: &Node<'_, '_>, theme: &ThemePalette) -> Option<(String, f32)> {
    for ch in parent.children().filter(|c| c.is_element()) {
        let tag = ch.tag_name().name();
        let base_hex = match tag {
            "srgbClr" => attr(&ch, "val").map(|v| format!("#{}", v)),
            "schemeClr" => attr(&ch, "val").and_then(|v| {
                theme
                    .colors
                    .get(v)
                    .cloned()
                    .or_else(|| Some("#000000".to_string()))
            }),
            "prstClr" => attr(&ch, "val").map(|v| match v {
                "white" => "#ffffff".to_string(),
                "black" => "#000000".to_string(),
                "red" => "#ff0000".to_string(),
                "blue" => "#0000ff".to_string(),
                "green" => "#008000".to_string(),
                "gray" | "grey" => "#808080".to_string(),
                _ => v.to_string(),
            }),
            "sysClr" => attr(&ch, "lastClr").map(|v| format!("#{}", v)),
            _ => None,
        };
        if let Some(mut hex) = base_hex {
            let mut opacity = 1.0f32;
            let mut lum_mod = None;
            let mut lum_off = None;
            let mut tint = None;
            let mut shade = None;
            for mod_node in ch.children().filter(|m| m.is_element()) {
                let mtag = mod_node.tag_name().name();
                if let Some(v) = attr(&mod_node, "val").and_then(|s| s.parse::<f32>().ok()) {
                    match mtag {
                        "alpha" => opacity = (v / 100000.0).clamp(0.0, 1.0),
                        "lumMod" => lum_mod = Some(v / 100000.0),
                        "lumOff" => lum_off = Some(v / 100000.0),
                        "tint" => tint = Some(v / 100000.0),
                        "shade" => shade = Some(v / 100000.0),
                        _ => {}
                    }
                }
            }
            if lum_mod.is_some() || lum_off.is_some() {
                hex = apply_lum_mod_off(&hex, lum_mod, lum_off);
            }
            if tint.is_some() || shade.is_some() {
                hex = apply_tint_or_shade(&hex, tint, shade);
            }
            return Some((hex, opacity));
        }
    }
    None
}

pub fn parse_paint_fill(sp_pr: &Node<'_, '_>, theme: &ThemePalette) -> Option<PaintFill> {
    if child_named(sp_pr, "noFill").is_some() {
        return None;
    }
    if let Some(sf) = child_named(sp_pr, "solidFill") {
        if let Some((color, opacity)) = resolve_drawing_color(&sf, theme) {
            return Some(PaintFill::Solid { color, opacity });
        }
    }
    if let Some(gf) = child_named(sp_pr, "gradFill") {
        let mut angle_deg = 90.0f32;
        if let Some(lin) = child_named(&gf, "lin") {
            if let Some(ang) = attr(&lin, "ang").and_then(|v| v.parse::<f32>().ok()) {
                angle_deg = ang / 60000.0;
            }
        }
        let mut stops = Vec::new();
        if let Some(gs_lst) = child_named(&gf, "gsLst") {
            for gs in gs_lst
                .children()
                .filter(|c| c.is_element() && c.tag_name().name() == "gs")
            {
                let pos = attr(&gs, "pos")
                    .and_then(|v| v.parse::<f32>().ok())
                    .unwrap_or(0.0)
                    / 1000.0;
                if let Some((color, opacity)) = resolve_drawing_color(&gs, theme) {
                    stops.push(GradientStop {
                        offset: pos.clamp(0.0, 100.0),
                        color,
                        opacity,
                    });
                }
            }
        }
        if !stops.is_empty() {
            stops.sort_by(|a, b| a.offset.total_cmp(&b.offset));
            return Some(PaintFill::LinearGradient { angle_deg, stops });
        }
    }
    None
}

pub fn parse_stroke(sp_pr: &Node<'_, '_>, theme: &ThemePalette) -> Option<StrokeStyle> {
    let ln = child_named(sp_pr, "ln")?;
    if child_named(&ln, "noFill").is_some() {
        return None;
    }
    let width = attr(&ln, "w")
        .and_then(|v| v.parse::<f32>().ok())
        .map(emu_to_px)
        .unwrap_or(1.0)
        .max(0.5);
    if let Some(sf) = child_named(&ln, "solidFill") {
        if let Some((color, opacity)) = resolve_drawing_color(&sf, theme) {
            return Some(StrokeStyle {
                color,
                width,
                opacity,
            });
        }
    }
    None
}

/// Mapea colores nombrados de resaltado de Word (`w:highlight w:val="..."`) a HEX.
pub fn resolve_highlight_color(val: &str) -> Option<String> {
    let hex = match val.to_ascii_lowercase().as_str() {
        "yellow" => "#ffff00",
        "green" => "#00ff00",
        "cyan" => "#00ffff",
        "magenta" => "#ff00ff",
        "blue" => "#0000ff",
        "red" => "#ff0000",
        "darkblue" => "#000080",
        "darkcyan" => "#008080",
        "darkgreen" => "#008000",
        "darkmagenta" => "#800080",
        "darkred" => "#800000",
        "darkyellow" => "#808000",
        "darkgray" => "#808080",
        "lightgray" => "#c0c0c0",
        "black" => "#000000",
        "white" => "#ffffff",
        _ => return None,
    };
    Some(hex.to_string())
}

/// Limpia glifos de Área de Uso Privado (PUA U+E000–U+F8FF) de Wingdings/Symbol/Canva.
pub fn clean_pua_text(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        let code = ch as u32;
        if (0xE000..=0xF8FF).contains(&code) {
            match code {
                0xF0B7 | 0xF0A7 | 0xF076 | 0xF0D8 | 0xF0FC | 0xF0A8 | 0xF06E | 0xE000..=0xE0FF => {
                    out.push('●')
                }
                0xF02D | 0xF020 => out.push(' '),
                _ => out.push('•'),
            }
        } else if ch == '\u{02EE}' {
            out.push('"');
        } else if ch == '\u{02BC}' {
            out.push('\'');
        } else {
            out.push(ch);
        }
    }
    out
}
