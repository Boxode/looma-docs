pub mod drawing;
pub mod para;
pub mod table;

use std::collections::HashMap;

use crate::engine::fonts::FontMetricsEngine;
use crate::engine::geom::{compute_float_rect, PageFrame, Rect, WrapMode};
use crate::engine::model::{
    Block, DisplayItem, DisplayPage, EditableRegion, InlineItem, LoomaDoc, NativeLayoutResult,
    PlacedLine, ProofMark, RegionKind, Section,
};
use drawing::{emit_drawing, shift_item_y};
use para::{
    build_paragraph_lines, emit_built_line, emit_paragraph_decorations, layout_paragraph_box,
    PageFieldCtx,
};
use table::{
    align_to_str, extract_blocks_style, extract_paragraph_plain_text, measure_table_rows,
    MeasuredRow,
};

#[derive(Debug, Clone)]
struct ExclusionZone {
    rect: Rect,
    wrap: WrapMode,
}

struct PageMeta {
    section_idx: usize,
    is_first_in_section: bool,
    page: DisplayPage,
}

/// Motor de maquetación 2D completo de Looma Docs (inspirado en WordCraft):
/// - Paginación real por sección con soporte multicolumna (`w:cols`) y saltos de columna/página
/// - Encabezados y pies de página (`titlePg`, `evenAndOddHeaders`, link-to-previous) con `PAGE`/`NUMPAGES`
/// - Capas `behind` / `content` / `front` y anclajes flotantes con zonas de exclusión
/// - Tablas con fusiones (`gridSpan`, `vMerge`), `vAlign` y repetición de filas `tblHeader`
pub fn layout_document(doc: &LoomaDoc) -> NativeLayoutResult {
    let mut page_metas: Vec<PageMeta> = Vec::new();
    let mut list_counters: HashMap<(String, usize), usize> = HashMap::new();
    let mut next_table_id: usize = 1;

    for (sect_idx, sect) in doc.sections.iter().enumerate() {
        let frame = PageFrame {
            width: sect.page_width,
            height: sect.page_height,
            margin_left: sect.margin_left,
            margin_right: sect.margin_right,
            margin_top: sect.margin_top,
            margin_bottom: sect.margin_bottom,
        };
        let hdr_zone_y = frame.margin_top.max(44.0);
        let ftr_zone_y = (frame.height - frame.margin_bottom.max(44.0)).max(frame.height * 0.65);

        let columns = compute_section_columns(sect, &frame);
        let col_count = columns.len().max(1);
        let max_y = frame.content_bottom();

        let make_page = |idx: usize| DisplayPage {
            page_index: idx,
            width: frame.width,
            height: frame.height,
            margin_top: frame.margin_top,
            margin_right: frame.margin_right,
            margin_bottom: frame.margin_bottom,
            margin_left: frame.margin_left,
            header_zone_y: hdr_zone_y,
            footer_zone_y: ftr_zone_y,
            behind: Vec::new(),
            content: Vec::new(),
            front: Vec::new(),
            regions: Vec::new(),
            proof_marks: Vec::new(),
        };

        let mut cur_page = make_page(page_metas.len());
        let mut is_first_in_section = true;
        let mut exclusions: Vec<ExclusionZone> = Vec::new();
        let mut cur_col_idx = 0usize;
        let mut cursor_y = frame.margin_top;

        let advance_column_or_page = |cur_col_idx: &mut usize,
                                      cursor_y: &mut f32,
                                      cur_page: &mut DisplayPage,
                                      page_metas: &mut Vec<PageMeta>,
                                      exclusions: &mut Vec<ExclusionZone>,
                                      is_first_in_section: &mut bool| {
            if *cur_col_idx + 1 < col_count {
                *cur_col_idx += 1;
                *cursor_y = frame.margin_top;
            } else {
                let finished = std::mem::replace(cur_page, make_page(page_metas.len() + 1));
                page_metas.push(PageMeta {
                    section_idx: sect_idx,
                    is_first_in_section: *is_first_in_section,
                    page: finished,
                });
                *is_first_in_section = false;
                exclusions.clear();
                *cur_col_idx = 0;
                *cursor_y = frame.margin_top;
            }
        };

        let force_new_page = |cur_col_idx: &mut usize,
                              cursor_y: &mut f32,
                              cur_page: &mut DisplayPage,
                              page_metas: &mut Vec<PageMeta>,
                              exclusions: &mut Vec<ExclusionZone>,
                              is_first_in_section: &mut bool| {
            let finished = std::mem::replace(cur_page, make_page(page_metas.len() + 1));
            page_metas.push(PageMeta {
                section_idx: sect_idx,
                is_first_in_section: *is_first_in_section,
                page: finished,
            });
            *is_first_in_section = false;
            exclusions.clear();
            *cur_col_idx = 0;
            *cursor_y = frame.margin_top;
        };

        for (block_idx, block) in sect.blocks.iter().enumerate() {
            let field_ctx = PageFieldCtx {
                page_num: page_metas.len() + 1,
                num_pages: 1, // Se sustituye en el paso de encabezados/pies
            };

            match block {
                Block::Paragraph(p) => {
                    if p.page_break_before && cursor_y > frame.margin_top + 1.0 {
                        force_new_page(
                            &mut cur_col_idx,
                            &mut cursor_y,
                            &mut cur_page,
                            &mut page_metas,
                            &mut exclusions,
                            &mut is_first_in_section,
                        );
                    }

                    let has_page_break = p
                        .inlines
                        .iter()
                        .any(|i| matches!(i, InlineItem::PageBreak));
                    let has_col_break = p
                        .inlines
                        .iter()
                        .any(|i| matches!(i, InlineItem::ColumnBreak));

                    let (col_x, col_w) = columns[cur_col_idx];
                    let col_rect = Rect {
                        x: col_x,
                        y: frame.margin_top,
                        w: col_w,
                        h: frame.content_height(),
                    };

                    // 1. Colocar flotantes anclados a este párrafo
                    for fl in &p.floats {
                        if let Some(ref fspec) = fl.float {
                            let r = compute_float_rect(
                                frame,
                                col_rect,
                                cursor_y,
                                fl.width,
                                fl.height,
                                fspec,
                            );
                            let layer = if fspec.behind_doc {
                                &mut cur_page.behind
                            } else {
                                &mut cur_page.front
                            };
                            emit_drawing(
                                fl,
                                r,
                                doc.default_tab_stop,
                                field_ctx,
                                layer,
                                Some(&mut cur_page.regions),
                            );

                            if fspec.wrap != WrapMode::None {
                                exclusions.push(ExclusionZone {
                                    rect: Rect {
                                        x: r.x - fspec.dist_l,
                                        y: r.y - fspec.dist_t,
                                        w: r.w + fspec.dist_l + fspec.dist_r,
                                        h: r.h + fspec.dist_t + fspec.dist_b,
                                    },
                                    wrap: fspec.wrap,
                                });
                            }
                        }
                    }

                    // 2. Saltos explícitos de página o columna
                    if has_page_break {
                        force_new_page(
                            &mut cur_col_idx,
                            &mut cursor_y,
                            &mut cur_page,
                            &mut page_metas,
                            &mut exclusions,
                            &mut is_first_in_section,
                        );
                        if p.inlines.len() == 1 {
                            continue;
                        }
                    } else if has_col_break {
                        advance_column_or_page(
                            &mut cur_col_idx,
                            &mut cursor_y,
                            &mut cur_page,
                            &mut page_metas,
                            &mut exclusions,
                            &mut is_first_in_section,
                        );
                        if p.inlines.len() == 1 {
                            continue;
                        }
                    }

                    // 3. Espacio antes del párrafo (colapsado al inicio de columna/página)
                    if cursor_y > frame.margin_top + 0.5 {
                        cursor_y += p.space_before;
                    }

                    // 4. Construir líneas con métricas reales de fuentes
                    let (mut cur_col_x, mut cur_col_w) = columns[cur_col_idx];
                    let lines = build_paragraph_lines(
                        p,
                        cur_col_w,
                        doc.default_tab_stop,
                        field_ctx,
                        &mut list_counters,
                    );

                    // `keepLines` / `keepNext`: si todo el párrafo cabe en una columna nueva pero no en lo que resta
                    let total_para_h: f32 = lines.iter().map(|l| l.height).sum();
                    if (p.keep_lines || p.keep_next)
                        && cursor_y > frame.margin_top + 2.0
                        && cursor_y + total_para_h > max_y + 1.0
                        && total_para_h < frame.content_height() * 0.85
                    {
                        advance_column_or_page(
                            &mut cur_col_idx,
                            &mut cursor_y,
                            &mut cur_page,
                            &mut page_metas,
                            &mut exclusions,
                            &mut is_first_in_section,
                        );
                        let (nx, nw) = columns[cur_col_idx];
                        cur_col_x = nx;
                        cur_col_w = nw;
                    }

                    let mut seg_start_y = cursor_y;
                    let mut seg_items_start = cur_page.content.len();
                    let mut seg_lines: Vec<PlacedLine> = Vec::new();

                    let push_para_region = |page: &mut DisplayPage,
                                            col_x: f32,
                                            col_w: f32,
                                            y0: f32,
                                            y1: f32,
                                            placed: Vec<PlacedLine>| {
                        let plain = extract_paragraph_plain_text(p, field_ctx);
                        let fonts = FontMetricsEngine::global();
                        let first_run = p.inlines.iter().find_map(|i| match i {
                            InlineItem::Text(r) => Some(r),
                            _ => None,
                        });
                        let (font, size, bold, italic, color) = if let Some(r) = first_run {
                            (
                                fonts.resolved_family(&r.font, r.bold, r.italic),
                                r.size,
                                r.bold,
                                r.italic,
                                r.color.clone(),
                            )
                        } else {
                            (
                                fonts.resolved_family(&p.default_font, false, false),
                                p.default_font_size,
                                false,
                                false,
                                "#000000".to_string(),
                            )
                        };
                        let rx = col_x + p.indent_left.min(p.indent_left + p.indent_first_line).max(0.0);
                        let rw = (col_w - (rx - col_x) - p.indent_right).max(24.0);
                        let reg_idx = page.regions.len();
                        page.regions.push(EditableRegion {
                            id: format!("p_{}_{}", page.page_index, reg_idx),
                            kind: RegionKind::Paragraph,
                            x: rx,
                            y: y0,
                            w: rw,
                            h: (y1 - y0).max(size * 1.2),
                            pad_top: 0.0,
                            pad_right: 0.0,
                            pad_bottom: 0.0,
                            pad_left: 0.0,
                            v_align: "top".to_string(),
                            align: align_to_str(p.align),
                            font,
                            size,
                            bold,
                            italic,
                            color,
                            line_height: p.line_multiple.clamp(1.0, 2.2),
                            text: plain,
                            table_id: None,
                            section_idx: Some(sect_idx),
                            block_idx: Some(block_idx),
                            row_idx: None,
                            col_idx: None,
                            para_idx: None,
                            cell_rect: None,
                            lines: placed,
                        });
                    };

                    for line in &lines {
                        // Evitar zonas de exclusión `WrapMode::TopAndBottom`
                        for ex in &exclusions {
                            if ex.wrap == WrapMode::TopAndBottom
                                && cursor_y < ex.rect.bottom()
                                && cursor_y + line.height > ex.rect.y
                                && cur_col_x < ex.rect.right()
                                && cur_col_x + cur_col_w > ex.rect.x
                            {
                                cursor_y = ex.rect.bottom() + 2.0;
                            }
                        }

                        if cursor_y + line.height > max_y + 1.0 && cursor_y > frame.margin_top + 2.0 {
                            // Cerrar sombreado/bordes y emitir región del segmento antes de saltar de página
                            if cursor_y > seg_start_y {
                                let mut decs = Vec::new();
                                emit_paragraph_decorations(
                                    p,
                                    cur_col_x,
                                    seg_start_y,
                                    cursor_y,
                                    cur_col_w,
                                    &mut decs,
                                );
                                if !decs.is_empty() {
                                    cur_page.content.splice(seg_items_start..seg_items_start, decs);
                                }
                                push_para_region(
                                    &mut cur_page,
                                    cur_col_x,
                                    cur_col_w,
                                    seg_start_y,
                                    cursor_y,
                                    std::mem::take(&mut seg_lines),
                                );
                            }

                            advance_column_or_page(
                                &mut cur_col_idx,
                                &mut cursor_y,
                                &mut cur_page,
                                &mut page_metas,
                                &mut exclusions,
                                &mut is_first_in_section,
                            );
                            let (nx, nw) = columns[cur_col_idx];
                            cur_col_x = nx;
                            cur_col_w = nw;
                            seg_start_y = cursor_y;
                            seg_items_start = cur_page.content.len();
                        }

                        // Ajuste horizontal por `WrapMode::Square`
                        let mut line_x = cur_col_x;
                        let mut line_w = cur_col_w;
                        for ex in &exclusions {
                            if ex.wrap == WrapMode::Square
                                && cursor_y < ex.rect.bottom()
                                && cursor_y + line.height > ex.rect.y
                                && line_x < ex.rect.right()
                                && line_x + line_w > ex.rect.x
                            {
                                let left_space = (ex.rect.x - line_x).max(0.0);
                                let right_space = (line_x + line_w - ex.rect.right()).max(0.0);
                                if right_space > left_space && right_space > 40.0 {
                                    line_x = ex.rect.right();
                                    line_w = right_space;
                                } else if left_space > 40.0 {
                                    line_w = left_space;
                                }
                            }
                        }

                        let placed_ln = emit_built_line(
                            p,
                            line,
                            line_x,
                            cursor_y,
                            line_w,
                            doc.default_tab_stop,
                            field_ctx,
                            &mut cur_page.content,
                        );
                        seg_lines.push(placed_ln);
                        cursor_y += line.height;
                    }

                    if cursor_y > seg_start_y {
                        let mut decs = Vec::new();
                        emit_paragraph_decorations(
                            p,
                            cur_col_x,
                            seg_start_y,
                            cursor_y,
                            cur_col_w,
                            &mut decs,
                        );
                        if !decs.is_empty() {
                            cur_page.content.splice(seg_items_start..seg_items_start, decs);
                        }
                        push_para_region(
                            &mut cur_page,
                            cur_col_x,
                            cur_col_w,
                            seg_start_y,
                            cursor_y,
                            seg_lines,
                        );
                    }

                    cursor_y += p.space_after;
                }
                Block::Table(tbl) => {
                    let (col_x, col_w) = columns[cur_col_idx];
                    let tid = next_table_id;
                    next_table_id += 1;
                    let measured_rows =
                        measure_table_rows(tbl, tid, col_x, col_w, doc.default_tab_stop, field_ctx);
                    let header_rows: Vec<&MeasuredRow> =
                        measured_rows.iter().take_while(|r| r.is_header).collect();

                    for row in &measured_rows {
                        if cursor_y + row.height > max_y + 1.0 && cursor_y > frame.margin_top + 4.0 {
                            advance_column_or_page(
                                &mut cur_col_idx,
                                &mut cursor_y,
                                &mut cur_page,
                                &mut page_metas,
                                &mut exclusions,
                                &mut is_first_in_section,
                            );
                            // Repetir encabezados de tabla (`w:tblHeader`) en la nueva página
                            if !row.is_header && !header_rows.is_empty() {
                                for hrow in &header_rows {
                                    for it in &hrow.items {
                                        let mut c = it.clone();
                                        shift_item_y(&mut c, cursor_y);
                                        cur_page.content.push(c);
                                    }
                                    cursor_y += hrow.height;
                                }
                            }
                        }

                        for it in &row.items {
                            let mut c = it.clone();
                            shift_item_y(&mut c, cursor_y);
                            cur_page.content.push(c);
                        }
                        for reg in &row.regions {
                            let mut r = reg.clone();
                            r.y += cursor_y;
                            if let Some(ref mut cr) = r.cell_rect {
                                cr.y += cursor_y;
                            }
                            for ln in &mut r.lines {
                                ln.y += cursor_y;
                            }
                            r.section_idx = Some(sect_idx);
                            r.block_idx = Some(block_idx);
                            cur_page.regions.push(r);
                        }
                        cursor_y += row.height;
                    }
                    cursor_y += 4.0;
                }
            }
        }

        page_metas.push(PageMeta {
            section_idx: sect_idx,
            is_first_in_section,
            page: cur_page,
        });
    }

    // Evitar páginas finales completamente vacías causadas por párrafos espaciadores sobrantes
    while page_metas.len() > 1 {
        let is_empty = page_metas
            .last()
            .map(|pm| {
                pm.page.behind.is_empty()
                    && pm.page.content.is_empty()
                    && pm.page.front.is_empty()
            })
            .unwrap_or(false);
        if is_empty {
            page_metas.pop();
        } else {
            break;
        }
    }

    // Paso 2: Renderizar encabezados y pies de página ahora que conocemos `total_pages` (para `NUMPAGES`)
    let total_pages = page_metas.len();
    let mut final_pages = Vec::with_capacity(total_pages);

    for (idx, mut pm) in page_metas.into_iter().enumerate() {
        pm.page.page_index = idx;
        let sect = &doc.sections[pm.section_idx];
        let page_num = idx + 1;
        let is_even = page_num % 2 == 0;
        let field_ctx = PageFieldCtx {
            page_num,
            num_pages: total_pages,
        };

        let header_blocks = if sect.title_pg && pm.is_first_in_section {
            sect.header_first.as_ref()
        } else if doc.even_odd_headers && is_even {
            sect.header_even.as_ref().or(sect.header_default.as_ref())
        } else {
            sect.header_default.as_ref()
        };

        let footer_blocks = if sect.title_pg && pm.is_first_in_section {
            sect.footer_first.as_ref()
        } else if doc.even_odd_headers && is_even {
            sect.footer_even.as_ref().or(sect.footer_default.as_ref())
        } else {
            sect.footer_default.as_ref()
        };

        let frame = PageFrame {
            width: sect.page_width,
            height: sect.page_height,
            margin_left: sect.margin_left,
            margin_right: sect.margin_right,
            margin_top: sect.margin_top,
            margin_bottom: sect.margin_bottom,
        };
        let cw = frame.content_width().max(60.0);

        if let Some(h_blocks) = header_blocks {
            layout_hf_blocks(
                h_blocks,
                pm.section_idx,
                frame,
                frame.margin_left,
                sect.header_dist,
                cw,
                doc.default_tab_stop,
                field_ctx,
                RegionKind::Header,
                &mut pm.page,
            );
        }

        if let Some(f_blocks) = footer_blocks {
            // Medir primero altura del pie para anclarlo encima de `page_height - footer_dist`
            let mut temp = Vec::new();
            let mut counters = HashMap::new();
            let mut fh = 0.0f32;
            for b in f_blocks {
                if let Block::Paragraph(p) = b {
                    fh += layout_paragraph_box(
                        p,
                        frame.margin_left,
                        fh,
                        cw,
                        doc.default_tab_stop,
                        field_ctx,
                        &mut counters,
                        &mut temp,
                    );
                }
            }
            let footer_y = (frame.height - sect.footer_dist - fh).max(frame.height * 0.65);
            layout_hf_blocks(
                f_blocks,
                pm.section_idx,
                frame,
                frame.margin_left,
                footer_y,
                cw,
                doc.default_tab_stop,
                field_ctx,
                RegionKind::Footer,
                &mut pm.page,
            );
        }

        // La revisión ortográfica ya NO se hace al maquetar: abrir el documento es instantáneo y
        // `EditorSession::proof_pages` revisa solo las páginas visibles, de forma incremental.
        final_pages.push(pm.page);
    }

    let paper_size = doc
        .sections
        .first()
        .map(|s| {
            if (s.page_width - 816.0).abs() < 20.0 && (s.page_height - 1056.0).abs() < 20.0 {
                "letter".to_string()
            } else {
                "a4".to_string()
            }
        })
        .unwrap_or_else(|| "a4".to_string());

    NativeLayoutResult {
        pages: final_pages,
        used_fonts: doc.used_fonts.clone(),
        word_count: doc.word_count,
        char_count: doc.char_count,
        paper_size,
    }
}

/// Calcula las coordenadas `(x, width)` de cada columna de una sección (`w:cols`).
fn compute_section_columns(sect: &Section, frame: &PageFrame) -> Vec<(f32, f32)> {
    let total_w = frame.content_width().max(80.0);
    if sect.columns_count <= 1 {
        return vec![(frame.margin_left, total_w)];
    }
    if !sect.column_widths.is_empty() {
        let mut out = Vec::with_capacity(sect.column_widths.len());
        let mut x = frame.margin_left;
        for &w in &sect.column_widths {
            out.push((x, w.max(40.0)));
            x += w + sect.columns_space;
        }
        return out;
    }
    let n = sect.columns_count;
    let gaps = sect.columns_space * (n - 1) as f32;
    let col_w = ((total_w - gaps) / n as f32).max(40.0);
    let mut out = Vec::with_capacity(n);
    for i in 0..n {
        out.push((frame.margin_left + i as f32 * (col_w + sect.columns_space), col_w));
    }
    out
}

#[allow(clippy::too_many_arguments)]
fn layout_hf_blocks(
    blocks: &[Block],
    section_idx: usize,
    frame: PageFrame,
    x: f32,
    start_y: f32,
    w: f32,
    default_tab: f32,
    field_ctx: PageFieldCtx,
    hf_kind: RegionKind,
    page: &mut DisplayPage,
) {
    let mut y = start_y;
    let mut counters = HashMap::new();
    let col_rect = Rect {
        x,
        y: start_y,
        w,
        h: frame.height - start_y,
    };
    for blk in blocks {
        match blk {
            Block::Paragraph(p) => {
                // Flotantes dentro de encabezados/pies (ej. marcas de agua, logos, marcos de página)
                for fl in &p.floats {
                    if let Some(ref fspec) = fl.float {
                        let r = compute_float_rect(frame, col_rect, y, fl.width, fl.height, fspec);
                        let layer = if fspec.behind_doc {
                            &mut page.behind
                        } else {
                            &mut page.front
                        };
                        emit_drawing(fl, r, default_tab, field_ctx, layer, None);
                    }
                }
                let h = layout_paragraph_box(
                    p,
                    x,
                    y,
                    w,
                    default_tab,
                    field_ctx,
                    &mut counters,
                    &mut page.content,
                );
                y += h;
            }
            Block::Table(tbl) => {
                let rows = measure_table_rows(tbl, 9000 + page.page_index, x, w, default_tab, field_ctx);
                for row in rows {
                    for mut it in row.items {
                        shift_item_y(&mut it, y);
                        page.content.push(it);
                    }
                    y += row.height;
                }
            }
        }
    }

    let (align, font, size, bold, italic, color, line_height, text) =
        extract_blocks_style(blocks, field_ctx);
    let prefix = if hf_kind == RegionKind::Header { "hdr" } else { "ftr" };
    page.regions.push(EditableRegion {
        id: format!("{}_{}", prefix, page.page_index),
        kind: hf_kind,
        x,
        y: start_y,
        w,
        h: (y - start_y).max(24.0),
        pad_top: 2.0,
        pad_right: 4.0,
        pad_bottom: 2.0,
        pad_left: 4.0,
        v_align: "center".to_string(),
        align,
        font,
        size,
        bold,
        italic,
        color,
        line_height,
        text,
        table_id: None,
        section_idx: Some(section_idx),
        block_idx: None,
        row_idx: None,
        col_idx: None,
        para_idx: None,
        cell_rect: None,
        lines: Vec::new(),
    });
}

/// Analiza los elementos de texto de una página en Rust y genera subrayados ondulados:
/// - Rojo (`"spelling"`): error ortográfico o palabra no reconocida en el diccionario.
/// - Azul (`"grammar"`): sugerencias de gramática, estilo o puntuación (repeticiones, espacios dobles, puntuación sin espacio, minúscula tras punto).
pub fn compute_page_proof_marks(page: &mut DisplayPage) {
    let fonts = FontMetricsEngine::global();
    crate::commands::spellcheck::begin_spellcheck_pass();
    let mut marks = Vec::new();

    for item in &page.content {
        if let DisplayItem::Text {
            x,
            y,
            text,
            font,
            size,
            bold,
            italic,
            ..
        } = item
        {
            if text.trim().is_empty() {
                continue;
            }
            let len = text.len();

            // A. Reglas de gramática, estilo y puntuación (subrayado AZUL)
            // A1. Espacios dobles consecutivos ("  ")
            if let Some(pos) = text.find("  ") {
                if pos > 0 && pos + 2 < len {
                    let prefix_w = fonts.measure_text(font, *bold, *italic, *size, &text[..pos]);
                    let span_w = fonts.measure_text(font, *bold, *italic, *size, "  ").max(8.0);
                    marks.push(ProofMark {
                        x: *x + prefix_w,
                        y: *y,
                        w: span_w,
                        h: *size,
                        kind: "grammar".to_string(),
                        word: "  ".to_string(),
                        suggestion: " ".to_string(),
                        reason: "Espacio doble innecesario entre palabras.".to_string(),
                    });
                }
            }

            // A2. Espacio antes de coma o punto (" ," / " .")
            for (bad, good, desc) in [
                (" ,", ",", "No debe haber espacio antes de la coma."),
                (" .", ".", "No debe haber espacio antes del punto."),
                (" ;", ";", "No debe haber espacio antes del punto y coma."),
            ] {
                if let Some(pos) = text.find(bad) {
                    let prefix_w = fonts.measure_text(font, *bold, *italic, *size, &text[..pos]);
                    let span_w = fonts.measure_text(font, *bold, *italic, *size, bad).max(8.0);
                    marks.push(ProofMark {
                        x: *x + prefix_w,
                        y: *y,
                        w: span_w,
                        h: *size,
                        kind: "grammar".to_string(),
                        word: bad.to_string(),
                        suggestion: good.to_string(),
                        reason: desc.to_string(),
                    });
                }
            }

            // B. Análisis palabra por palabra: ortografía (ROJO) + gramática (AZUL)
            let mut prev_word_lower: Option<String> = None;
            let mut after_sentence_dot = false;
            let mut byte_idx = 0usize;

            while byte_idx < len {
                let ch = text[byte_idx..].chars().next().unwrap();
                if !ch.is_alphabetic() {
                    if ch == '.' || ch == '!' || ch == '?' {
                        prev_word_lower = None;
                        // Verificar si sigue un espacio y luego una palabra en minúscula
                        let next_pos = byte_idx + ch.len_utf8();
                        after_sentence_dot = next_pos < len && text[next_pos..].starts_with(' ');
                    } else if ch == ',' || ch == ';' || ch == ':' || ch == '\n' {
                        prev_word_lower = None;
                        after_sentence_dot = false;
                        // A3. Falta de espacio tras coma o punto y coma antes de una letra (ej. "hola,mundo")
                        if ch == ',' || ch == ';' {
                            let next_pos = byte_idx + ch.len_utf8();
                            if let Some(next_ch) = text[next_pos..].chars().next() {
                                if next_ch.is_alphabetic() {
                                    let bad = &text[byte_idx..next_pos + next_ch.len_utf8()];
                                    let prefix_w = fonts.measure_text(font, *bold, *italic, *size, &text[..byte_idx]);
                                    let span_w = fonts.measure_text(font, *bold, *italic, *size, bad).max(8.0);
                                    marks.push(ProofMark {
                                        x: *x + prefix_w,
                                        y: *y,
                                        w: span_w,
                                        h: *size,
                                        kind: "grammar".to_string(),
                                        word: bad.to_string(),
                                        suggestion: format!("{} {}", ch, next_ch),
                                        reason: "Agrega un espacio después del signo de puntuación.".to_string(),
                                    });
                                }
                            }
                        }
                    }
                    byte_idx += ch.len_utf8();
                    continue;
                }
                let word_start = byte_idx;
                while byte_idx < len {
                    let c2 = text[byte_idx..].chars().next().unwrap();
                    if c2.is_alphabetic() || c2 == '\'' || c2 == '’' {
                        byte_idx += c2.len_utf8();
                    } else {
                        break;
                    }
                }
                let word_end = byte_idx;
                let word = &text[word_start..word_end];
                let lower = word.to_lowercase();

                // B1. Minúscula al iniciar oración tras punto seguido (subrayado AZUL)
                if after_sentence_dot {
                    after_sentence_dot = false;
                    if let Some(first_c) = word.chars().next() {
                        if first_c.is_lowercase() {
                            let mut chars = word.chars();
                            let cap = chars.next().unwrap().to_uppercase().to_string() + chars.as_str();
                            let prefix_w = fonts.measure_text(font, *bold, *italic, *size, &text[..word_start]);
                            let word_w = fonts.measure_text(font, *bold, *italic, *size, word);
                            marks.push(ProofMark {
                                x: *x + prefix_w,
                                y: *y,
                                w: word_w.max(6.0),
                                h: *size,
                                kind: "grammar".to_string(),
                                word: word.to_string(),
                                suggestion: cap,
                                reason: "La oración después de un punto debe comenzar con mayúscula.".to_string(),
                            });
                        }
                    }
                }

                // B2. Palabra repetida consecutivamente (subrayado AZUL)
                if prev_word_lower.as_deref() == Some(lower.as_str()) && word.chars().count() >= 2 {
                    let prefix_w = fonts.measure_text(font, *bold, *italic, *size, &text[..word_start]);
                    let word_w = fonts.measure_text(font, *bold, *italic, *size, word);
                    marks.push(ProofMark {
                        x: *x + prefix_w,
                        y: *y,
                        w: word_w.max(6.0),
                        h: *size,
                        kind: "grammar".to_string(),
                        word: format!("{} {}", word, word),
                        suggestion: word.to_string(),
                        reason: format!("Palabra repetida consecutivamente («{} {}»).", word, word),
                    });
                    continue;
                }
                prev_word_lower = Some(lower);

                // B3. Ortografía y diccionario del usuario (subrayado ROJO)
                if let Some((suggestion, reason)) =
                    crate::commands::spellcheck::check_single_word(word)
                {
                    let prefix_w = fonts.measure_text(font, *bold, *italic, *size, &text[..word_start]);
                    let word_w = fonts.measure_text(font, *bold, *italic, *size, word);
                    marks.push(ProofMark {
                        x: *x + prefix_w,
                        y: *y,
                        w: word_w.max(6.0),
                        h: *size,
                        kind: "spelling".to_string(),
                        word: word.to_string(),
                        suggestion,
                        reason,
                    });
                }
            }
        }
    }

    page.proof_marks = marks;
}
