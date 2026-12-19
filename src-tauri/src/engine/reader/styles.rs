use roxmltree::{Document as XmlDoc, Node};
use std::collections::HashMap;

use crate::engine::geom::{half_pts_to_px, twips_to_px};
use crate::engine::model::{BorderSet, BorderSide, CellMargins, TextAlign};
use crate::engine::reader::theme::{attr, child_named, ThemePalette};

#[derive(Debug, Clone, Default)]
pub struct StyleEntry {
    pub based_on: Option<String>,
    pub font: Option<String>,
    pub size: Option<f32>,
    pub bold: Option<bool>,
    pub italic: Option<bool>,
    pub underline: Option<bool>,
    pub strike: Option<bool>,
    pub color: Option<String>,
    pub all_caps: Option<bool>,
    pub align: Option<TextAlign>,
    pub space_before: Option<f32>,
    pub space_after: Option<f32>,
    pub line_height: Option<f32>,
    pub line_height_exact: Option<bool>,
    pub line_multiple: Option<f32>,
    pub indent_left: Option<f32>,
    pub indent_right: Option<f32>,
    pub indent_first_line: Option<f32>,
    pub shading: Option<String>,
    pub borders: Option<BorderSet>,
    pub keep_next: Option<bool>,
    pub keep_lines: Option<bool>,
    // Propiedades de estilo de tabla (w:type="table")
    pub tbl_borders: Option<BorderSet>,
    pub tbl_cell_margins: Option<CellMargins>,
}

pub struct StyleRegistry {
    pub styles: HashMap<String, StyleEntry>,
    pub doc_default: StyleEntry,
}

impl StyleRegistry {
    pub fn resolve(&self, style_id: Option<&str>) -> StyleEntry {
        let mut chain: Vec<&StyleEntry> = Vec::new();
        let mut cur_id = style_id.map(|s| s.to_string());
        let mut depth = 0;
        while let Some(id) = cur_id {
            if depth > 12 {
                break;
            }
            if let Some(st) = self.styles.get(&id) {
                chain.push(st);
                cur_id = st.based_on.clone();
            } else {
                break;
            }
            depth += 1;
        }
        let mut out = self.doc_default.clone();
        for st in chain.into_iter().rev() {
            merge_style(&mut out, st);
        }
        out
    }
}

fn merge_style(out: &mut StyleEntry, st: &StyleEntry) {
    if st.font.is_some() { out.font = st.font.clone(); }
    if st.size.is_some() { out.size = st.size; }
    if st.bold.is_some() { out.bold = st.bold; }
    if st.italic.is_some() { out.italic = st.italic; }
    if st.underline.is_some() { out.underline = st.underline; }
    if st.strike.is_some() { out.strike = st.strike; }
    if st.color.is_some() { out.color = st.color.clone(); }
    if st.all_caps.is_some() { out.all_caps = st.all_caps; }
    if st.align.is_some() { out.align = st.align; }
    if st.space_before.is_some() { out.space_before = st.space_before; }
    if st.space_after.is_some() { out.space_after = st.space_after; }
    if st.line_height.is_some() { out.line_height = st.line_height; }
    if st.line_height_exact.is_some() { out.line_height_exact = st.line_height_exact; }
    if st.line_multiple.is_some() { out.line_multiple = st.line_multiple; }
    if st.indent_left.is_some() { out.indent_left = st.indent_left; }
    if st.indent_right.is_some() { out.indent_right = st.indent_right; }
    if st.indent_first_line.is_some() { out.indent_first_line = st.indent_first_line; }
    if st.shading.is_some() { out.shading = st.shading.clone(); }
    if st.borders.is_some() { out.borders = st.borders.clone(); }
    if st.keep_next.is_some() { out.keep_next = st.keep_next; }
    if st.keep_lines.is_some() { out.keep_lines = st.keep_lines; }
    if st.tbl_borders.is_some() { out.tbl_borders = st.tbl_borders.clone(); }
    if st.tbl_cell_margins.is_some() { out.tbl_cell_margins = st.tbl_cell_margins; }
}

pub fn parse_styles(xml: &str, theme: &ThemePalette) -> StyleRegistry {
    let mut reg = StyleRegistry {
        styles: HashMap::new(),
        doc_default: StyleEntry {
            font: Some(theme.minor_font.clone()),
            size: Some(14.67), // 11pt
            color: Some("#000000".to_string()),
            line_multiple: Some(1.15),
            ..Default::default()
        },
    };
    let Ok(doc) = XmlDoc::parse(xml) else {
        return reg;
    };
    if let Some(dd) = doc
        .descendants()
        .find(|n| n.is_element() && n.tag_name().name() == "docDefaults")
    {
        if let Some(rpr_def) = child_named(&dd, "rPrDefault") {
            if let Some(rpr) = child_named(&rpr_def, "rPr") {
                apply_rpr_to_style(&rpr, &mut reg.doc_default, theme);
            }
        }
        if let Some(ppr_def) = child_named(&dd, "pPrDefault") {
            if let Some(ppr) = child_named(&ppr_def, "pPr") {
                apply_ppr_to_style(&ppr, &mut reg.doc_default);
            }
        }
    }
    for st in doc
        .descendants()
        .filter(|n| n.is_element() && n.tag_name().name() == "style")
    {
        let Some(id) = attr(&st, "styleId") else {
            continue;
        };
        let mut entry = StyleEntry::default();
        if let Some(bo) = child_named(&st, "basedOn") {
            entry.based_on = attr(&bo, "val").map(|s| s.to_string());
        }
        if let Some(rpr) = child_named(&st, "rPr") {
            apply_rpr_to_style(&rpr, &mut entry, theme);
        }
        if let Some(ppr) = child_named(&st, "pPr") {
            apply_ppr_to_style(&ppr, &mut entry);
        }
        if let Some(tbl_pr) = child_named(&st, "tblPr") {
            if let Some(tb) = child_named(&tbl_pr, "tblBorders") {
                entry.tbl_borders = Some(parse_border_set(&tb));
            }
            if let Some(cm) = child_named(&tbl_pr, "tblCellMar") {
                entry.tbl_cell_margins = Some(parse_cell_margins(&cm));
            }
        }
        reg.styles.insert(id.to_string(), entry);
    }
    reg
}

pub fn apply_rpr_to_style(rpr: &Node<'_, '_>, entry: &mut StyleEntry, theme: &ThemePalette) {
    if let Some(rf) = child_named(rpr, "rFonts") {
        if let Some(f) = attr(&rf, "ascii").or_else(|| attr(&rf, "hAnsi")).or_else(|| attr(&rf, "cs")) {
            entry.font = Some(f.to_string());
        } else if let Some(at) = attr(&rf, "asciiTheme") {
            entry.font = Some(if at.starts_with("major") {
                theme.major_font.clone()
            } else {
                theme.minor_font.clone()
            });
        }
    }
    if let Some(sz) = child_named(rpr, "sz") {
        if let Some(v) = attr(&sz, "val").and_then(|s| s.parse::<f32>().ok()) {
            entry.size = Some(half_pts_to_px(v));
        }
    }
    if let Some(b) = child_named(rpr, "b") {
        let v = attr(&b, "val").unwrap_or("1");
        entry.bold = Some(v != "0" && v != "false");
    }
    if let Some(i) = child_named(rpr, "i") {
        let v = attr(&i, "val").unwrap_or("1");
        entry.italic = Some(v != "0" && v != "false");
    }
    if let Some(u) = child_named(rpr, "u") {
        let v = attr(&u, "val").unwrap_or("single");
        entry.underline = Some(v != "none");
    }
    if let Some(st) = child_named(rpr, "strike") {
        let v = attr(&st, "val").unwrap_or("1");
        entry.strike = Some(v != "0" && v != "false");
    }
    if let Some(caps) = child_named(rpr, "caps") {
        let v = attr(&caps, "val").unwrap_or("1");
        entry.all_caps = Some(v != "0" && v != "false");
    }
    if let Some(col) = child_named(rpr, "color") {
        if let Some(v) = attr(&col, "val") {
            if v != "auto" {
                entry.color = Some(format!("#{}", v));
            }
        } else if let Some(tc) = attr(&col, "themeColor") {
            if let Some(c) = theme.colors.get(tc) {
                entry.color = Some(c.clone());
            }
        }
    }
}

pub fn apply_ppr_to_style(ppr: &Node<'_, '_>, entry: &mut StyleEntry) {
    if let Some(jc) = child_named(ppr, "jc") {
        entry.align = match attr(&jc, "val").unwrap_or("left") {
            "center" => Some(TextAlign::Center),
            "right" | "end" => Some(TextAlign::Right),
            "both" | "distribute" => Some(TextAlign::Justify),
            _ => Some(TextAlign::Left),
        };
    }
    if let Some(sp) = child_named(ppr, "spacing") {
        if let Some(v) = attr(&sp, "before").and_then(|s| s.parse::<f32>().ok()) {
            entry.space_before = Some(twips_to_px(v));
        }
        if let Some(v) = attr(&sp, "after").and_then(|s| s.parse::<f32>().ok()) {
            entry.space_after = Some(twips_to_px(v));
        }
        if let Some(line) = attr(&sp, "line").and_then(|s| s.parse::<f32>().ok()) {
            let rule = attr(&sp, "lineRule").unwrap_or("auto");
            if rule == "exact" || rule == "atLeast" {
                entry.line_height = Some(twips_to_px(line));
                entry.line_height_exact = Some(rule == "exact");
            } else {
                entry.line_multiple = Some((line / 240.0).clamp(0.85, 3.0));
            }
        }
    }
    if let Some(ind) = child_named(ppr, "ind") {
        if let Some(v) = attr(&ind, "left").or_else(|| attr(&ind, "start")).and_then(|s| s.parse::<f32>().ok()) {
            entry.indent_left = Some(twips_to_px(v));
        }
        if let Some(v) = attr(&ind, "right").or_else(|| attr(&ind, "end")).and_then(|s| s.parse::<f32>().ok()) {
            entry.indent_right = Some(twips_to_px(v));
        }
        if let Some(v) = attr(&ind, "hanging").and_then(|s| s.parse::<f32>().ok()) {
            entry.indent_first_line = Some(-twips_to_px(v));
        } else if let Some(v) = attr(&ind, "firstLine").and_then(|s| s.parse::<f32>().ok()) {
            entry.indent_first_line = Some(twips_to_px(v));
        }
    }
    if let Some(shd) = child_named(ppr, "shd") {
        if let Some(fill) = attr(&shd, "fill") {
            if fill != "auto" && fill != "none" && !fill.is_empty() {
                entry.shading = Some(format!("#{}", fill));
            }
        }
    }
    if let Some(pb) = child_named(ppr, "pBdr") {
        entry.borders = Some(parse_border_set(&pb));
    }
    if child_named(ppr, "keepNext").is_some() {
        entry.keep_next = Some(true);
    }
    if child_named(ppr, "keepLines").is_some() {
        entry.keep_lines = Some(true);
    }
}

pub fn parse_border_set(node: &Node<'_, '_>) -> BorderSet {
    let parse_side = |name: &str| -> Option<BorderSide> {
        let s = child_named(node, name)?;
        let val = attr(&s, "val").unwrap_or("none");
        if val == "none" || val == "nil" {
            return None;
        }
        let color = attr(&s, "color")
            .filter(|c| *c != "auto")
            .map(|c| format!("#{}", c))
            .unwrap_or_else(|| "#000000".to_string());
        let width = attr(&s, "sz")
            .and_then(|v| v.parse::<f32>().ok())
            .map(|sz| (sz / 8.0 * (96.0 / 72.0)).max(0.5))
            .unwrap_or(0.75);
        let dashed = matches!(
            val,
            "dashed" | "dotted" | "dashSmallGap" | "dotDash" | "dotDotDash"
        );
        Some(BorderSide {
            color,
            width,
            dashed,
        })
    };
    BorderSet {
        top: parse_side("top"),
        bottom: parse_side("bottom"),
        left: parse_side("left").or_else(|| parse_side("start")),
        right: parse_side("right").or_else(|| parse_side("end")),
        inside_h: parse_side("insideH"),
        inside_v: parse_side("insideV"),
    }
}

pub fn parse_cell_margins(node: &Node<'_, '_>) -> CellMargins {
    let side = |name: &str, fallback: f32| -> f32 {
        child_named(node, name)
            .and_then(|n| attr(&n, "w"))
            .and_then(|v| v.parse::<f32>().ok())
            .map(twips_to_px)
            .unwrap_or(fallback)
    };
    CellMargins {
        top: side("top", 4.0),
        right: side("right", side("end", 8.0)),
        bottom: side("bottom", 4.0),
        left: side("left", side("start", 8.0)),
    }
}

// ---------------------------------------------------------------------------
// Numbering (`word/numbering.xml`)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
pub struct NumberingLevel {
    pub num_fmt: String,
    pub lvl_text: String,
    pub indent_left: f32,
    pub hanging: f32,
}

pub fn parse_numbering(xml: &str) -> HashMap<String, HashMap<usize, NumberingLevel>> {
    let mut abstract_map: HashMap<String, HashMap<usize, NumberingLevel>> = HashMap::new();
    let mut num_map: HashMap<String, HashMap<usize, NumberingLevel>> = HashMap::new();
    let Ok(doc) = XmlDoc::parse(xml) else {
        return num_map;
    };
    for abs in doc
        .descendants()
        .filter(|n| n.is_element() && n.tag_name().name() == "abstractNum")
    {
        let Some(aid) = attr(&abs, "abstractNumId") else {
            continue;
        };
        let mut levels = HashMap::new();
        for lvl in abs
            .children()
            .filter(|c| c.is_element() && c.tag_name().name() == "lvl")
        {
            let ilvl = attr(&lvl, "ilvl")
                .and_then(|v| v.parse::<usize>().ok())
                .unwrap_or(0);
            let num_fmt = child_named(&lvl, "numFmt")
                .and_then(|n| attr(&n, "val"))
                .unwrap_or("bullet")
                .to_string();
            let lvl_text = child_named(&lvl, "lvlText")
                .and_then(|n| attr(&n, "val"))
                .unwrap_or("•")
                .to_string();
            let mut indent_left = 24.0 * (ilvl as f32 + 1.0);
            let mut hanging = 16.0;
            if let Some(ppr) = child_named(&lvl, "pPr") {
                if let Some(ind) = child_named(&ppr, "ind") {
                    if let Some(v) = attr(&ind, "left").and_then(|s| s.parse::<f32>().ok()) {
                        indent_left = twips_to_px(v);
                    }
                    if let Some(v) = attr(&ind, "hanging").and_then(|s| s.parse::<f32>().ok()) {
                        hanging = twips_to_px(v);
                    }
                }
            }
            levels.insert(
                ilvl,
                NumberingLevel {
                    num_fmt,
                    lvl_text,
                    indent_left,
                    hanging,
                },
            );
        }
        abstract_map.insert(aid.to_string(), levels);
    }
    for num in doc
        .descendants()
        .filter(|n| n.is_element() && n.tag_name().name() == "num")
    {
        let Some(nid) = attr(&num, "numId") else {
            continue;
        };
        if let Some(abs_id) = child_named(&num, "abstractNumId").and_then(|n| attr(&n, "val")) {
            if let Some(levels) = abstract_map.get(abs_id) {
                num_map.insert(nid.to_string(), levels.clone());
            }
        }
    }
    num_map
}
