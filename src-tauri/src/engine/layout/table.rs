use std::collections::HashMap;

use crate::engine::fonts::FontMetricsEngine;
use crate::engine::geom::Rect;
use crate::engine::model::{
    Block, BorderSide, DisplayItem, EditableRegion, FieldKind, InlineItem, PaintFill, Paragraph,
    PlacedLine, RegionKind, Table, TableCell, TableRow, TextAlign, VAlign, VMerge,
};
use crate::engine::layout::drawing::shift_item_y;
use crate::engine::layout::para::{layout_paragraph_box_with_lines, PageFieldCtx};

/// Fila de tabla ya medida y lista para colocarse en una página (modelo inspirado en `wordcraft/crates/layout/src/table.rs`).
pub struct MeasuredRow {
    pub height: f32,
    pub is_header: bool,
    pub items: Vec<DisplayItem>,
    pub regions: Vec<EditableRegion>,
}

pub fn align_to_str(a: TextAlign) -> String {
    match a {
        TextAlign::Left => "left",
        TextAlign::Center => "center",
        TextAlign::Right => "right",
        TextAlign::Justify => "justify",
    }
    .to_string()
}

pub fn valign_to_str(v: VAlign) -> String {
    match v {
        VAlign::Top => "top",
        VAlign::Center => "center",
        VAlign::Bottom => "bottom",
    }
    .to_string()
}

/// Extrae el texto plano completo de un párrafo (con campos PAGE/NUMPAGES resueltos).
pub fn extract_paragraph_plain_text(p: &Paragraph, field_ctx: PageFieldCtx) -> String {
    let mut s = String::new();
    for item in &p.inlines {
        match item {
            InlineItem::Text(r) => s.push_str(&r.text),
            InlineItem::Tab { .. } => s.push('\t'),
            InlineItem::LineBreak => s.push('\n'),
            InlineItem::Field { kind, .. } => match kind {
                FieldKind::Page => s.push_str(&field_ctx.page_num.to_string()),
                FieldKind::NumPages => s.push_str(&field_ctx.num_pages.to_string()),
            },
            _ => {}
        }
    }
    s
}

/// Extrae el estilo tipográfico exacto de un solo párrafo.
pub fn extract_paragraph_style(
    p: &Paragraph,
    field_ctx: PageFieldCtx,
) -> (String, String, f32, bool, bool, String, f32, String) {
    let fonts = FontMetricsEngine::global();
    let text = extract_paragraph_plain_text(p, field_ctx);
    let align = align_to_str(p.align);
    let line_height = p.line_multiple.clamp(1.0, 2.2);
    let mut font = fonts.resolved_family(&p.default_font, false, false);
    let mut size = p.default_font_size;
    let mut bold = false;
    let mut italic = false;
    let mut color = "#000000".to_string();
    if let Some(r) = p.inlines.iter().find_map(|i| match i {
        InlineItem::Text(run) => Some(run),
        _ => None,
    }) {
        font = fonts.resolved_family(&r.font, r.bold, r.italic);
        size = r.size;
        bold = r.bold;
        italic = r.italic;
        color = r.color.clone();
    }
    (align, font, size, bold, italic, color, line_height, text)
}

/// Extrae el estilo tipográfico representativo de un conjunto de bloques (celda / caja / H-F).
pub fn extract_blocks_style(
    blocks: &[Block],
    field_ctx: PageFieldCtx,
) -> (String, String, f32, bool, bool, String, f32, String) {
    let fonts = FontMetricsEngine::global();
    let mut lines: Vec<String> = Vec::new();
    let mut font = "Arial".to_string();
    let mut size = 14.0f32;
    let mut bold = false;
    let mut italic = false;
    let mut color = "#000000".to_string();
    let mut align = TextAlign::Left;
    let mut line_height = 1.2f32;
    let mut found_style = false;

    for blk in blocks {
        if let Block::Paragraph(p) = blk {
            lines.push(extract_paragraph_plain_text(p, field_ctx));
            if !found_style {
                align = p.align;
                line_height = p.line_multiple.clamp(1.0, 2.2);
                font = fonts.resolved_family(&p.default_font, false, false);
                size = p.default_font_size;
                if let Some(r) = p.inlines.iter().find_map(|i| match i {
                    InlineItem::Text(run) => Some(run),
                    _ => None,
                }) {
                    font = fonts.resolved_family(&r.font, r.bold, r.italic);
                    size = r.size;
                    bold = r.bold;
                    italic = r.italic;
                    color = r.color.clone();
                }
                found_style = true;
            }
        }
    }

    (
        align_to_str(align),
        font,
        size,
        bold,
        italic,
        color,
        line_height,
        lines.join("\n"),
    )
}

/// Calcula los anchos finales de cada columna de la grilla de la tabla.
fn resolve_grid_widths(tbl: &Table, col_w: f32) -> Vec<f32> {
    let max_cols = tbl
        .rows
        .iter()
        .map(|r| r.cells.iter().map(|c| c.grid_span).sum::<usize>())
        .max()
        .unwrap_or(1)
        .max(1);

    let mut cols: Vec<f32> = if !tbl.grid_cols.is_empty() {
        tbl.grid_cols.clone()
    } else if let Some(first) = tbl.rows.first() {
        let mut w = Vec::new();
        for c in &first.cells {
            let cw = c.width.unwrap_or(col_w / max_cols as f32);
            let each = cw / c.grid_span.max(1) as f32;
            for _ in 0..c.grid_span.max(1) {
                w.push(each);
            }
        }
        w
    } else {
        vec![col_w / max_cols as f32; max_cols]
    };

    while cols.len() < max_cols {
        cols.push(col_w / max_cols as f32);
    }

    let total: f32 = cols.iter().sum();
    // Determinar el ancho objetivo respetando simétricamente márgenes izquierdo y derecho (como Word / WordCraft)
    let target_w = if let Some(pct) = tbl.preferred_width_pct {
        (col_w * pct).clamp(60.0, col_w)
    } else if let Some(px) = tbl.preferred_width_px {
        px.min(col_w).max(60.0)
    } else if total > col_w + 1.0 || (total > col_w * 0.82 && total < col_w) {
        col_w
    } else {
        total
    };

    if total > 0.0 && (total - target_w).abs() > 1.0 {
        let scale = target_w / total;
        for w in &mut cols {
            *w *= scale;
        }
    }
    cols
}

/// Mide todas las filas de una tabla, resolviendo `gridSpan`, `vMerge`, `vAlign`,
/// márgenes de celda (`tcMar`), sombreado, bordes heredados y regiones editables por celda.
pub fn measure_table_rows(
    tbl: &Table,
    table_id: usize,
    col_x: f32,
    col_w: f32,
    default_tab: f32,
    field_ctx: PageFieldCtx,
) -> Vec<MeasuredRow> {
    if tbl.rows.is_empty() {
        return Vec::new();
    }

    let grid = resolve_grid_widths(tbl, col_w);
    let total_w: f32 = grid.iter().sum();

    let table_x = col_x
        + match tbl.align {
            TextAlign::Left | TextAlign::Justify => tbl.indent_x,
            TextAlign::Center => ((col_w - total_w) * 0.5).max(0.0),
            TextAlign::Right => (col_w - total_w).max(0.0),
        };

    // Precalcular cuántos renglones abarca cada celda con `vMerge = Restart`
    let row_count = tbl.rows.len();
    let mut cell_col_starts: Vec<Vec<usize>> = Vec::with_capacity(row_count);
    for row in &tbl.rows {
        let mut starts = Vec::with_capacity(row.cells.len());
        let mut cidx = 0usize;
        for cell in &row.cells {
            starts.push(cidx);
            cidx += cell.grid_span.max(1);
        }
        cell_col_starts.push(starts);
    }

    // Paso 1: Medir contenido de cada celda y calcular altura de cada fila
    struct ParaRegionBuf {
        blk_idx: usize,
        y: f32,
        h: f32,
        style: (String, String, f32, bool, bool, String, f32, String),
        placed_lines: Vec<PlacedLine>,
    }

    struct CellRenderBuf {
        x: f32,
        w: f32,
        content_h: f32,
        top_pad: f32,
        bottom_pad: f32,
        v_align: VAlign,
        col_start: usize,
        items: Vec<DisplayItem>,
        para_regions: Vec<ParaRegionBuf>,
    }

    let mut row_heights: Vec<f32> = Vec::with_capacity(row_count);
    let mut row_cells: Vec<Vec<CellRenderBuf>> = Vec::with_capacity(row_count);

    for (r_idx, row) in tbl.rows.iter().enumerate() {
        let mut max_h = row.min_height.max(18.0);
        let mut bufs = Vec::with_capacity(row.cells.len());

        for (c_idx, cell) in row.cells.iter().enumerate() {
            let col_start = cell_col_starts[r_idx][c_idx];
            let span = cell.grid_span.max(1);
            let cx_off: f32 = grid.iter().take(col_start).sum();
            let cw: f32 = grid
                .iter()
                .skip(col_start)
                .take(span)
                .sum::<f32>()
                .max(cell.width.unwrap_or(20.0));

            let mar = cell.margins.unwrap_or(tbl.default_margins);
            let inner_w = (cw - mar.left - mar.right).max(12.0);
            let mut items = Vec::new();
            let mut para_regions = Vec::new();
            let mut content_h = 0.0f32;

            if cell.v_merge != VMerge::Continue {
                let mut counters = HashMap::new();
                for (blk_idx, blk) in cell.blocks.iter().enumerate() {
                    match blk {
                        Block::Paragraph(p) => {
                            let para_y = content_h;
                            let (h, placed_lines) = layout_paragraph_box_with_lines(
                                p,
                                table_x + cx_off + mar.left,
                                content_h,
                                inner_w,
                                default_tab,
                                field_ctx,
                                &mut counters,
                                &mut items,
                            );
                            para_regions.push(ParaRegionBuf {
                                blk_idx,
                                y: para_y,
                                h: h.max(p.default_font_size * 1.15),
                                style: extract_paragraph_style(p, field_ctx),
                                placed_lines,
                            });
                            content_h += h;
                        }
                        Block::Table(nested) => {
                            let sub_rows = measure_table_rows(
                                nested,
                                table_id * 100 + r_idx + 1,
                                table_x + cx_off + mar.left,
                                inner_w,
                                default_tab,
                                field_ctx,
                            );
                            for mut sr in sub_rows {
                                for it in &mut sr.items {
                                    shift_item_y(it, content_h);
                                }
                                items.extend(sr.items);
                                content_h += sr.height;
                            }
                        }
                    }
                }
            }

            let cell_total_h = content_h + mar.top + mar.bottom;
            if !row.exact_height && cell.v_merge == VMerge::None {
                max_h = max_h.max(cell_total_h);
            }

            bufs.push(CellRenderBuf {
                x: table_x + cx_off,
                w: cw,
                content_h,
                top_pad: mar.top,
                bottom_pad: mar.bottom,
                v_align: cell.v_align,
                col_start,
                items,
                para_regions,
            });
        }

        row_heights.push(max_h);
        row_cells.push(bufs);
    }

    // Paso 2: Emitir cada fila con fondo, bordes, alineación vertical (`vAlign`) y región editable por celda
    let mut measured = Vec::with_capacity(row_count);
    for r_idx in 0..row_count {
        let rh = row_heights[r_idx];
        let row = &tbl.rows[r_idx];
        let mut out = Vec::new();
        let mut row_regions = Vec::new();

        for (c_idx, buf) in row_cells[r_idx].iter().enumerate() {
            let cell = &row.cells[c_idx];
            let mar = cell.margins.unwrap_or(tbl.default_margins);

            // Calcular si esta celda continúa hacia abajo (`vMerge`)
            let continues_down = r_idx + 1 < row_count
                && find_cell_at_col(&tbl.rows[r_idx + 1], &cell_col_starts[r_idx + 1], buf.col_start)
                    .is_some_and(|next_c| next_c.v_merge == VMerge::Continue);

            // Altura combinada si es un `vMerge::Restart`
            let mut span_h = rh;
            if cell.v_merge == VMerge::Restart {
                let mut k = r_idx + 1;
                while k < row_count {
                    if find_cell_at_col(&tbl.rows[k], &cell_col_starts[k], buf.col_start)
                        .is_some_and(|nc| nc.v_merge == VMerge::Continue)
                    {
                        span_h += row_heights[k];
                        k += 1;
                    } else {
                        break;
                    }
                }
            }

            // Fondo de la celda
            if let Some(ref bg) = cell.shading {
                out.push(DisplayItem::Rect {
                    x: buf.x,
                    y: 0.0,
                    w: buf.w,
                    h: rh,
                    rx: 0.0,
                    fill: Some(PaintFill::Solid {
                        color: bg.clone(),
                        opacity: 1.0,
                    }),
                    stroke: None,
                    transform: None,
                });
            }

            // Contenido con alineación vertical (`vAlign`) y región editable unificada (incluso en celdas vacías)
            if cell.v_merge != VMerge::Continue {
                let avail_h = (span_h - buf.top_pad - buf.bottom_pad).max(0.0);
                let dy = buf.top_pad
                    + match buf.v_align {
                        VAlign::Top => 0.0,
                        VAlign::Center => ((avail_h - buf.content_h) * 0.5).max(0.0),
                        VAlign::Bottom => (avail_h - buf.content_h).max(0.0),
                    };
                for it in &buf.items {
                    let mut cloned = it.clone();
                    shift_item_y(&mut cloned, dy);
                    out.push(cloned);
                }

                // Emitir regiones editables por párrafo dentro de la celda (preservando tipografía individual y tablas anidadas)
                let cell_rect = Some(Rect::new(buf.x, 0.0, buf.w, span_h));
                if !buf.para_regions.is_empty() {
                    for pr in &buf.para_regions {
                        let (align, font, size, bold, italic, color, line_height, text) =
                            pr.style.clone();
                        let shifted_lines: Vec<PlacedLine> = pr
                            .placed_lines
                            .iter()
                            .cloned()
                            .map(|mut ln| {
                                ln.y += dy;
                                ln
                            })
                            .collect();
                        row_regions.push(EditableRegion {
                            id: format!("tbl_{}_r{}_c{}_p{}", table_id, r_idx, c_idx, pr.blk_idx),
                            kind: RegionKind::TableCell,
                            x: buf.x,
                            y: dy + pr.y,
                            w: buf.w,
                            h: pr.h,
                            pad_top: 0.0,
                            pad_right: mar.right,
                            pad_bottom: 0.0,
                            pad_left: mar.left,
                            v_align: "top".to_string(),
                            align,
                            font,
                            size,
                            bold,
                            italic,
                            color,
                            line_height,
                            text,
                            table_id: Some(table_id),
                            section_idx: None,
                            block_idx: None,
                            row_idx: Some(r_idx),
                            col_idx: Some(c_idx),
                            para_idx: Some(pr.blk_idx),
                            cell_rect,
                            lines: shifted_lines,
                        });
                    }
                } else {
                    let (align, font, size, bold, italic, color, line_height, text) =
                        extract_blocks_style(&cell.blocks, field_ctx);
                    row_regions.push(EditableRegion {
                        id: format!("tbl_{}_r{}_c{}_p0", table_id, r_idx, c_idx),
                        kind: RegionKind::TableCell,
                        x: buf.x,
                        y: 0.0,
                        w: buf.w,
                        h: span_h,
                        pad_top: mar.top,
                        pad_right: mar.right,
                        pad_bottom: mar.bottom,
                        pad_left: mar.left,
                        v_align: valign_to_str(buf.v_align),
                        align,
                        font,
                        size,
                        bold,
                        italic,
                        color,
                        line_height,
                        text,
                        table_id: Some(table_id),
                        section_idx: None,
                        block_idx: None,
                        row_idx: Some(r_idx),
                        col_idx: Some(c_idx),
                        para_idx: Some(0),
                        cell_rect,
                        lines: Vec::new(),
                    });
                }
            }

            // Bordes de celda (prioridad: tcBorders > tblBorders)
            let is_first_row = r_idx == 0;
            let is_last_row = r_idx + 1 == row_count;
            let is_first_col = c_idx == 0;
            let is_last_col = c_idx + 1 == row.cells.len();

            let top_b = if cell.v_merge == VMerge::Continue {
                None
            } else {
                cell.borders.top.as_ref().or_else(|| {
                    if is_first_row {
                        tbl.borders.top.as_ref()
                    } else {
                        tbl.borders.inside_h.as_ref()
                    }
                })
            };
            let bot_b = if continues_down {
                None
            } else {
                cell.borders.bottom.as_ref().or_else(|| {
                    if is_last_row {
                        tbl.borders.bottom.as_ref()
                    } else {
                        tbl.borders.inside_h.as_ref()
                    }
                })
            };
            let left_b = cell.borders.left.as_ref().or_else(|| {
                if is_first_col {
                    tbl.borders.left.as_ref()
                } else {
                    tbl.borders.inside_v.as_ref()
                }
            });
            let right_b = cell.borders.right.as_ref().or_else(|| {
                if is_last_col {
                    tbl.borders.right.as_ref()
                } else {
                    tbl.borders.inside_v.as_ref()
                }
            });

            emit_border_line(top_b, buf.x, 0.0, buf.x + buf.w, 0.0, &mut out);
            emit_border_line(bot_b, buf.x, rh, buf.x + buf.w, rh, &mut out);
            emit_border_line(left_b, buf.x, 0.0, buf.x, rh, &mut out);
            emit_border_line(right_b, buf.x + buf.w, 0.0, buf.x + buf.w, rh, &mut out);
        }

        measured.push(MeasuredRow {
            height: rh,
            is_header: row.is_header,
            items: out,
            regions: row_regions,
        });
    }

    measured
}

fn find_cell_at_col<'a>(
    row: &'a TableRow,
    col_starts: &[usize],
    target_col: usize,
) -> Option<&'a TableCell> {
    for (idx, &start) in col_starts.iter().enumerate() {
        if start == target_col {
            return row.cells.get(idx);
        }
    }
    None
}

fn emit_border_line(
    side: Option<&BorderSide>,
    x1: f32,
    y1: f32,
    x2: f32,
    y2: f32,
    out: &mut Vec<DisplayItem>,
) {
    if let Some(b) = side {
        out.push(DisplayItem::Line {
            x1,
            y1,
            x2,
            y2,
            color: b.color.clone(),
            width: b.width,
            dash: if b.dashed {
                Some("5 3".to_string())
            } else {
                None
            },
        });
    }
}
