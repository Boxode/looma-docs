use std::collections::HashMap;

use crate::engine::fonts::FontMetricsEngine;
use crate::engine::geom::Rect;
use crate::engine::model::{
    DisplayItem, DrawingObject, FieldKind, InlineItem, PaintFill, Paragraph, PlacedLine,
    PlacedSpan, Run, TabAlign, TabLeader, TabStop, TextAlign, VertAlign,
};
use crate::engine::layout::drawing::emit_drawing;

#[derive(Debug, Clone, Copy)]
pub struct PageFieldCtx {
    pub page_num: usize,
    pub num_pages: usize,
}

#[derive(Debug, Clone)]
pub enum LinePiece {
    Text {
        run: Run,
        width: f32,
        ascent: f32,
        is_space: bool,
        char_start: Option<usize>,
    },
    Tab {
        stop: TabStop,
        advance: f32,
        font: String,
        size: f32,
        color: String,
        char_start: Option<usize>,
    },
    InlineDrawing {
        obj: DrawingObject,
        width: f32,
        height: f32,
    },
}

#[derive(Debug, Clone)]
pub struct BuiltLine {
    pub pieces: Vec<LinePiece>,
    pub width: f32,
    pub height: f32,
    pub ascent: f32,
    pub is_first: bool,
    pub ends_with_break: bool,
}

/// Calcula la siguiente parada de tabulación (portado de `wordcraft/crates/layout/src/para/tabs.rs`).
pub fn next_tab_stop(
    x: f32,
    tabs: &[TabStop],
    default_tab: f32,
    hanging_at: Option<f32>,
) -> TabStop {
    let mut best: Option<TabStop> = tabs
        .iter()
        .copied()
        .filter(|t| t.pos > x + 0.01)
        .min_by(|a, b| a.pos.total_cmp(&b.pos));
    if let Some(h) = hanging_at {
        if h > x + 0.01 && best.is_none_or(|t| h < t.pos) {
            best = Some(TabStop {
                pos: h,
                align: TabAlign::Left,
                leader: TabLeader::None,
            });
        }
    }
    best.unwrap_or_else(|| {
        let d = if default_tab > 1.0 { default_tab } else { 48.0 };
        let n = if x < -0.01 {
            ((x - 0.01) / d).ceil()
        } else {
            ((x + 0.01) / d).floor() + 1.0
        };
        TabStop {
            pos: (n * d).min(1e5),
            align: TabAlign::Left,
            leader: TabLeader::None,
        }
    })
}

/// Construye las líneas de un párrafo usando métricas reales de `ttf-parser` (`FontMetricsEngine`).
pub fn build_paragraph_lines(
    p: &Paragraph,
    avail_w: f32,
    default_tab: f32,
    field_ctx: PageFieldCtx,
    list_counters: &mut HashMap<(String, usize), usize>,
) -> Vec<BuiltLine> {
    let fonts = FontMetricsEngine::global();
    let mut tokens: Vec<InlineToken> = Vec::new();

    // Marcador de lista/viñeta al inicio del párrafo
    if let Some(ref bullet) = p.list_bullet {
        let marker_text = if p.list_is_ordered {
            let key = (
                p.list_num_id.clone().unwrap_or_default(),
                p.list_ilvl,
            );
            let n = list_counters.entry(key).or_insert(0);
            *n += 1;
            let formatted = bullet.replace("%1", &n.to_string()).replace("%2", &n.to_string());
            format!("{}  ", formatted)
        } else {
            format!("{}  ", bullet)
        };
        let first_run = p.inlines.iter().find_map(|i| match i {
            InlineItem::Text(r) => Some(r),
            _ => None,
        });
        let font = first_run
            .map(|r| r.font.clone())
            .unwrap_or_else(|| p.default_font.clone());
        let size = first_run.map(|r| r.size).unwrap_or(p.default_font_size);
        let color = first_run
            .map(|r| r.color.clone())
            .unwrap_or_else(|| "#000000".to_string());
        tokens.push(InlineToken::Word(
            Run {
                text: marker_text,
                font,
                size,
                bold: false,
                italic: false,
                underline: false,
                strike: false,
                color,
                highlight: None,
                vert_align: VertAlign::Baseline,
                all_caps: false,
                letter_spacing: 0.0,
            },
            None,
        ));
    }

    let mut char_cursor = 0usize;
    for item in &p.inlines {
        match item {
            InlineItem::Text(run) => {
                // Dividir en palabras y espacios conservando offsets exactos para hit-test y caret 1:1
                let mut cur = String::new();
                let mut cur_ws = false;
                let mut chunk_start = char_cursor;
                for ch in run.text.chars() {
                    let is_ws = ch == ' ';
                    if cur.is_empty() {
                        cur_ws = is_ws;
                        chunk_start = char_cursor;
                        cur.push(ch);
                    } else if is_ws == cur_ws {
                        cur.push(ch);
                    } else {
                        let mut r = run.clone();
                        r.text = std::mem::take(&mut cur);
                        tokens.push(InlineToken::Word(r, Some(chunk_start)));
                        cur_ws = is_ws;
                        chunk_start = char_cursor;
                        cur.push(ch);
                    }
                    char_cursor += 1;
                }
                if !cur.is_empty() {
                    let mut r = run.clone();
                    r.text = cur;
                    tokens.push(InlineToken::Word(r, Some(chunk_start)));
                }
            }
            InlineItem::Field {
                kind,
                font,
                size,
                bold,
                italic,
                color,
            } => {
                let text = match kind {
                    FieldKind::Page => field_ctx.page_num.to_string(),
                    FieldKind::NumPages => field_ctx.num_pages.to_string(),
                };
                tokens.push(InlineToken::Word(
                    Run {
                        text,
                        font: font.clone(),
                        size: *size,
                        bold: *bold,
                        italic: *italic,
                        underline: false,
                        strike: false,
                        color: color.clone(),
                        highlight: None,
                        vert_align: VertAlign::Baseline,
                        all_caps: false,
                        letter_spacing: 0.0,
                    },
                    None,
                ));
            }
            InlineItem::Tab { font, size, color } => {
                let cs = char_cursor;
                char_cursor += 1;
                tokens.push(InlineToken::Tab {
                    font: font.clone(),
                    size: *size,
                    color: color.clone(),
                    char_start: Some(cs),
                });
            }
            InlineItem::LineBreak => {
                char_cursor += 1;
                tokens.push(InlineToken::Break);
            }
            InlineItem::PageBreak | InlineItem::ColumnBreak => {}
            InlineItem::InlineDrawing(obj) => tokens.push(InlineToken::Drawing(obj.clone())),
        }
    }

    let base_lh = compute_line_height(p, p.default_font_size, &p.default_font, false, false, fonts);
    let base_ascent = p.default_font_size * fonts.ascent_ratio(&p.default_font, false, false);

    if tokens.is_empty() {
        return vec![BuiltLine {
            pieces: Vec::new(),
            width: 0.0,
            height: base_lh,
            ascent: base_ascent,
            is_first: true,
            ends_with_break: true,
        }];
    }

    let hanging_at = if p.indent_first_line < -0.5 {
        Some(p.indent_left)
    } else {
        None
    };

    let mut lines: Vec<BuiltLine> = Vec::new();
    let mut cur_pieces: Vec<LinePiece> = Vec::new();
    let mut cur_w = 0.0f32;
    let mut cur_h = base_lh;
    let mut cur_asc = base_ascent;
    let mut is_first = true;

    let max_w_for = |first: bool| -> f32 {
        let indent = if first {
            p.indent_left + p.indent_first_line
        } else {
            p.indent_left
        };
        (avail_w - indent - p.indent_right).max(24.0)
    };
    let line_origin_x = |first: bool| -> f32 {
        if first {
            p.indent_left + p.indent_first_line
        } else {
            p.indent_left
        }
    };

    let flush_line = |lines: &mut Vec<BuiltLine>,
                      cur_pieces: &mut Vec<LinePiece>,
                      cur_w: &mut f32,
                      cur_h: &mut f32,
                      cur_asc: &mut f32,
                      is_first: &mut bool,
                      ends_with_break: bool| {
        // Quitar espacio final sobrante al envolver línea
        while let Some(LinePiece::Text { is_space: true, width, .. }) = cur_pieces.last() {
            *cur_w = (*cur_w - *width).max(0.0);
            cur_pieces.pop();
        }
        resolve_right_center_tabs(cur_pieces, cur_w);
        lines.push(BuiltLine {
            pieces: std::mem::take(cur_pieces),
            width: *cur_w,
            height: *cur_h,
            ascent: *cur_asc,
            is_first: *is_first,
            ends_with_break,
        });
        *cur_w = 0.0;
        *cur_h = base_lh;
        *cur_asc = base_ascent;
        *is_first = false;
    };

    for tok in tokens {
        let max_w = max_w_for(is_first);
        match tok {
            InlineToken::Break => {
                flush_line(
                    &mut lines,
                    &mut cur_pieces,
                    &mut cur_w,
                    &mut cur_h,
                    &mut cur_asc,
                    &mut is_first,
                    true,
                );
            }
            InlineToken::Tab { font, size, color, char_start } => {
                let x_in_col = line_origin_x(is_first) + cur_w;
                let stop = next_tab_stop(x_in_col, &p.tabs, default_tab, hanging_at);
                let adv = (stop.pos - x_in_col).max(4.0);
                cur_pieces.push(LinePiece::Tab {
                    stop,
                    advance: adv,
                    font,
                    size,
                    color,
                    char_start,
                });
                cur_w += adv;
            }
            InlineToken::Drawing(obj) => {
                let w = obj.width.min(max_w);
                let h = if obj.width > max_w && obj.width > 0.0 {
                    obj.height * (max_w / obj.width)
                } else {
                    obj.height
                };
                if cur_w > 0.0 && cur_w + w > max_w + 1.0 {
                    flush_line(
                        &mut lines,
                        &mut cur_pieces,
                        &mut cur_w,
                        &mut cur_h,
                        &mut cur_asc,
                        &mut is_first,
                        false,
                    );
                }
                cur_w += w;
                cur_h = cur_h.max(h + 2.0);
                cur_asc = cur_asc.max(h);
                cur_pieces.push(LinePiece::InlineDrawing { obj, width: w, height: h });
            }
            InlineToken::Word(run, char_start) => {
                let eff_size = match run.vert_align {
                    VertAlign::Baseline => run.size,
                    VertAlign::Superscript | VertAlign::Subscript => run.size * 0.65,
                };
                let is_space = run.text.chars().all(|c| c == ' ');
                let mut w = fonts.measure_text(&run.font, run.bold, run.italic, eff_size, &run.text);
                if run.letter_spacing.abs() > 0.01 {
                    w += run.letter_spacing * run.text.chars().count().saturating_sub(1) as f32;
                }
                let lh = compute_line_height(p, run.size, &run.font, run.bold, run.italic, fonts);
                let asc = run.size * fonts.ascent_ratio(&run.font, run.bold, run.italic);

                if !is_space && cur_w > 0.0 && cur_w + w > max_w {
                    flush_line(
                        &mut lines,
                        &mut cur_pieces,
                        &mut cur_w,
                        &mut cur_h,
                        &mut cur_asc,
                        &mut is_first,
                        false,
                    );
                }
                if is_space && cur_pieces.is_empty() {
                    continue;
                }
                // Si una sola palabra supera todo el ancho de la columna, partirla por caracteres
                let new_max = max_w_for(is_first);
                if !is_space && w > new_max && cur_pieces.is_empty() {
                    let mut chunk = String::new();
                    let mut chunk_w = 0.0f32;
                    let mut sub_off = 0usize;
                    let mut chunk_off = 0usize;
                    for ch in run.text.chars() {
                        let cw = fonts.measure_char(&run.font, run.bold, run.italic, eff_size, ch);
                        if !chunk.is_empty() && chunk_w + cw > new_max {
                            let mut sub = run.clone();
                            sub.text = std::mem::take(&mut chunk);
                            cur_pieces.push(LinePiece::Text {
                                run: sub,
                                width: chunk_w,
                                ascent: asc,
                                is_space: false,
                                char_start: char_start.map(|b| b + chunk_off),
                            });
                            cur_w = chunk_w;
                            cur_h = cur_h.max(lh);
                            cur_asc = cur_asc.max(asc);
                            flush_line(
                                &mut lines,
                                &mut cur_pieces,
                                &mut cur_w,
                                &mut cur_h,
                                &mut cur_asc,
                                &mut is_first,
                                false,
                            );
                            chunk_w = 0.0;
                            chunk_off = sub_off;
                        }
                        chunk.push(ch);
                        chunk_w += cw;
                        sub_off += 1;
                    }
                    if !chunk.is_empty() {
                        let mut sub = run.clone();
                        sub.text = chunk;
                        cur_pieces.push(LinePiece::Text {
                            run: sub,
                            width: chunk_w,
                            ascent: asc,
                            is_space: false,
                            char_start: char_start.map(|b| b + chunk_off),
                        });
                        cur_w += chunk_w;
                        cur_h = cur_h.max(lh);
                        cur_asc = cur_asc.max(asc);
                    }
                } else {
                    cur_w += w;
                    cur_h = cur_h.max(lh);
                    cur_asc = cur_asc.max(asc);
                    cur_pieces.push(LinePiece::Text {
                        run,
                        width: w,
                        ascent: asc,
                        is_space,
                        char_start,
                    });
                }
            }
        }
    }

    if !cur_pieces.is_empty() || lines.is_empty() {
        flush_line(
            &mut lines,
            &mut cur_pieces,
            &mut cur_w,
            &mut cur_h,
            &mut cur_asc,
            &mut is_first,
            true,
        );
    }

    lines
}

/// Ajusta los avances de tabuladores `Right`, `Center` y `Decimal` según el ancho del texto que les sigue.
fn resolve_right_center_tabs(pieces: &mut [LinePiece], total_w: &mut f32) {
    let len = pieces.len();
    let mut i = 0;
    while i < len {
        let align = match &pieces[i] {
            LinePiece::Tab { stop, .. } => stop.align,
            _ => {
                i += 1;
                continue;
            }
        };
        if !matches!(align, TabAlign::Right | TabAlign::Center | TabAlign::Decimal) {
            i += 1;
            continue;
        }
        // Medir el ancho del segmento hasta el siguiente Tab o fin de línea
        let mut seg_w = 0.0f32;
        let mut j = i + 1;
        while j < len {
            match &pieces[j] {
                LinePiece::Tab { .. } => break,
                LinePiece::Text { width, run, .. } => {
                    if align == TabAlign::Decimal {
                        if let Some(dot_idx) = run.text.find('.') {
                            let prefix = &run.text[..dot_idx];
                            seg_w += FontMetricsEngine::global().measure_text(
                                &run.font,
                                run.bold,
                                run.italic,
                                run.size,
                                prefix,
                            );
                            break;
                        }
                    }
                    seg_w += *width;
                }
                LinePiece::InlineDrawing { width, .. } => seg_w += *width,
            }
            j += 1;
        }
        if let LinePiece::Tab { advance, .. } = &mut pieces[i] {
            let old = *advance;
            let reduction = match align {
                TabAlign::Right | TabAlign::Decimal => seg_w,
                TabAlign::Center => seg_w * 0.5,
                TabAlign::Left => 0.0,
            };
            let new_adv = (old - reduction).max(2.0);
            *total_w += new_adv - old;
            *advance = new_adv;
        }
        i += 1;
    }
}

fn compute_line_height(
    p: &Paragraph,
    font_size: f32,
    font: &str,
    bold: bool,
    italic: bool,
    fonts: &FontMetricsEngine,
) -> f32 {
    let natural = font_size * fonts.natural_line_ratio(font, bold, italic);
    if let Some(lh) = p.line_height {
        if p.line_height_exact {
            lh.max(4.0)
        } else {
            lh.max(natural)
        }
    } else {
        (natural * p.line_multiple / 1.15).max(font_size * 1.08)
    }
}

enum InlineToken {
    Word(Run, Option<usize>),
    Tab { font: String, size: f32, color: String, char_start: Option<usize> },
    Break,
    Drawing(DrawingObject),
}

/// Emite una línea ya construida en `out`, aplicando alineación, justificación,
/// líderes de tabulación, resaltados, subrayados, tachados y super/subíndices.
#[allow(clippy::too_many_arguments)]
pub fn emit_built_line(
    p: &Paragraph,
    line: &BuiltLine,
    col_x: f32,
    y_top: f32,
    avail_w: f32,
    default_tab: f32,
    field_ctx: PageFieldCtx,
    out: &mut Vec<DisplayItem>,
) -> PlacedLine {
    let indent = if line.is_first {
        p.indent_left + p.indent_first_line
    } else {
        p.indent_left
    };
    let line_avail = (avail_w - indent - p.indent_right).max(16.0);

    let has_tabs = line
        .pieces
        .iter()
        .any(|pc| matches!(pc, LinePiece::Tab { .. }));

    // Justificación completa (`both`) solo en líneas que no terminan con salto ni tienen tabuladores
    let space_count = if p.align == TextAlign::Justify && !line.ends_with_break && !has_tabs {
        line.pieces
            .iter()
            .filter(|pc| matches!(pc, LinePiece::Text { is_space: true, .. }))
            .count()
    } else {
        0
    };
    let extra_per_space = if space_count > 0 && line.width < line_avail && line.width > line_avail * 0.55 {
        ((line_avail - line.width) / space_count as f32).min(14.0)
    } else {
        0.0
    };

    let start_x = col_x
        + indent
        + match p.align {
            TextAlign::Left | TextAlign::Justify => 0.0,
            TextAlign::Center => ((line_avail - line.width) * 0.5).max(0.0),
            TextAlign::Right => (line_avail - line.width).max(0.0),
        };

    // Baseline vertical: centrado óptico dentro de la altura de línea
    let extra_leading = (line.height - line.ascent * 1.22).max(0.0);
    let baseline_y = y_top + line.ascent + extra_leading * 0.35;

    let mut x = start_x;
    let mut placed_spans: Vec<PlacedSpan> = Vec::new();
    let mut i = 0usize;
    let n = line.pieces.len();
    while i < n {
        match &line.pieces[i] {
            LinePiece::Text {
                run,
                width,
                is_space,
                char_start,
                ..
            } => {
                // Fusionar runs consecutivos idénticos en un solo nodo SVG cuando no hay justificación
                if extra_per_space == 0.0 && !*is_space {
                    let mut combined = run.text.clone();
                    let mut combined_w = *width;
                    let mut piece_x = x;
                    if let Some(cs) = *char_start {
                        let c_len = run.text.chars().count();
                        placed_spans.push(PlacedSpan {
                            x: piece_x,
                            w: *width,
                            char_start: cs,
                            char_end: cs + c_len,
                            text: run.text.clone(),
                            font: run.font.clone(),
                            size: run.size,
                            bold: run.bold,
                            italic: run.italic,
                        });
                    }
                    piece_x += *width;
                    let mut j = i + 1;
                    while j < n {
                        if let LinePiece::Text {
                            run: next_r,
                            width: next_w,
                            char_start: next_cs,
                            ..
                        } = &line.pieces[j]
                        {
                            if next_r.font == run.font
                                && (next_r.size - run.size).abs() < 0.01
                                && next_r.bold == run.bold
                                && next_r.italic == run.italic
                                && next_r.underline == run.underline
                                && next_r.strike == run.strike
                                && next_r.color == run.color
                                && next_r.highlight == run.highlight
                                && next_r.vert_align == run.vert_align
                            {
                                if let Some(ncs) = *next_cs {
                                    let nc_len = next_r.text.chars().count();
                                    placed_spans.push(PlacedSpan {
                                        x: piece_x,
                                        w: *next_w,
                                        char_start: ncs,
                                        char_end: ncs + nc_len,
                                        text: next_r.text.clone(),
                                        font: next_r.font.clone(),
                                        size: next_r.size,
                                        bold: next_r.bold,
                                        italic: next_r.italic,
                                    });
                                }
                                piece_x += *next_w;
                                combined.push_str(&next_r.text);
                                combined_w += *next_w;
                                j += 1;
                                continue;
                            }
                        }
                        break;
                    }

                    let (eff_size, y_off) = match run.vert_align {
                        VertAlign::Baseline => (run.size, 0.0),
                        VertAlign::Superscript => (run.size * 0.65, -run.size * 0.35),
                        VertAlign::Subscript => (run.size * 0.65, run.size * 0.18),
                    };

                    if let Some(ref hl) = run.highlight {
                        out.push(DisplayItem::Rect {
                            x,
                            y: y_top + 1.0,
                            w: combined_w,
                            h: (line.height - 2.0).max(eff_size),
                            rx: 0.0,
                            fill: Some(PaintFill::Solid {
                                color: hl.clone(),
                                opacity: 0.85,
                            }),
                            stroke: None,
                            transform: None,
                        });
                    }

                    let resolved_font = FontMetricsEngine::global()
                        .resolved_family(&run.font, run.bold, run.italic);
                    out.push(DisplayItem::Text {
                        x,
                        y: baseline_y + y_off,
                        text: combined,
                        font: resolved_font,
                        size: eff_size,
                        bold: run.bold,
                        italic: run.italic,
                        underline: run.underline,
                        color: run.color.clone(),
                        max_w: Some(combined_w),
                    });

                    if run.strike {
                        let strike_y = baseline_y + y_off - eff_size * 0.32;
                        out.push(DisplayItem::Line {
                            x1: x,
                            y1: strike_y,
                            x2: x + combined_w,
                            y2: strike_y,
                            color: run.color.clone(),
                            width: (eff_size * 0.065).max(0.75),
                            dash: None,
                        });
                    }

                    x += combined_w;
                    i = j;
                    continue;
                }

                let draw_w = *width + if *is_space { extra_per_space } else { 0.0 };
                let (eff_size, y_off) = match run.vert_align {
                    VertAlign::Baseline => (run.size, 0.0),
                    VertAlign::Superscript => (run.size * 0.65, -run.size * 0.35),
                    VertAlign::Subscript => (run.size * 0.65, run.size * 0.18),
                };
                if let Some(cs) = *char_start {
                    let c_len = run.text.chars().count();
                    placed_spans.push(PlacedSpan {
                        x,
                        w: draw_w,
                        char_start: cs,
                        char_end: cs + c_len,
                        text: run.text.clone(),
                        font: run.font.clone(),
                        size: eff_size,
                        bold: run.bold,
                        italic: run.italic,
                    });
                }

                if let Some(ref hl) = run.highlight {
                    out.push(DisplayItem::Rect {
                        x,
                        y: y_top + 1.0,
                        w: draw_w,
                        h: (line.height - 2.0).max(eff_size),
                        rx: 0.0,
                        fill: Some(PaintFill::Solid {
                            color: hl.clone(),
                            opacity: 0.85,
                        }),
                        stroke: None,
                        transform: None,
                    });
                }

                if !*is_space {
                    let resolved_font = FontMetricsEngine::global()
                        .resolved_family(&run.font, run.bold, run.italic);
                    out.push(DisplayItem::Text {
                        x,
                        y: baseline_y + y_off,
                        text: run.text.clone(),
                        font: resolved_font,
                        size: eff_size,
                        bold: run.bold,
                        italic: run.italic,
                        underline: run.underline,
                        color: run.color.clone(),
                        max_w: Some(*width),
                    });

                    if run.strike {
                        let strike_y = baseline_y + y_off - eff_size * 0.32;
                        out.push(DisplayItem::Line {
                            x1: x,
                            y1: strike_y,
                            x2: x + *width,
                            y2: strike_y,
                            color: run.color.clone(),
                            width: (eff_size * 0.065).max(0.75),
                            dash: None,
                        });
                    }
                }
                x += draw_w;
            }
            LinePiece::Tab {
                stop,
                advance,
                font,
                size,
                color,
                char_start,
            } => {
                if let Some(cs) = *char_start {
                    placed_spans.push(PlacedSpan {
                        x,
                        w: *advance,
                        char_start: cs,
                        char_end: cs + 1,
                        text: "\t".to_string(),
                        font: font.clone(),
                        size: *size,
                        bold: false,
                        italic: false,
                    });
                }
                // Líderes de tabulación (ej. `. . . .` en índices / TOC)
                if stop.leader != TabLeader::None && *advance > 8.0 {
                    let glyph = match stop.leader {
                        TabLeader::Dot => ".",
                        TabLeader::Hyphen => "-",
                        TabLeader::Underscore => "_",
                        TabLeader::None => "",
                    };
                    if !glyph.is_empty() {
                        let step = FontMetricsEngine::global()
                            .measure_text(font, false, false, *size, glyph)
                            .max(3.5)
                            * if stop.leader == TabLeader::Dot { 1.8 } else { 1.0 };
                        let count = ((*advance - 6.0) / step).floor().max(0.0) as usize;
                        if count > 0 {
                            let sep = if stop.leader == TabLeader::Dot { " " } else { "" };
                            let mut leader_str = String::with_capacity(count * 2);
                            for idx in 0..count {
                                if idx > 0 && !sep.is_empty() {
                                    leader_str.push_str(sep);
                                }
                                leader_str.push_str(glyph);
                            }
                            out.push(DisplayItem::Text {
                                x: x + 3.0,
                                y: baseline_y,
                                text: leader_str,
                                font: font.clone(),
                                size: *size,
                                bold: false,
                                italic: false,
                                underline: false,
                                color: color.clone(),
                                max_w: Some((*advance - 6.0).max(4.0)),
                            });
                        }
                    }
                }
                x += *advance;
            }
            LinePiece::InlineDrawing { obj, width, height } => {
                let r = Rect {
                    x,
                    y: y_top + (line.height - *height).max(0.0) * 0.5,
                    w: *width,
                    h: *height,
                };
                emit_drawing(obj, r, default_tab, field_ctx, out, None);
                x += *width;
            }
        }
        i += 1;
    }

    PlacedLine {
        y: y_top,
        height: line.height,
        start_x,
        spans: placed_spans,
    }
}

/// Emite el sombreado (`w:shd`) y bordes (`w:pBdr`) de un párrafo para un bloque de líneas.
pub fn emit_paragraph_decorations(
    p: &Paragraph,
    col_x: f32,
    y_start: f32,
    y_end: f32,
    avail_w: f32,
    out: &mut Vec<DisplayItem>,
) {
    let bx = col_x + p.indent_left.min(p.indent_left + p.indent_first_line).max(0.0);
    let bw = (avail_w - (bx - col_x) - p.indent_right).max(16.0);
    let bh = (y_end - y_start).max(1.0);

    if let Some(ref bg) = p.shading {
        out.push(DisplayItem::Rect {
            x: bx,
            y: y_start,
            w: bw,
            h: bh,
            rx: 0.0,
            fill: Some(PaintFill::Solid {
                color: bg.clone(),
                opacity: 1.0,
            }),
            stroke: None,
            transform: None,
        });
    }
    if let Some(ref b) = p.borders.top {
        out.push(DisplayItem::Line {
            x1: bx,
            y1: y_start,
            x2: bx + bw,
            y2: y_start,
            color: b.color.clone(),
            width: b.width,
            dash: if b.dashed { Some("5 3".to_string()) } else { None },
        });
    }
    if let Some(ref b) = p.borders.bottom {
        out.push(DisplayItem::Line {
            x1: bx,
            y1: y_end,
            x2: bx + bw,
            y2: y_end,
            color: b.color.clone(),
            width: b.width,
            dash: if b.dashed { Some("5 3".to_string()) } else { None },
        });
    }
    if let Some(ref b) = p.borders.left {
        out.push(DisplayItem::Line {
            x1: bx,
            y1: y_start,
            x2: bx,
            y2: y_end,
            color: b.color.clone(),
            width: b.width,
            dash: if b.dashed { Some("5 3".to_string()) } else { None },
        });
    }
    if let Some(ref b) = p.borders.right {
        out.push(DisplayItem::Line {
            x1: bx + bw,
            y1: y_start,
            x2: bx + bw,
            y2: y_end,
            color: b.color.clone(),
            width: b.width,
            dash: if b.dashed { Some("5 3".to_string()) } else { None },
        });
    }
}

/// Maqueta un párrafo dentro de una caja acotada (celda de tabla, cuadro de texto, encabezado/pie)
/// y devuelve la altura total consumida.
#[allow(clippy::too_many_arguments)]
pub fn layout_paragraph_box_with_lines(
    p: &Paragraph,
    box_x: f32,
    box_y: f32,
    box_w: f32,
    default_tab: f32,
    field_ctx: PageFieldCtx,
    counters: &mut HashMap<(String, usize), usize>,
    out: &mut Vec<DisplayItem>,
) -> (f32, Vec<PlacedLine>) {
    let lines = build_paragraph_lines(p, box_w, default_tab, field_ctx, counters);
    let y_start = box_y + p.space_before;
    let total_lines_h: f32 = lines.iter().map(|l| l.height).sum();
    let y_end = y_start + total_lines_h;

    emit_paragraph_decorations(p, box_x, y_start, y_end, box_w, out);

    let mut placed = Vec::with_capacity(lines.len());
    let mut y = y_start;
    for line in &lines {
        placed.push(emit_built_line(p, line, box_x, y, box_w, default_tab, field_ctx, out));
        y += line.height;
    }

    (p.space_before + total_lines_h + p.space_after, placed)
}

#[allow(clippy::too_many_arguments)]
pub fn layout_paragraph_box(
    p: &Paragraph,
    box_x: f32,
    box_y: f32,
    box_w: f32,
    default_tab: f32,
    field_ctx: PageFieldCtx,
    counters: &mut HashMap<(String, usize), usize>,
    out: &mut Vec<DisplayItem>,
) -> f32 {
    layout_paragraph_box_with_lines(p, box_x, box_y, box_w, default_tab, field_ctx, counters, out).0
}
