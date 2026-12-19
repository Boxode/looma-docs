use roxmltree::Node;
use std::collections::{BTreeSet, HashMap};

use crate::engine::geom::twips_to_px;
use crate::engine::model::{
    Block, BorderSet, DrawingObject, FieldKind, InlineItem, Paragraph, Run, Section,
    TabAlign, TabLeader, TabStop, Table, TableCell, TableRow, TextAlign, VAlign, VMerge, VertAlign,
};
use crate::engine::reader::drawing::{parse_drawing, parse_vml_pict};
use crate::engine::reader::styles::{
    apply_ppr_to_style, apply_rpr_to_style, parse_border_set, parse_cell_margins, NumberingLevel,
    StyleEntry, StyleRegistry,
};
use crate::engine::reader::theme::{
    attr, child_named, clean_pua_text, resolve_highlight_color, ThemePalette,
};

pub struct ParseCtx<'a> {
    pub theme: &'a ThemePalette,
    pub styles: &'a StyleRegistry,
    pub numbering: &'a HashMap<String, HashMap<usize, NumberingLevel>>,
    pub rels: &'a HashMap<String, String>,
    pub used_fonts: &'a mut BTreeSet<String>,
    pub word_count: &'a mut usize,
    pub char_count: &'a mut usize,
}

#[derive(Debug, Clone, Default)]
pub struct SectionRefs {
    pub header_default: Option<String>,
    pub header_first: Option<String>,
    pub header_even: Option<String>,
    pub footer_default: Option<String>,
    pub footer_first: Option<String>,
    pub footer_even: Option<String>,
}

pub fn parse_sect_pr(sect_pr: &Node<'_, '_>) -> (Section, SectionRefs) {
    let mut page_width = 793.7f32;
    let mut page_height = 1122.5f32;
    if let Some(pg_sz) = child_named(sect_pr, "pgSz") {
        if let Some(w) = attr(&pg_sz, "w").and_then(|v| v.parse::<f32>().ok()) {
            page_width = twips_to_px(w);
        }
        if let Some(h) = attr(&pg_sz, "h").and_then(|v| v.parse::<f32>().ok()) {
            page_height = twips_to_px(h);
        }
    }
    let mut margin_top = 96.0f32;
    let mut margin_right = 96.0f32;
    let mut margin_bottom = 96.0f32;
    let mut margin_left = 96.0f32;
    let mut header_dist = 48.0f32;
    let mut footer_dist = 48.0f32;
    if let Some(pg_mar) = child_named(sect_pr, "pgMar") {
        if let Some(v) = attr(&pg_mar, "top").and_then(|s| s.parse::<f32>().ok()) {
            margin_top = twips_to_px(v.abs());
        }
        if let Some(v) = attr(&pg_mar, "right").and_then(|s| s.parse::<f32>().ok()) {
            margin_right = twips_to_px(v.abs());
        }
        if let Some(v) = attr(&pg_mar, "bottom").and_then(|s| s.parse::<f32>().ok()) {
            margin_bottom = twips_to_px(v.abs());
        }
        if let Some(v) = attr(&pg_mar, "left").and_then(|s| s.parse::<f32>().ok()) {
            margin_left = twips_to_px(v.abs());
        }
        if let Some(v) = attr(&pg_mar, "header").and_then(|s| s.parse::<f32>().ok()) {
            header_dist = twips_to_px(v.abs());
        }
        if let Some(v) = attr(&pg_mar, "footer").and_then(|s| s.parse::<f32>().ok()) {
            footer_dist = twips_to_px(v.abs());
        }
    }

    let title_pg = child_named(sect_pr, "titlePg").is_some();

    let mut columns_count = 1usize;
    let mut columns_space = 48.0f32;
    let mut column_widths = Vec::new();
    if let Some(cols) = child_named(sect_pr, "cols") {
        if let Some(n) = attr(&cols, "num").and_then(|v| v.parse::<usize>().ok()) {
            columns_count = n.clamp(1, 8);
        }
        if let Some(sp) = attr(&cols, "space").and_then(|v| v.parse::<f32>().ok()) {
            columns_space = twips_to_px(sp);
        }
        let equal_w = attr(&cols, "equalWidth")
            .map(|v| v != "0" && v != "false")
            .unwrap_or(true);
        if !equal_w {
            for col in cols
                .children()
                .filter(|c| c.is_element() && c.tag_name().name() == "col")
            {
                if let Some(w) = attr(&col, "w").and_then(|v| v.parse::<f32>().ok()) {
                    column_widths.push(twips_to_px(w));
                }
            }
            if !column_widths.is_empty() {
                columns_count = column_widths.len();
            }
        }
    }

    let mut refs = SectionRefs::default();
    for ch in sect_pr.children().filter(|c| c.is_element()) {
        let tag = ch.tag_name().name();
        if tag == "headerReference" {
            let rid = attr(&ch, "id").map(|s| s.to_string());
            match attr(&ch, "type").unwrap_or("default") {
                "first" => refs.header_first = rid,
                "even" => refs.header_even = rid,
                _ => refs.header_default = rid,
            }
        } else if tag == "footerReference" {
            let rid = attr(&ch, "id").map(|s| s.to_string());
            match attr(&ch, "type").unwrap_or("default") {
                "first" => refs.footer_first = rid,
                "even" => refs.footer_even = rid,
                _ => refs.footer_default = rid,
            }
        }
    }

    (
        Section {
            page_width,
            page_height,
            margin_top,
            margin_right,
            margin_bottom,
            margin_left,
            header_dist,
            footer_dist,
            title_pg,
            columns_count,
            columns_space,
            column_widths,
            header_default: None,
            header_first: None,
            header_even: None,
            footer_default: None,
            footer_first: None,
            footer_even: None,
            blocks: Vec::new(),
        },
        refs,
    )
}

pub fn parse_blocks_from_container(container: &Node<'_, '_>, ctx: &mut ParseCtx<'_>) -> Vec<Block> {
    let mut blocks = Vec::new();
    for ch in container.children().filter(|c| c.is_element()) {
        let tag = ch.tag_name().name();
        match tag {
            "p" => {
                let p = parse_paragraph(&ch, ctx);
                blocks.push(Block::Paragraph(p));
            }
            "tbl" => {
                let tbl = parse_table(&ch, ctx);
                blocks.push(Block::Table(tbl));
            }
            "sdt" => {
                if let Some(sdt_c) = child_named(&ch, "sdtContent") {
                    blocks.extend(parse_blocks_from_container(&sdt_c, ctx));
                }
            }
            _ => {}
        }
    }
    blocks
}

pub fn parse_paragraph(p_node: &Node<'_, '_>, ctx: &mut ParseCtx<'_>) -> Paragraph {
    let ppr = child_named(p_node, "pPr");
    let style_id = ppr
        .as_ref()
        .and_then(|p| child_named(p, "pStyle"))
        .and_then(|ps| attr(&ps, "val"));
    let mut style = ctx.styles.resolve(style_id);

    if let Some(ppr_node) = ppr.as_ref() {
        apply_ppr_to_style(ppr_node, &mut style);
        if let Some(rpr) = child_named(ppr_node, "rPr") {
            apply_rpr_to_style(&rpr, &mut style, ctx.theme);
        }
    }

    let page_break_before = ppr
        .as_ref()
        .and_then(|p| child_named(p, "pageBreakBefore"))
        .is_some();

    // Paradas de tabulación explícitas (`w:tabs`)
    let mut tabs = Vec::new();
    if let Some(tabs_node) = ppr.as_ref().and_then(|p| child_named(p, "tabs")) {
        for tab in tabs_node
            .children()
            .filter(|c| c.is_element() && c.tag_name().name() == "tab")
        {
            let val = attr(&tab, "val").unwrap_or("left");
            if val == "clear" {
                continue;
            }
            let Some(pos) = attr(&tab, "pos")
                .and_then(|v| v.parse::<f32>().ok())
                .map(twips_to_px)
            else {
                continue;
            };
            let align = match val {
                "center" => TabAlign::Center,
                "right" => TabAlign::Right,
                "decimal" => TabAlign::Decimal,
                _ => TabAlign::Left,
            };
            let leader = match attr(&tab, "leader").unwrap_or("none") {
                "dot" => TabLeader::Dot,
                "hyphen" => TabLeader::Hyphen,
                "underscore" => TabLeader::Underscore,
                _ => TabLeader::None,
            };
            tabs.push(TabStop { pos, align, leader });
        }
    }

    // Listas / viñetas (w:numPr)
    let mut list_num_id = None;
    let mut list_ilvl = 0usize;
    let mut list_bullet = None;
    let mut list_is_ordered = false;
    if let Some(num_pr) = ppr.as_ref().and_then(|p| child_named(p, "numPr")) {
        list_ilvl = child_named(&num_pr, "ilvl")
            .and_then(|n| attr(&n, "val"))
            .and_then(|v| v.parse::<usize>().ok())
            .unwrap_or(0);
        if let Some(nid) = child_named(&num_pr, "numId").and_then(|n| attr(&n, "val")) {
            if nid != "0" {
                list_num_id = Some(nid.to_string());
                if let Some(lvl) = ctx.numbering.get(nid).and_then(|m| m.get(&list_ilvl)) {
                    if style.indent_left.is_none() {
                        style.indent_left = Some(lvl.indent_left);
                    }
                    if style.indent_first_line.is_none() {
                        style.indent_first_line = Some(-lvl.hanging);
                    }
                    if lvl.num_fmt == "bullet" {
                        let cleaned = clean_pua_text(&lvl.lvl_text);
                        let trimmed = cleaned.trim();
                        // En Word/Wingdings/Symbol las viñetas suelen venir como caracteres ASCII ('&', 'o', 'n', 'l', 'v', 'q', 'u')
                        list_bullet = Some(
                            if trimmed.is_empty()
                                || (trimmed.len() == 1
                                    && trimmed.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '&' | '§' | '¨')))
                            {
                                "●".to_string()
                            } else {
                                cleaned
                            },
                        );
                    } else if lvl.num_fmt != "none" {
                        list_is_ordered = true;
                        list_bullet = Some(lvl.lvl_text.clone());
                    }
                }
            }
        }
    }

    let default_font = style.font.clone().unwrap_or_else(|| "Arial".to_string());
    let default_font_size = style.size.unwrap_or(14.67);
    ctx.used_fonts.insert(default_font.clone());

    let mut inlines = Vec::new();
    let mut floats = Vec::new();
    let mut field_state: Option<FieldParseState> = None;

    for ch in p_node.children().filter(|c| c.is_element()) {
        let tag = ch.tag_name().name();
        match tag {
            "r" => parse_run_node(&ch, &style, ctx, &mut inlines, &mut floats, &mut field_state),
            "hyperlink" => {
                let mut h_style = style.clone();
                h_style.color = Some("#1d4ed8".to_string());
                h_style.underline = Some(true);
                for hr in ch
                    .children()
                    .filter(|c| c.is_element() && c.tag_name().name() == "r")
                {
                    parse_run_node(&hr, &h_style, ctx, &mut inlines, &mut floats, &mut field_state);
                }
            }
            "fldSimple" => {
                let instr = attr(&ch, "instr").unwrap_or("").to_ascii_uppercase();
                if let Some(fk) = detect_field_kind(&instr) {
                    inlines.push(InlineItem::Field {
                        kind: fk,
                        font: default_font.clone(),
                        size: default_font_size,
                        bold: style.bold.unwrap_or(false),
                        italic: style.italic.unwrap_or(false),
                        color: style.color.clone().unwrap_or_else(|| "#000000".to_string()),
                    });
                } else {
                    for fr in ch
                        .children()
                        .filter(|c| c.is_element() && c.tag_name().name() == "r")
                    {
                        parse_run_node(&fr, &style, ctx, &mut inlines, &mut floats, &mut field_state);
                    }
                }
            }
            "sdt" => {
                if let Some(sc) = child_named(&ch, "sdtContent") {
                    for sr in sc
                        .children()
                        .filter(|c| c.is_element() && c.tag_name().name() == "r")
                    {
                        parse_run_node(&sr, &style, ctx, &mut inlines, &mut floats, &mut field_state);
                    }
                }
            }
            _ => {}
        }
    }

    Paragraph {
        align: style.align.unwrap_or(TextAlign::Left),
        space_before: style.space_before.unwrap_or(0.0),
        space_after: style.space_after.unwrap_or(0.0),
        line_height: style.line_height,
        line_height_exact: style.line_height_exact.unwrap_or(false),
        line_multiple: style.line_multiple.unwrap_or(1.15),
        indent_left: style.indent_left.unwrap_or(0.0),
        indent_right: style.indent_right.unwrap_or(0.0),
        indent_first_line: style.indent_first_line.unwrap_or(0.0),
        list_num_id,
        list_ilvl,
        list_bullet,
        list_is_ordered,
        shading: style.shading,
        borders: style.borders.unwrap_or_default(),
        tabs,
        keep_next: style.keep_next.unwrap_or(false),
        keep_lines: style.keep_lines.unwrap_or(false),
        page_break_before,
        inlines,
        floats,
        default_font,
        default_font_size,
    }
}

#[derive(Debug, Clone)]
struct FieldParseState {
    instr: String,
    in_result: bool,
    emitted: bool,
}

fn detect_field_kind(instr: &str) -> Option<FieldKind> {
    let upper = instr.trim().to_ascii_uppercase();
    let first_word = upper.split_whitespace().next()?;
    match first_word {
        "PAGE" => Some(FieldKind::Page),
        "NUMPAGES" | "SECTIONPAGES" => Some(FieldKind::NumPages),
        _ => None,
    }
}

fn parse_run_node(
    r_node: &Node<'_, '_>,
    para_style: &StyleEntry,
    ctx: &mut ParseCtx<'_>,
    inlines: &mut Vec<InlineItem>,
    floats: &mut Vec<DrawingObject>,
    field_state: &mut Option<FieldParseState>,
) {
    let mut st = para_style.clone();
    let mut highlight = None;
    let mut vert_align = VertAlign::Baseline;
    let mut letter_spacing = 0.0f32;

    if let Some(rpr) = child_named(r_node, "rPr") {
        if let Some(rs_id) = child_named(&rpr, "rStyle").and_then(|n| attr(&n, "val")) {
            let cs = ctx.styles.resolve(Some(rs_id));
            if cs.font.is_some() { st.font = cs.font; }
            if cs.size.is_some() { st.size = cs.size; }
            if cs.bold.is_some() { st.bold = cs.bold; }
            if cs.italic.is_some() { st.italic = cs.italic; }
            if cs.underline.is_some() { st.underline = cs.underline; }
            if cs.strike.is_some() { st.strike = cs.strike; }
            if cs.color.is_some() { st.color = cs.color; }
            if cs.all_caps.is_some() { st.all_caps = cs.all_caps; }
        }
        apply_rpr_to_style(&rpr, &mut st, ctx.theme);
        if let Some(hl) = child_named(&rpr, "highlight").and_then(|n| attr(&n, "val")) {
            highlight = resolve_highlight_color(hl);
        } else if let Some(shd) = child_named(&rpr, "shd").and_then(|n| attr(&n, "fill")) {
            if shd != "auto" && shd != "none" && !shd.is_empty() {
                highlight = Some(format!("#{}", shd));
            }
        }
        if let Some(va) = child_named(&rpr, "vertAlign").and_then(|n| attr(&n, "val")) {
            vert_align = match va {
                "superscript" => VertAlign::Superscript,
                "subscript" => VertAlign::Subscript,
                _ => VertAlign::Baseline,
            };
        }
        if let Some(sp) = child_named(&rpr, "spacing")
            .and_then(|n| attr(&n, "val"))
            .and_then(|v| v.parse::<f32>().ok())
        {
            letter_spacing = twips_to_px(sp);
        }
    }

    let font = st.font.unwrap_or_else(|| "Arial".to_string());
    let size = st.size.unwrap_or(14.67);
    let bold = st.bold.unwrap_or(false);
    let italic = st.italic.unwrap_or(false);
    let underline = st.underline.unwrap_or(false);
    let strike = st.strike.unwrap_or(false);
    let all_caps = st.all_caps.unwrap_or(false);
    let color = st.color.unwrap_or_else(|| "#000000".to_string());
    ctx.used_fonts.insert(font.clone());

    for ch in r_node.children().filter(|c| c.is_element()) {
        let tag = ch.tag_name().name();
        match tag {
            "fldChar" => {
                match attr(&ch, "fldCharType").unwrap_or("") {
                    "begin" => {
                        *field_state = Some(FieldParseState {
                            instr: String::new(),
                            in_result: false,
                            emitted: false,
                        });
                    }
                    "separate" => {
                        if let Some(fs) = field_state.as_mut() {
                            fs.in_result = true;
                            if let Some(fk) = detect_field_kind(&fs.instr) {
                                inlines.push(InlineItem::Field {
                                    kind: fk,
                                    font: font.clone(),
                                    size,
                                    bold,
                                    italic,
                                    color: color.clone(),
                                });
                                fs.emitted = true;
                            }
                        }
                    }
                    "end" => {
                        if let Some(fs) = field_state.take() {
                            if !fs.emitted {
                                if let Some(fk) = detect_field_kind(&fs.instr) {
                                    inlines.push(InlineItem::Field {
                                        kind: fk,
                                        font: font.clone(),
                                        size,
                                        bold,
                                        italic,
                                        color: color.clone(),
                                    });
                                }
                            }
                        }
                    }
                    _ => {}
                }
            }
            "instrText" => {
                if let Some(fs) = field_state.as_mut() {
                    if let Some(t) = ch.text() {
                        fs.instr.push_str(t);
                    }
                }
            }
            "t" => {
                if let Some(fs) = field_state.as_ref() {
                    if fs.emitted {
                        continue; // Ya emitimos el campo dinámico PAGE/NUMPAGES
                    }
                }
                if let Some(raw) = ch.text() {
                    if !raw.is_empty() {
                        let mut text = clean_pua_text(raw);
                        if all_caps {
                            text = text.to_uppercase();
                        }
                        *ctx.word_count += text.split_whitespace().count();
                        *ctx.char_count += text.chars().count();
                        inlines.push(InlineItem::Text(Run {
                            text,
                            font: font.clone(),
                            size,
                            bold,
                            italic,
                            underline,
                            strike,
                            color: color.clone(),
                            highlight: highlight.clone(),
                            vert_align,
                            all_caps,
                            letter_spacing,
                        }));
                    }
                }
            }
            "tab" => inlines.push(InlineItem::Tab {
                font: font.clone(),
                size,
                color: color.clone(),
            }),
            "br" => match attr(&ch, "type").unwrap_or("textWrapping") {
                "page" => inlines.push(InlineItem::PageBreak),
                "column" => inlines.push(InlineItem::ColumnBreak),
                _ => inlines.push(InlineItem::LineBreak),
            },
            "cr" => inlines.push(InlineItem::LineBreak),
            "drawing" => {
                if let Some(obj) = parse_drawing(&ch, ctx) {
                    if obj.float.is_some() {
                        floats.push(obj);
                    } else {
                        inlines.push(InlineItem::InlineDrawing(obj));
                    }
                }
            }
            "pict" => {
                if let Some(obj) = parse_vml_pict(&ch, ctx) {
                    if obj.float.is_some() {
                        floats.push(obj);
                    } else {
                        inlines.push(InlineItem::InlineDrawing(obj));
                    }
                }
            }
            "AlternateContent" => {
                if let Some(choice) = child_named(&ch, "Choice") {
                    for d in choice
                        .descendants()
                        .filter(|n| n.is_element() && n.tag_name().name() == "drawing")
                    {
                        if let Some(obj) = parse_drawing(&d, ctx) {
                            if obj.float.is_some() {
                                floats.push(obj);
                            } else {
                                inlines.push(InlineItem::InlineDrawing(obj));
                            }
                        }
                    }
                } else if let Some(fb) = child_named(&ch, "Fallback") {
                    for p in fb
                        .descendants()
                        .filter(|n| n.is_element() && n.tag_name().name() == "pict")
                    {
                        if let Some(obj) = parse_vml_pict(&p, ctx) {
                            if obj.float.is_some() {
                                floats.push(obj);
                            } else {
                                inlines.push(InlineItem::InlineDrawing(obj));
                            }
                        }
                    }
                }
            }
            _ => {}
        }
    }
}

pub fn parse_table(tbl_node: &Node<'_, '_>, ctx: &mut ParseCtx<'_>) -> Table {
    let mut grid_cols = Vec::new();
    if let Some(grid) = child_named(tbl_node, "tblGrid") {
        for gc in grid
            .children()
            .filter(|c| c.is_element() && c.tag_name().name() == "gridCol")
        {
            if let Some(w) = attr(&gc, "w").and_then(|v| v.parse::<f32>().ok()) {
                grid_cols.push(twips_to_px(w));
            }
        }
    }

    let tbl_pr = child_named(tbl_node, "tblPr");
    let tbl_style_id = tbl_pr
        .as_ref()
        .and_then(|p| child_named(p, "tblStyle"))
        .and_then(|n| attr(&n, "val"));
    let style_entry = tbl_style_id.map(|id| ctx.styles.resolve(Some(id)));

    let mut borders = style_entry
        .as_ref()
        .and_then(|s| s.tbl_borders.clone())
        .unwrap_or_default();
    let mut default_margins = style_entry
        .as_ref()
        .and_then(|s| s.tbl_cell_margins)
        .unwrap_or_default();
    let mut align = TextAlign::Left;
    let mut indent_x = 0.0f32;
    let mut preferred_width_pct: Option<f32> = None;
    let mut preferred_width_px: Option<f32> = None;

    if let Some(tp) = tbl_pr.as_ref() {
        if let Some(tw) = child_named(tp, "tblW") {
            let w_type = attr(&tw, "type").unwrap_or("dxa");
            if let Some(val) = attr(&tw, "w").and_then(|v| v.parse::<f32>().ok()) {
                if val > 0.0 {
                    if w_type == "pct" {
                        preferred_width_pct = Some((val / 5000.0).clamp(0.1, 1.0));
                    } else if w_type == "dxa" {
                        preferred_width_px = Some(twips_to_px(val));
                    }
                }
            }
        }
        if let Some(tb) = child_named(tp, "tblBorders") {
            let direct = parse_border_set(&tb);
            merge_border_set(&mut borders, &direct);
        }
        if let Some(cm) = child_named(tp, "tblCellMar") {
            default_margins = parse_cell_margins(&cm);
        }
        if let Some(jc) = child_named(tp, "jc").and_then(|n| attr(&n, "val")) {
            align = match jc {
                "center" => TextAlign::Center,
                "right" | "end" => TextAlign::Right,
                _ => TextAlign::Left,
            };
        }
        if let Some(ind) = child_named(tp, "tblInd")
            .and_then(|n| attr(&n, "w"))
            .and_then(|v| v.parse::<f32>().ok())
        {
            indent_x = twips_to_px(ind);
        }
    }

    let mut rows = Vec::new();
    for tr in tbl_node
        .children()
        .filter(|c| c.is_element() && c.tag_name().name() == "tr")
    {
        let mut min_height = 0.0f32;
        let mut exact_height = false;
        let mut is_header = false;
        let mut cant_split = false;

        if let Some(tr_pr) = child_named(&tr, "trPr") {
            if let Some(th) = child_named(&tr_pr, "trHeight") {
                if let Some(v) = attr(&th, "val").and_then(|s| s.parse::<f32>().ok()) {
                    min_height = twips_to_px(v);
                }
                exact_height = attr(&th, "hRule").unwrap_or("atLeast") == "exact";
            }
            is_header = child_named(&tr_pr, "tblHeader").is_some();
            cant_split = child_named(&tr_pr, "cantSplit").is_some();
        }

        let mut cells = Vec::new();
        for tc in tr
            .children()
            .filter(|c| c.is_element() && c.tag_name().name() == "tc")
        {
            let mut width = None;
            let mut grid_span = 1usize;
            let mut v_merge = VMerge::None;
            let mut v_align = VAlign::Top;
            let mut margins = None;
            let mut shading = None;
            let mut tc_borders = BorderSet::default();

            if let Some(tc_pr) = child_named(&tc, "tcPr") {
                if let Some(tc_w) = child_named(&tc_pr, "tcW") {
                    let w_type = attr(&tc_w, "type").unwrap_or("dxa");
                    if w_type == "dxa" || w_type.is_empty() {
                        if let Some(v) = attr(&tc_w, "w").and_then(|s| s.parse::<f32>().ok()) {
                            if v > 0.0 {
                                width = Some(twips_to_px(v));
                            }
                        }
                    }
                }
                if let Some(gs) = child_named(&tc_pr, "gridSpan")
                    .and_then(|n| attr(&n, "val"))
                    .and_then(|v| v.parse::<usize>().ok())
                {
                    grid_span = gs.max(1);
                }
                if let Some(vm) = child_named(&tc_pr, "vMerge") {
                    v_merge = match attr(&vm, "val").unwrap_or("continue") {
                        "restart" => VMerge::Restart,
                        _ => VMerge::Continue,
                    };
                }
                if let Some(va) = child_named(&tc_pr, "vAlign").and_then(|n| attr(&n, "val")) {
                    v_align = match va {
                        "center" => VAlign::Center,
                        "bottom" => VAlign::Bottom,
                        _ => VAlign::Top,
                    };
                }
                if let Some(cm) = child_named(&tc_pr, "tcMar") {
                    margins = Some(parse_cell_margins(&cm));
                }
                if let Some(shd) = child_named(&tc_pr, "shd") {
                    if let Some(fill) = attr(&shd, "fill") {
                        if fill != "auto" && fill != "none" && !fill.is_empty() {
                            shading = Some(format!("#{}", fill));
                        }
                    }
                }
                if let Some(tb) = child_named(&tc_pr, "tcBorders") {
                    tc_borders = parse_border_set(&tb);
                }
            }
            let blocks = parse_blocks_from_container(&tc, ctx);
            cells.push(TableCell {
                width,
                grid_span,
                v_merge,
                v_align,
                margins,
                shading,
                borders: tc_borders,
                blocks,
            });
        }
        rows.push(TableRow {
            min_height,
            exact_height,
            is_header,
            cant_split,
            cells,
        });
    }

    Table {
        align,
        indent_x,
        preferred_width_pct,
        preferred_width_px,
        grid_cols,
        borders,
        default_margins,
        rows,
    }
}

fn merge_border_set(dst: &mut BorderSet, src: &BorderSet) {
    if src.top.is_some() { dst.top = src.top.clone(); }
    if src.bottom.is_some() { dst.bottom = src.bottom.clone(); }
    if src.left.is_some() { dst.left = src.left.clone(); }
    if src.right.is_some() { dst.right = src.right.clone(); }
    if src.inside_h.is_some() { dst.inside_h = src.inside_h.clone(); }
    if src.inside_v.is_some() { dst.inside_v = src.inside_v.clone(); }
}
