use serde::{Deserialize, Serialize};

use crate::engine::fonts::FontMetricsEngine;
use crate::engine::geom::Rect;
use crate::engine::layout;
use crate::engine::model::{
    Block, BorderSet, BorderSide, CellMargins, InlineItem, LoomaDoc, NativeLayoutResult, Paragraph,
    RegionKind, Run, Table, TableCell, TableRow, TextAlign, VAlign, VMerge, VertAlign,
};
use crate::engine::reader;
use crate::engine::table_ops;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum EditZone {
    Body,
    Header,
    Footer,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CaretTarget {
    BodyParagraph {
        section_idx: usize,
        block_idx: usize,
        char_offset: usize,
    },
    TableCell {
        section_idx: usize,
        block_idx: usize,
        row_idx: usize,
        col_idx: usize,
        para_idx: usize,
        char_offset: usize,
    },
    Header {
        section_idx: usize,
        char_offset: usize,
    },
    Footer {
        section_idx: usize,
        char_offset: usize,
    },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CaretFormatting {
    pub font: String,
    pub size: f32,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub strike: bool,
    pub color: String,
    pub align: String,
    pub in_table: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CaretVisual {
    pub page_index: usize,
    pub x: f32,
    pub y: f32,
    pub height: f32,
    pub zone: EditZone,
    pub active_cell_rect: Option<Rect>,
    pub can_undo: bool,
    pub can_redo: bool,
    pub formatting: CaretFormatting,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionSnapshot {
    pub layout: NativeLayoutResult,
    pub caret: CaretVisual,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "op", rename_all = "camelCase")]
pub enum EditOp {
    InsertText { text: String },
    Backspace,
    Delete,
    Enter,
    Tab,
    ShiftTab,
    MoveLeft,
    MoveRight,
    Home,
    End,
    ExitHeaderFooter,
    Undo,
    Redo,
    RefreshLayout,
    ReplaceWord { word: String, replacement: String },
    /// «Cambiar todas»: reemplaza cada aparición de la palabra (palabra completa) en todo el cuerpo y las tablas.
    ReplaceAllWords { word: String, replacement: String },
    /// Sustituye las tipografías indicadas (sin distinguir mayúsculas) por `fallback` en todo el documento.
    ReplaceFonts { fonts: Vec<String>, fallback: String },
    // Formato de texto y párrafo
    ToggleBold,
    ToggleItalic,
    ToggleUnderline,
    ToggleStrike,
    SetFont { font: String },
    SetSize { size: f32 },
    SetColor { color: String },
    SetAlign { align: String },
    SetLineSpacing { multiple: f32 },
    ClearFormat,
    SetSpacing { before: Option<f32>, after: Option<f32> },
    ChangeIndent { delta: f32 },
    SetHighlight { color: Option<String> },
    ToggleVertAlign { sup: bool },
    // Operaciones de tabla
    InsertTable { rows: usize, cols: usize },
    InsertTableRow { below: bool },
    InsertTableCol { right: bool },
    DeleteTableRow,
    DeleteTableCol,
    DeleteTable,
    MergeTableCell,
    SplitTableCell,
    SetCellShading { color: String },
    SetCellVAlign { v_align: String },
    SetTableBorders { preset: String, color: String, width: f32, dashed: bool },
    ApplyTableStyle { style: String },
    SetTableLook {
        header_row: bool,
        total_row: bool,
        first_column: bool,
        last_column: bool,
        banded_rows: bool,
        banded_columns: bool,
    },
    SetTableRowHeight { height_px: f32 },
    SetTableColWidth { width_px: f32 },
    DistributeTableRows,
    DistributeTableCols,
    SplitTable,
    SetCellMargins { top: f32, right: f32, bottom: f32, left: f32 },
    SortTableByCol { ascending: bool },
    ToggleRepeatHeaderRow,
    ConvertTableToText,
    SetTableAlign { align: String },
    // Configuración de página
    SetPageSize { width: f32, height: f32 },
    SetMargins { top: f32, right: f32, bottom: f32, left: f32 },
    SetColumns { count: usize },
}

/// Sesión interactiva de documento 100% nativa en Rust (inspirada en `wordcraft-engine::Session`):
/// Mantiene `LoomaDoc`, cursor real, hit-testing con métricas TrueType, pilas de Undo/Redo
/// y re-paginación 2D instantánea tras cada edición.
pub struct EditorSession {
    doc: Option<LoomaDoc>,
    layout: Option<NativeLayoutResult>,
    caret: CaretTarget,
    zone: EditZone,
    undo_stack: Vec<LoomaDoc>,
    redo_stack: Vec<LoomaDoc>,
    /// Páginas visibles (y vecinas) que se mantienen revisadas ortográficamente tras cada re-maquetación.
    proof_window: Vec<usize>,
}

/// Marcas de revisión de una página, enviadas al front de forma incremental.
#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PageProof {
    pub page_index: usize,
    pub marks: Vec<crate::engine::model::ProofMark>,
}

impl Default for EditorSession {
    fn default() -> Self {
        Self {
            doc: None,
            layout: None,
            caret: CaretTarget::BodyParagraph {
                section_idx: 0,
                block_idx: 0,
                char_offset: 0,
            },
            zone: EditZone::Body,
            undo_stack: Vec::new(),
            redo_stack: Vec::new(),
            proof_window: Vec::new(),
        }
    }
}

impl EditorSession {
    pub fn open_docx(&mut self, bytes: &[u8]) -> Result<SessionSnapshot, String> {
        let doc = reader::read_docx(bytes)?;
        let res = layout::layout_document(&doc);
        self.doc = Some(doc);
        self.layout = Some(res);
        self.proof_window.clear();
        self.zone = EditZone::Body;
        self.undo_stack.clear();
        self.redo_stack.clear();
        self.caret = self.first_valid_body_caret();
        self.snapshot()
    }

    pub fn click(
        &mut self,
        page_index: usize,
        x: f32,
        y: f32,
        double_click: bool,
    ) -> Result<SessionSnapshot, String> {
        let Some(ref layout_res) = self.layout else {
            return Err("No hay documento activo en la sesión".to_string());
        };
        let Some(page) = layout_res.pages.get(page_index) else {
            return self.snapshot();
        };

        // 1. Doble clic para abrir/cerrar Encabezado y Pie de página (exacto a Word / WordCraft)
        if double_click {
            if self.zone == EditZone::Body {
                if y <= page.header_zone_y {
                    self.enter_header_footer(EditZone::Header, 0);
                    return self.snapshot();
                } else if y >= page.footer_zone_y {
                    self.enter_header_footer(EditZone::Footer, 0);
                    return self.snapshot();
                }
            } else if y > page.header_zone_y && y < page.footer_zone_y {
                self.zone = EditZone::Body;
                self.caret = self.first_valid_body_caret();
                return self.snapshot();
            }
        }

        // 2. Hit-testing exacto contra las regiones editables de la página en la zona activa
        let zone = self.zone;
        let candidates: Vec<_> = page
            .regions
            .iter()
            .filter(|r| match zone {
                EditZone::Body => matches!(r.kind, RegionKind::Paragraph | RegionKind::TableCell),
                EditZone::Header => r.kind == RegionKind::Header,
                EditZone::Footer => r.kind == RegionKind::Footer,
            })
            .collect();

        // Buscar la región más precisa que contiene (x, y); si no, la más cercana
        let picked = candidates
            .iter()
            .filter(|r| x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
            .min_by(|a, b| (a.w * a.h).total_cmp(&(b.w * b.h)))
            .or_else(|| {
                candidates.iter().min_by(|a, b| {
                    let da = dist_to_rect(x, y, a.x, a.y, a.w, a.h);
                    let db = dist_to_rect(x, y, b.x, b.y, b.w, b.h);
                    da.total_cmp(&db)
                })
            })
            .copied();

        if let Some(reg) = picked {
            let offset = compute_char_offset_in_region(reg, x, y);
            match reg.kind {
                RegionKind::TableCell => {
                    if let (Some(si), Some(bi), Some(ri), Some(ci)) =
                        (reg.section_idx, reg.block_idx, reg.row_idx, reg.col_idx)
                    {
                        self.caret = CaretTarget::TableCell {
                            section_idx: si,
                            block_idx: bi,
                            row_idx: ri,
                            col_idx: ci,
                            para_idx: reg.para_idx.unwrap_or(0),
                            char_offset: offset,
                        };
                    }
                }
                RegionKind::Paragraph => {
                    if let (Some(si), Some(bi)) = (reg.section_idx, reg.block_idx) {
                        self.caret = CaretTarget::BodyParagraph {
                            section_idx: si,
                            block_idx: bi,
                            char_offset: offset,
                        };
                    }
                }
                RegionKind::Header => {
                    self.caret = CaretTarget::Header {
                        section_idx: reg.section_idx.unwrap_or(0),
                        char_offset: offset,
                    };
                }
                RegionKind::Footer => {
                    self.caret = CaretTarget::Footer {
                        section_idx: reg.section_idx.unwrap_or(0),
                        char_offset: offset,
                    };
                }
                RegionKind::TextBox => {}
            }
        }

        self.snapshot()
    }

    pub fn apply_edit(&mut self, op: EditOp) -> Result<SessionSnapshot, String> {
        if self.doc.is_none() {
            return Err("No hay documento activo en la sesión".to_string());
        }

        match op {
            EditOp::ExitHeaderFooter => {
                self.zone = EditZone::Body;
                self.caret = self.first_valid_body_caret();
                return self.snapshot();
            }
            EditOp::Undo => {
                if let Some(prev) = self.undo_stack.pop() {
                    if let Some(cur) = self.doc.take() {
                        self.redo_stack.push(cur);
                    }
                    self.doc = Some(prev);
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::Redo => {
                if let Some(next) = self.redo_stack.pop() {
                    if let Some(cur) = self.doc.take() {
                        self.undo_stack.push(cur);
                    }
                    self.doc = Some(next);
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::RefreshLayout => {
                self.relayout();
                return self.snapshot();
            }
            EditOp::ReplaceWord { word, replacement } => {
                if !word.is_empty() {
                    self.push_undo();
                    self.mutate_current_para_preserving_runs(|p| {
                        let mut replaced = false;
                        for item in &mut p.inlines {
                            if let InlineItem::Text(r) = item {
                                if let Some(pos) = r.text.find(&word) {
                                    r.text.replace_range(pos..pos + word.len(), &replacement);
                                    replaced = true;
                                    break;
                                }
                            }
                        }
                        if !replaced {
                            let flat = flatten_para_text(p);
                            if let Some(pos) = flat.find(&word) {
                                let mut next = flat;
                                next.replace_range(pos..pos + word.len(), &replacement);
                                write_text_into_paragraph(p, &next);
                            }
                        }
                    });
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::ReplaceAllWords { word, replacement } => {
                if !word.is_empty() && word != replacement {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        for sec in &mut doc.sections {
                            replace_word_in_blocks(&mut sec.blocks, &word, &replacement);
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::ReplaceFonts { fonts, fallback } => {
                if !fonts.is_empty() && !fallback.is_empty() {
                    self.push_undo();
                    let set: std::collections::HashSet<String> = fonts.iter().map(|f| f.trim().to_lowercase()).collect();
                    if let Some(ref mut doc) = self.doc {
                        for sec in &mut doc.sections {
                            replace_fonts_in_blocks(&mut sec.blocks, &set, &fallback);
                            for part in [
                                &mut sec.header_default, &mut sec.header_first, &mut sec.header_even,
                                &mut sec.footer_default, &mut sec.footer_first, &mut sec.footer_even,
                            ] {
                                if let Some(blocks) = part {
                                    replace_fonts_in_blocks(blocks, &set, &fallback);
                                }
                            }
                        }
                        doc.used_fonts.retain(|f| !set.contains(&f.trim().to_lowercase()));
                        if !doc.used_fonts.iter().any(|f| f.eq_ignore_ascii_case(&fallback)) {
                            doc.used_fonts.push(fallback.clone());
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::MoveLeft => {
                self.move_caret_delta(-1);
                return self.snapshot();
            }
            EditOp::MoveRight => {
                self.move_caret_delta(1);
                return self.snapshot();
            }
            EditOp::Home => {
                self.set_caret_offset(0);
                return self.snapshot();
            }
            EditOp::End => {
                let len = self.current_text_len();
                self.set_caret_offset(len);
                return self.snapshot();
            }
            EditOp::Tab => {
                if self.move_table_cell(1) {
                    return self.snapshot();
                }
                // Fuera de tabla: insertar tabulador
                self.push_undo();
                self.mutate_current_text(|text, off| {
                    let byte_idx = char_to_byte(text, *off);
                    text.insert(byte_idx, '\t');
                    *off += 1;
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::ShiftTab => {
                self.move_table_cell(-1);
                return self.snapshot();
            }
            EditOp::InsertText { text: insert_str } => {
                if insert_str.is_empty() {
                    return self.snapshot();
                }
                self.push_undo();
                let added_chars = insert_str.chars().count();
                let mut off = self.caret_offset();
                self.mutate_current_para_preserving_runs(|p| {
                    insert_in_paragraph_runs(p, off, &insert_str);
                    off += added_chars;
                });
                self.set_caret_offset(off);
                self.relayout();
                return self.snapshot();
            }
            EditOp::Backspace => {
                self.push_undo();
                let mut off = self.caret_offset();
                if off > 0 {
                    self.mutate_current_para_preserving_runs(|p| {
                        if delete_char_in_paragraph_runs(p, off - 1) {
                            off -= 1;
                        }
                    });
                    self.set_caret_offset(off);
                }
                self.relayout();
                return self.snapshot();
            }
            EditOp::Delete => {
                self.push_undo();
                let off = self.caret_offset();
                self.mutate_current_para_preserving_runs(|p| {
                    delete_char_in_paragraph_runs(p, off);
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::Enter => {
                self.push_undo();
                let mut off = self.caret_offset();
                self.mutate_current_para_preserving_runs(|p| {
                    insert_in_paragraph_runs(p, off, "\n");
                    off += 1;
                });
                self.set_caret_offset(off);
                self.relayout();
                return self.snapshot();
            }
            EditOp::ToggleBold => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    let cur = first_run_flag(p, |r| r.bold);
                    for_each_run_mut(p, |r| r.bold = !cur);
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::ToggleItalic => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    let cur = first_run_flag(p, |r| r.italic);
                    for_each_run_mut(p, |r| r.italic = !cur);
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::ToggleUnderline => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    let cur = first_run_flag(p, |r| r.underline);
                    for_each_run_mut(p, |r| r.underline = !cur);
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::ToggleStrike => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    let cur = first_run_flag(p, |r| r.strike);
                    for_each_run_mut(p, |r| r.strike = !cur);
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::SetFont { font } => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    p.default_font = font.clone();
                    for_each_run_mut(p, |r| r.font = font.clone());
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::SetSize { size } => {
                self.push_undo();
                let px = (size * (96.0 / 72.0)).clamp(8.0, 128.0);
                self.mutate_current_para(|p| {
                    p.default_font_size = px;
                    for_each_run_mut(p, |r| r.size = px);
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::SetColor { color } => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    for_each_run_mut(p, |r| r.color = color.clone());
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::SetAlign { align } => {
                self.push_undo();
                let ta = match align.as_str() {
                    "center" => TextAlign::Center,
                    "right" => TextAlign::Right,
                    "justify" => TextAlign::Justify,
                    _ => TextAlign::Left,
                };
                self.mutate_current_para(|p| p.align = ta);
                self.relayout();
                return self.snapshot();
            }
            EditOp::SetLineSpacing { multiple } => {
                self.push_undo();
                let m = multiple.clamp(1.0, 3.0);
                self.mutate_current_para(|p| {
                    p.line_multiple = m;
                    p.line_height = None;
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::SetSpacing { before, after } => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    if let Some(b) = before {
                        p.space_before = b.clamp(0.0, 200.0);
                    }
                    if let Some(a) = after {
                        p.space_after = a.clamp(0.0, 200.0);
                    }
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::ChangeIndent { delta } => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    p.indent_left = (p.indent_left + delta).clamp(0.0, 400.0);
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::SetHighlight { color } => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    for_each_run_mut(p, |r| r.highlight = color.clone());
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::ToggleVertAlign { sup } => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    let target = if sup { VertAlign::Superscript } else { VertAlign::Subscript };
                    for_each_run_mut(p, |r| {
                        r.vert_align = if r.vert_align == target { VertAlign::Baseline } else { target };
                    });
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::ClearFormat => {
                self.push_undo();
                self.mutate_current_para(|p| {
                    p.align = TextAlign::Left;
                    p.default_font = "Arial".to_string();
                    p.default_font_size = 14.67;
                    for_each_run_mut(p, |r| {
                        r.font = "Arial".to_string();
                        r.size = 14.67;
                        r.bold = false;
                        r.italic = false;
                        r.underline = false;
                        r.strike = false;
                        r.color = "#000000".to_string();
                        r.highlight = None;
                    });
                });
                self.relayout();
                return self.snapshot();
            }
            EditOp::InsertTable { rows, cols } => {
                self.push_undo();
                let r_cnt = rows.clamp(1, 30);
                let c_cnt = cols.clamp(1, 12);
                let (si, insert_at) = match self.caret {
                    CaretTarget::BodyParagraph { section_idx, block_idx, .. }
                    | CaretTarget::TableCell { section_idx, block_idx, .. } => (section_idx, block_idx + 1),
                    _ => (0, 0),
                };
                if let Some(ref mut doc) = self.doc {
                    if let Some(sect) = doc.sections.get_mut(si) {
                        let cw = (sect.page_width - sect.margin_left - sect.margin_right).max(160.0);
                        let col_w = cw / c_cnt as f32;
                        let border = Some(BorderSide {
                            color: "#cbd5e1".to_string(),
                            width: 0.75,
                            dashed: false,
                        });
                        let tbl = Table {
                            align: TextAlign::Left,
                            indent_x: 0.0,
                            preferred_width_pct: Some(1.0),
                            preferred_width_px: None,
                            grid_cols: vec![col_w; c_cnt],
                            borders: BorderSet {
                                top: border.clone(),
                                bottom: border.clone(),
                                left: border.clone(),
                                right: border.clone(),
                                inside_h: border.clone(),
                                inside_v: border,
                            },
                            default_margins: CellMargins::default(),
                            rows: (0..r_cnt)
                                .map(|_| TableRow {
                                    min_height: 26.0,
                                    exact_height: false,
                                    is_header: false,
                                    cant_split: false,
                                    cells: (0..c_cnt)
                                        .map(|_| TableCell {
                                            width: Some(col_w),
                                            grid_span: 1,
                                            v_merge: VMerge::None,
                                            v_align: VAlign::Top,
                                            margins: None,
                                            shading: None,
                                            borders: BorderSet::default(),
                                            blocks: vec![Block::Paragraph(empty_styled_paragraph(
                                                "Arial",
                                                14.0,
                                                "#000000",
                                                TextAlign::Left,
                                            ))],
                                        })
                                        .collect(),
                                })
                                .collect(),
                        };
                        let idx = insert_at.min(sect.blocks.len());
                        sect.blocks.insert(idx, Block::Table(tbl));
                        self.caret = CaretTarget::TableCell {
                            section_idx: si,
                            block_idx: idx,
                            row_idx: 0,
                            col_idx: 0,
                            para_idx: 0,
                            char_offset: 0,
                        };
                    }
                }
                self.relayout();
                return self.snapshot();
            }
            EditOp::InsertTableRow { below } => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    let mut new_caret = None;
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let make = || empty_styled_paragraph("Arial", 14.0, "#000000", TextAlign::Left);
                            let g = tbl.rows.get(row_idx).map(|r| table_ops::grid_start(r, col_idx)).unwrap_or(0);
                            if let Some(at) = table_ops::insert_row(tbl, row_idx, below, &make) {
                                let ci = table_ops::cell_at_grid(&tbl.rows[at], g).unwrap_or(0);
                                new_caret = Some((at, ci));
                            }
                        }
                    }
                    if let Some((at, ci)) = new_caret {
                        self.caret = CaretTarget::TableCell {
                            section_idx,
                            block_idx,
                            row_idx: at,
                            col_idx: ci,
                            para_idx: 0,
                            char_offset: 0,
                        };
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::InsertTableCol { right } => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    let mut new_ci = None;
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let make = || empty_styled_paragraph("Arial", 14.0, "#000000", TextAlign::Left);
                            let g = tbl.rows.get(row_idx).map(|r| table_ops::grid_start(r, col_idx)).unwrap_or(0);
                            if let Some(b) = table_ops::insert_col(tbl, g, right, &make) {
                                new_ci = tbl.rows.get(row_idx).and_then(|r| table_ops::cell_at_grid(r, b));
                            }
                        }
                    }
                    if let Some(ci) = new_ci {
                        self.caret = CaretTarget::TableCell {
                            section_idx,
                            block_idx,
                            row_idx,
                            col_idx: ci,
                            para_idx: 0,
                            char_offset: 0,
                        };
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::DeleteTableRow => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    let mut new_caret = None;
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let g = tbl.rows.get(row_idx).map(|r| table_ops::grid_start(r, col_idx)).unwrap_or(0);
                            if table_ops::delete_row(tbl, row_idx) {
                                let nr = row_idx.min(tbl.rows.len().saturating_sub(1));
                                let ci = table_ops::cell_at_grid(&tbl.rows[nr], g)
                                    .unwrap_or(tbl.rows[nr].cells.len().saturating_sub(1));
                                new_caret = Some((nr, ci));
                            }
                        }
                    }
                    if let Some((nr, ci)) = new_caret {
                        self.caret = CaretTarget::TableCell {
                            section_idx,
                            block_idx,
                            row_idx: nr,
                            col_idx: ci,
                            para_idx: 0,
                            char_offset: 0,
                        };
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::DeleteTableCol => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    let mut new_caret = None;
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let g = tbl.rows.get(row_idx).map(|r| table_ops::grid_start(r, col_idx)).unwrap_or(0);
                            if table_ops::delete_col(tbl, g) {
                                let nr = row_idx.min(tbl.rows.len().saturating_sub(1));
                                let ng = g.min(tbl.grid_cols.len().saturating_sub(1));
                                let ci = table_ops::cell_at_grid(&tbl.rows[nr], ng)
                                    .unwrap_or(tbl.rows[nr].cells.len().saturating_sub(1));
                                new_caret = Some((nr, ci));
                            }
                        }
                    }
                    if let Some((nr, ci)) = new_caret {
                        self.caret = CaretTarget::TableCell {
                            section_idx,
                            block_idx,
                            row_idx: nr,
                            col_idx: ci,
                            para_idx: 0,
                            char_offset: 0,
                        };
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::MergeTableCell => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let make = || empty_styled_paragraph("Arial", 14.0, "#000000", TextAlign::Left);
                            table_ops::merge(tbl, row_idx, col_idx, &make);
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SplitTableCell => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let make = || empty_styled_paragraph("Arial", 14.0, "#000000", TextAlign::Left);
                            table_ops::split(tbl, row_idx, col_idx, &make);
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::DeleteTable => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(sect) = doc.sections.get_mut(section_idx) {
                            if block_idx < sect.blocks.len() {
                                sect.blocks.remove(block_idx);
                            }
                        }
                    }
                    self.relayout();
                    self.caret = self.first_valid_body_caret();
                }
                return self.snapshot();
            }
            EditOp::SetCellShading { color } => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            if let Some(cell) = tbl.rows.get_mut(row_idx).and_then(|r| r.cells.get_mut(col_idx)) {
                                cell.shading = if color == "transparent" || color.is_empty() {
                                    None
                                } else {
                                    Some(color)
                                };
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SetCellVAlign { v_align } => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    let va = match v_align.as_str() {
                        "center" => VAlign::Center,
                        "bottom" => VAlign::Bottom,
                        _ => VAlign::Top,
                    };
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            if let Some(cell) = tbl.rows.get_mut(row_idx).and_then(|r| r.cells.get_mut(col_idx)) {
                                cell.v_align = va;
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SetTableBorders { preset, color, width, dashed } => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    let side = Some(BorderSide {
                        color: if color.is_empty() { "#94a3b8".to_string() } else { color },
                        width: width.clamp(0.5, 4.0),
                        dashed: dashed || preset == "dashed",
                    });
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            tbl.borders = match preset.as_str() {
                                "none" => BorderSet::default(),
                                "outer" => BorderSet {
                                    top: side.clone(),
                                    bottom: side.clone(),
                                    left: side.clone(),
                                    right: side.clone(),
                                    inside_h: None,
                                    inside_v: None,
                                },
                                "inner" => BorderSet {
                                    top: None,
                                    bottom: None,
                                    left: None,
                                    right: None,
                                    inside_h: side.clone(),
                                    inside_v: side.clone(),
                                },
                                "top" => BorderSet {
                                    top: side.clone(),
                                    bottom: None,
                                    left: None,
                                    right: None,
                                    inside_h: None,
                                    inside_v: None,
                                },
                                "bottom" => BorderSet {
                                    top: None,
                                    bottom: side.clone(),
                                    left: None,
                                    right: None,
                                    inside_h: None,
                                    inside_v: None,
                                },
                                _ => BorderSet {
                                    top: side.clone(),
                                    bottom: side.clone(),
                                    left: side.clone(),
                                    right: side.clone(),
                                    inside_h: side.clone(),
                                    inside_v: side.clone(),
                                },
                            };
                            for row in &mut tbl.rows {
                                for cell in &mut row.cells {
                                    cell.borders = BorderSet::default();
                                }
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::ApplyTableStyle { style } => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let (hdr_bg, hdr_fg, stripe_bg, b_color, b_inner) = match style.as_str() {
                                "looma" => (Some("#1e3a5f"), Some("#ffffff"), Some("#f1f5f9"), "#cbd5e1", true),
                                "dark" => (Some("#111318"), Some("#ffffff"), Some("#f8fafc"), "#334155", true),
                                "minimal" => (None, None, None, "#cbd5e1", false),
                                "striped" => (Some("#e2e8f0"), Some("#0f172a"), Some("#f8fafc"), "#cbd5e1", true),
                                "borderless" => (None, None, None, "", false),
                                _ => (None, None, None, "#94a3b8", true),
                            };
                            let side = if b_color.is_empty() {
                                None
                            } else {
                                Some(BorderSide {
                                    color: b_color.to_string(),
                                    width: 0.75,
                                    dashed: false,
                                })
                            };
                            tbl.borders = BorderSet {
                                top: side.clone(),
                                bottom: side.clone(),
                                left: if b_inner { side.clone() } else { None },
                                right: if b_inner { side.clone() } else { None },
                                inside_h: side.clone(),
                                inside_v: if b_inner { side.clone() } else { None },
                            };
                            for (ri, row) in tbl.rows.iter_mut().enumerate() {
                                for cell in &mut row.cells {
                                    cell.borders = BorderSet::default();
                                    if ri == 0 && hdr_bg.is_some() {
                                        cell.shading = hdr_bg.map(|s| s.to_string());
                                        if let Some(fg) = hdr_fg {
                                            for blk in &mut cell.blocks {
                                                if let Block::Paragraph(p) = blk {
                                                    for_each_run_mut(p, |r| {
                                                        r.color = fg.to_string();
                                                        r.bold = true;
                                                    });
                                                }
                                            }
                                        }
                                    } else if ri % 2 == 1 {
                                        cell.shading = stripe_bg.map(|s| s.to_string());
                                    } else {
                                        cell.shading = None;
                                    }
                                }
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::DistributeTableCols => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(sect) = doc.sections.get_mut(section_idx) {
                            let cw = (sect.page_width - sect.margin_left - sect.margin_right).max(160.0);
                            if let Some(Block::Table(tbl)) = sect.blocks.get_mut(block_idx) {
                                let n = tbl.grid_cols.len().max(1);
                                let each = cw / n as f32;
                                tbl.preferred_width_pct = Some(1.0);
                                tbl.preferred_width_px = None;
                                tbl.grid_cols = vec![each; n];
                                for row in &mut tbl.rows {
                                    for cell in &mut row.cells {
                                        cell.width = Some(each * cell.grid_span.max(1) as f32);
                                    }
                                }
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SetTableLook {
                header_row,
                total_row,
                first_column,
                last_column,
                banded_rows,
                banded_columns,
            } => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let row_cnt = tbl.rows.len();
                            for (ri, row) in tbl.rows.iter_mut().enumerate() {
                                row.is_header = header_row && ri == 0;
                                let col_cnt = row.cells.len();
                                for (ci, cell) in row.cells.iter_mut().enumerate() {
                                    let is_hdr = header_row && ri == 0;
                                    let is_tot = total_row && ri + 1 == row_cnt && row_cnt > 1;
                                    let is_fc = first_column && ci == 0;
                                    let is_lc = last_column && ci + 1 == col_cnt && col_cnt > 1;
                                    let is_rb = banded_rows && ri % 2 == 1;
                                    let is_cb = banded_columns && ci % 2 == 1;

                                    cell.shading = if is_hdr {
                                        Some("#1e3a5f".to_string())
                                    } else if is_tot {
                                        Some("#e2e8f0".to_string())
                                    } else if is_rb || is_cb {
                                        Some("#f1f5f9".to_string())
                                    } else {
                                        None
                                    };
                                    for blk in &mut cell.blocks {
                                        if let Block::Paragraph(p) = blk {
                                            for_each_run_mut(p, |r| {
                                                r.bold = is_hdr || is_tot || is_fc || is_lc;
                                                if is_hdr {
                                                    r.color = "#ffffff".to_string();
                                                } else if r.color.eq_ignore_ascii_case("#ffffff") {
                                                    r.color = "#0f172a".to_string();
                                                }
                                            });
                                        }
                                    }
                                }
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SetTableRowHeight { height_px } => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, .. } = self.caret {
                    self.push_undo();
                    let h = height_px.clamp(16.0, 400.0);
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            if let Some(row) = tbl.rows.get_mut(row_idx) {
                                row.min_height = h;
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SetTableColWidth { width_px } => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    let w = width_px.clamp(36.0, 680.0);
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let g = tbl.rows.get(row_idx).map(|r| table_ops::grid_start(r, col_idx)).unwrap_or(0);
                            table_ops::set_col_width(tbl, g, w);
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::DistributeTableRows => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            let max_h = tbl
                                .rows
                                .iter()
                                .map(|r| r.min_height)
                                .fold(28.0f32, f32::max);
                            for row in &mut tbl.rows {
                                row.min_height = max_h;
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SplitTable => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, .. } = self.caret {
                    if row_idx > 0 {
                        self.push_undo();
                        if let Some(ref mut doc) = self.doc {
                            if let Some(sect) = doc.sections.get_mut(section_idx) {
                                let split_tbl = if let Some(Block::Table(tbl)) = sect.blocks.get_mut(block_idx) {
                                    if row_idx < tbl.rows.len() {
                                        let tail_rows = tbl.rows.split_off(row_idx);
                                        let mut second = tbl.clone();
                                        second.rows = tail_rows;
                                        Some(second)
                                    } else {
                                        None
                                    }
                                } else {
                                    None
                                };
                                if let Some(second) = split_tbl {
                                    sect.blocks.insert(
                                        block_idx + 1,
                                        Block::Paragraph(empty_styled_paragraph("Arial", 14.0, "#000000", TextAlign::Left)),
                                    );
                                    sect.blocks.insert(block_idx + 2, Block::Table(second));
                                    self.caret = CaretTarget::TableCell {
                                        section_idx,
                                        block_idx: block_idx + 2,
                                        row_idx: 0,
                                        col_idx: 0,
                                        para_idx: 0,
                                        char_offset: 0,
                                    };
                                }
                            }
                        }
                        self.relayout();
                    }
                }
                return self.snapshot();
            }
            EditOp::SetCellMargins { top, right, bottom, left } => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    let mar = CellMargins {
                        top: top.clamp(0.0, 48.0),
                        right: right.clamp(0.0, 48.0),
                        bottom: bottom.clamp(0.0, 48.0),
                        left: left.clamp(0.0, 48.0),
                    };
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            tbl.default_margins = mar;
                            for row in &mut tbl.rows {
                                for cell in &mut row.cells {
                                    cell.margins = Some(mar);
                                }
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SortTableByCol { ascending } => {
                if let CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            // Ordenar filas con celdas combinadas destruiría la estructura.
                            if !table_ops::has_merges(tbl) {
                                let g = tbl.rows.get(row_idx).map(|r| table_ops::grid_start(r, col_idx)).unwrap_or(0);
                                let key = |r: &TableRow| -> String {
                                    table_ops::cell_at_grid(r, g)
                                        .map(|i| flatten_blocks_text(&r.cells[i].blocks).trim().to_lowercase())
                                        .unwrap_or_default()
                                };
                                let num = |s: &str| -> Option<f64> {
                                    let t: String = s.chars().filter(|c| c.is_ascii_digit() || matches!(c, '.' | '-')).collect();
                                    if t.is_empty() { None } else { t.replace(',', ".").parse::<f64>().ok() }
                                };
                                let start = if tbl.rows.len() > 2 && tbl.rows[0].is_header { 1 } else { 0 };
                                if start < tbl.rows.len() {
                                    tbl.rows[start..].sort_by(|a, b| {
                                        let (ka, kb) = (key(a), key(b));
                                        let ord = match (num(&ka), num(&kb)) {
                                            (Some(x), Some(y)) => x.partial_cmp(&y).unwrap_or(std::cmp::Ordering::Equal),
                                            _ => ka.cmp(&kb),
                                        };
                                        if ascending { ord } else { ord.reverse() }
                                    });
                                }
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::ToggleRepeatHeaderRow => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            if let Some(first_row) = tbl.rows.first_mut() {
                                first_row.is_header = !first_row.is_header;
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::ConvertTableToText => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    if let Some(ref mut doc) = self.doc {
                        if let Some(sect) = doc.sections.get_mut(section_idx) {
                            if let Some(Block::Table(tbl)) = sect.blocks.get(block_idx).cloned() {
                                let mut paras = Vec::new();
                                for row in &tbl.rows {
                                    let line = row
                                        .cells
                                        .iter()
                                        .map(|c| flatten_blocks_text(&c.blocks).replace('\n', " "))
                                        .collect::<Vec<_>>()
                                        .join("\t");
                                    let mut p = empty_styled_paragraph("Arial", 14.0, "#000000", TextAlign::Left);
                                    write_text_into_paragraph(&mut p, &line);
                                    paras.push(Block::Paragraph(p));
                                }
                                sect.blocks.splice(block_idx..=block_idx, paras);
                                self.caret = CaretTarget::BodyParagraph {
                                    section_idx,
                                    block_idx,
                                    char_offset: 0,
                                };
                            }
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SetTableAlign { align } => {
                if let CaretTarget::TableCell { section_idx, block_idx, .. } = self.caret {
                    self.push_undo();
                    let ta = match align.as_str() {
                        "center" => TextAlign::Center,
                        "right" => TextAlign::Right,
                        _ => TextAlign::Left,
                    };
                    if let Some(ref mut doc) = self.doc {
                        if let Some(Block::Table(tbl)) = doc
                            .sections
                            .get_mut(section_idx)
                            .and_then(|s| s.blocks.get_mut(block_idx))
                        {
                            tbl.align = ta;
                        }
                    }
                    self.relayout();
                }
                return self.snapshot();
            }
            EditOp::SetPageSize { width, height } => {
                self.push_undo();
                if let Some(ref mut doc) = self.doc {
                    for sect in &mut doc.sections {
                        sect.page_width = width.clamp(300.0, 2000.0);
                        sect.page_height = height.clamp(300.0, 2600.0);
                    }
                }
                self.relayout();
                return self.snapshot();
            }
            EditOp::SetMargins { top, right, bottom, left } => {
                self.push_undo();
                if let Some(ref mut doc) = self.doc {
                    for sect in &mut doc.sections {
                        sect.margin_top = top.clamp(0.0, 300.0);
                        sect.margin_right = right.clamp(0.0, 300.0);
                        sect.margin_bottom = bottom.clamp(0.0, 300.0);
                        sect.margin_left = left.clamp(0.0, 300.0);
                    }
                }
                self.relayout();
                return self.snapshot();
            }
            EditOp::SetColumns { count } => {
                self.push_undo();
                if let Some(ref mut doc) = self.doc {
                    for sect in &mut doc.sections {
                        sect.columns_count = count.clamp(1, 6);
                        sect.column_widths.clear();
                    }
                }
                self.relayout();
                return self.snapshot();
            }
        }
    }

    pub fn current_doc(&self) -> Option<&LoomaDoc> {
        self.doc.as_ref()
    }

    fn mutate_current_para<F>(&mut self, f: F)
    where
        F: FnOnce(&mut Paragraph),
    {
        let target = self.caret.clone();
        let Some(ref mut doc) = self.doc else { return };
        match target {
            CaretTarget::BodyParagraph { section_idx, block_idx, .. } => {
                if let Some(Block::Paragraph(p)) = doc
                    .sections
                    .get_mut(section_idx)
                    .and_then(|s| s.blocks.get_mut(block_idx))
                {
                    f(p);
                }
            }
            CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, para_idx, .. } => {
                if let Some(Block::Table(tbl)) = doc
                    .sections
                    .get_mut(section_idx)
                    .and_then(|s| s.blocks.get_mut(block_idx))
                {
                    if let Some(cell) = tbl.rows.get_mut(row_idx).and_then(|r| r.cells.get_mut(col_idx)) {
                        if cell.blocks.is_empty() {
                            cell.blocks.push(Block::Paragraph(empty_styled_paragraph(
                                "Arial",
                                14.0,
                                "#000000",
                                TextAlign::Left,
                            )));
                        }
                        if let Some(Block::Paragraph(p)) = cell.blocks.get_mut(para_idx) {
                            f(p);
                        } else if let Some(Block::Paragraph(p)) = cell.blocks.iter_mut().find(|b| matches!(b, Block::Paragraph(_))) {
                            f(p);
                        }
                    }
                }
            }
            CaretTarget::Header { section_idx, .. } => {
                if let Some(Block::Paragraph(p)) = doc
                    .sections
                    .get_mut(section_idx)
                    .and_then(|s| s.header_default.as_mut())
                    .and_then(|b| b.first_mut())
                {
                    f(p);
                }
            }
            CaretTarget::Footer { section_idx, .. } => {
                if let Some(Block::Paragraph(p)) = doc
                    .sections
                    .get_mut(section_idx)
                    .and_then(|s| s.footer_default.as_mut())
                    .and_then(|b| b.first_mut())
                {
                    f(p);
                }
            }
        }
    }

    fn mutate_current_para_preserving_runs<F>(&mut self, f: F)
    where
        F: FnOnce(&mut Paragraph),
    {
        self.mutate_current_para(f);
    }

    fn current_formatting(&self) -> CaretFormatting {
        let in_table = matches!(self.caret, CaretTarget::TableCell { .. });
        let default_fmt = CaretFormatting {
            font: "Arial".to_string(),
            size: 11.0,
            bold: false,
            italic: false,
            underline: false,
            strike: false,
            color: "#000000".to_string(),
            align: "left".to_string(),
            in_table,
        };
        let Some(ref doc) = self.doc else {
            return default_fmt;
        };
        let para_opt: Option<&Paragraph> = match self.caret {
            CaretTarget::BodyParagraph { section_idx, block_idx, .. } => doc
                .sections
                .get(section_idx)
                .and_then(|s| s.blocks.get(block_idx))
                .and_then(|b| match b {
                    Block::Paragraph(p) => Some(p),
                    _ => None,
                }),
            CaretTarget::TableCell { section_idx, block_idx, row_idx, col_idx, para_idx, .. } => doc
                .sections
                .get(section_idx)
                .and_then(|s| s.blocks.get(block_idx))
                .and_then(|b| match b {
                    Block::Table(t) => t
                        .rows
                        .get(row_idx)
                        .and_then(|r| r.cells.get(col_idx))
                        .and_then(|c| c.blocks.get(para_idx).or_else(|| c.blocks.first()))
                        .and_then(|cb| match cb {
                            Block::Paragraph(p) => Some(p),
                            _ => None,
                        }),
                    _ => None,
                }),
            CaretTarget::Header { section_idx, .. } => doc
                .sections
                .get(section_idx)
                .and_then(|s| s.header_default.as_deref())
                .and_then(|b| b.first())
                .and_then(|b| match b {
                    Block::Paragraph(p) => Some(p),
                    _ => None,
                }),
            CaretTarget::Footer { section_idx, .. } => doc
                .sections
                .get(section_idx)
                .and_then(|s| s.footer_default.as_deref())
                .and_then(|b| b.first())
                .and_then(|b| match b {
                    Block::Paragraph(p) => Some(p),
                    _ => None,
                }),
        };
        let Some(p) = para_opt else {
            return default_fmt;
        };
        let r = p.inlines.iter().find_map(|i| match i {
            InlineItem::Text(run) => Some(run),
            _ => None,
        });
        let align = match p.align {
            TextAlign::Center => "center",
            TextAlign::Right => "right",
            TextAlign::Justify => "justify",
            TextAlign::Left => "left",
        }
        .to_string();
        if let Some(run) = r {
            CaretFormatting {
                font: run.font.clone(),
                size: (run.size * 72.0 / 96.0).round(),
                bold: run.bold,
                italic: run.italic,
                underline: run.underline,
                strike: run.strike,
                color: run.color.clone(),
                align,
                in_table,
            }
        } else {
            CaretFormatting {
                font: p.default_font.clone(),
                size: (p.default_font_size * 72.0 / 96.0).round(),
                align,
                ..default_fmt
            }
        }
    }

    fn enter_header_footer(&mut self, zone: EditZone, section_idx: usize) {
        self.zone = zone;
        if let Some(ref mut doc) = self.doc {
            if let Some(sect) = doc.sections.get_mut(section_idx) {
                let target_opt = if zone == EditZone::Header {
                    &mut sect.header_default
                } else {
                    &mut sect.footer_default
                };
                if target_opt.is_none() {
                    *target_opt = Some(vec![Block::Paragraph(empty_styled_paragraph(
                        "Arial",
                        12.0,
                        "#64748b",
                        TextAlign::Center,
                    ))]);
                    self.relayout();
                }
            }
        }
        let offset = self.hf_text_len(section_idx, zone);
        self.caret = if zone == EditZone::Header {
            CaretTarget::Header {
                section_idx,
                char_offset: offset,
            }
        } else {
            CaretTarget::Footer {
                section_idx,
                char_offset: offset,
            }
        };
    }

    fn push_undo(&mut self) {
        if let Some(ref doc) = self.doc {
            if self.undo_stack.len() >= 40 {
                self.undo_stack.remove(0);
            }
            self.undo_stack.push(doc.clone());
            self.redo_stack.clear();
        }
    }

    fn relayout(&mut self) {
        if let Some(ref mut doc) = self.doc {
            // Actualizar conteo de palabras y caracteres en Rust
            let (words, chars) = recount_doc_words(doc);
            doc.word_count = words;
            doc.char_count = chars;
            self.layout = Some(layout::layout_document(doc));
        }
        // Tras cada edición se vuelven a revisar solo las páginas de la ventana visible (el resto, al hacerse visibles).
        let window = self.proof_window.clone();
        if let Some(ref mut layout_res) = self.layout {
            for &i in &window {
                if let Some(page) = layout_res.pages.get_mut(i) {
                    layout::compute_page_proof_marks(page);
                }
            }
        }
    }

    /// Escaneo de solo lectura para la lista del panel de ortografía: no modifica la ventana visible.
    pub fn scan_pages(&mut self, pages: Vec<usize>) -> Vec<PageProof> {
        let Some(ref mut layout_res) = self.layout else {
            return Vec::new();
        };
        let mut out = Vec::new();
        for i in pages {
            if let Some(page) = layout_res.pages.get(i) {
                let mut copy = page.clone();
                layout::compute_page_proof_marks(&mut copy);
                out.push(PageProof { page_index: i, marks: copy.proof_marks });
            }
        }
        out
    }

    /// Revisión ortográfica incremental: calcula las marcas de `pages` (de a pocas) y fija `window`
    /// como el conjunto de páginas que se mantiene revisado en las siguientes ediciones.
    pub fn proof_pages(&mut self, window: Vec<usize>, pages: Vec<usize>) -> Vec<PageProof> {
        self.proof_window = window;
        let Some(ref mut layout_res) = self.layout else {
            return Vec::new();
        };
        let mut out = Vec::new();
        for i in pages {
            if let Some(page) = layout_res.pages.get_mut(i) {
                layout::compute_page_proof_marks(page);
                out.push(PageProof { page_index: i, marks: page.proof_marks.clone() });
            }
        }
        out
    }

    fn first_valid_body_caret(&self) -> CaretTarget {
        if let Some(ref layout_res) = self.layout {
            if let Some(page) = layout_res.pages.first() {
                for reg in &page.regions {
                    if reg.kind == RegionKind::TableCell {
                        if let (Some(si), Some(bi), Some(ri), Some(ci)) =
                            (reg.section_idx, reg.block_idx, reg.row_idx, reg.col_idx)
                        {
                            return CaretTarget::TableCell {
                                section_idx: si,
                                block_idx: bi,
                                row_idx: ri,
                                col_idx: ci,
                                para_idx: reg.para_idx.unwrap_or(0),
                                char_offset: 0,
                            };
                        }
                    } else if reg.kind == RegionKind::Paragraph {
                        if let (Some(si), Some(bi)) = (reg.section_idx, reg.block_idx) {
                            return CaretTarget::BodyParagraph {
                                section_idx: si,
                                block_idx: bi,
                                char_offset: 0,
                            };
                        }
                    }
                }
            }
        }
        CaretTarget::BodyParagraph {
            section_idx: 0,
            block_idx: 0,
            char_offset: 0,
        }
    }

    fn move_table_cell(&mut self, dir: i32) -> bool {
        let CaretTarget::TableCell {
            section_idx,
            block_idx,
            row_idx,
            col_idx,
            ..
        } = self.caret
        else {
            return false;
        };
        let Some(ref doc) = self.doc else {
            return false;
        };
        let Some(Block::Table(tbl)) = doc
            .sections
            .get(section_idx)
            .and_then(|s| s.blocks.get(block_idx))
        else {
            return false;
        };

        let mut coords: Vec<(usize, usize)> = Vec::new();
        for (r, row) in tbl.rows.iter().enumerate() {
            for (c, _) in row.cells.iter().enumerate() {
                coords.push((r, c));
            }
        }
        let Some(pos) = coords.iter().position(|&(r, c)| r == row_idx && c == col_idx) else {
            return false;
        };
        let next_pos = (pos as i32 + dir).clamp(0, coords.len().saturating_sub(1) as i32) as usize;
        let (nr, nc) = coords[next_pos];
        let next_len = tbl
            .rows
            .get(nr)
            .and_then(|r| r.cells.get(nc))
            .and_then(|cell| cell.blocks.first())
            .and_then(|b| match b {
                Block::Paragraph(p) => Some(flatten_para_text(p).chars().count()),
                _ => None,
            })
            .unwrap_or(0);
        self.caret = CaretTarget::TableCell {
            section_idx,
            block_idx,
            row_idx: nr,
            col_idx: nc,
            para_idx: 0,
            char_offset: next_len,
        };
        true
    }

    fn move_caret_delta(&mut self, delta: i32) {
        let max_len = self.current_text_len();
        let cur = self.caret_offset();
        let next = (cur as i32 + delta).clamp(0, max_len as i32) as usize;
        self.set_caret_offset(next);
    }

    fn caret_offset(&self) -> usize {
        match self.caret {
            CaretTarget::BodyParagraph { char_offset, .. }
            | CaretTarget::TableCell { char_offset, .. }
            | CaretTarget::Header { char_offset, .. }
            | CaretTarget::Footer { char_offset, .. } => char_offset,
        }
    }

    fn set_caret_offset(&mut self, off: usize) {
        match &mut self.caret {
            CaretTarget::BodyParagraph { char_offset, .. }
            | CaretTarget::TableCell { char_offset, .. }
            | CaretTarget::Header { char_offset, .. }
            | CaretTarget::Footer { char_offset, .. } => *char_offset = off,
        }
    }

    fn current_text_len(&self) -> usize {
        let Some(ref doc) = self.doc else { return 0 };
        match self.caret {
            CaretTarget::BodyParagraph {
                section_idx,
                block_idx,
                ..
            } => doc
                .sections
                .get(section_idx)
                .and_then(|s| s.blocks.get(block_idx))
                .and_then(|b| match b {
                    Block::Paragraph(p) => Some(flatten_para_text(p).chars().count()),
                    _ => None,
                })
                .unwrap_or(0),
            CaretTarget::TableCell {
                section_idx,
                block_idx,
                row_idx,
                col_idx,
                para_idx,
                ..
            } => doc
                .sections
                .get(section_idx)
                .and_then(|s| s.blocks.get(block_idx))
                .and_then(|b| match b {
                    Block::Table(t) => t
                        .rows
                        .get(row_idx)
                        .and_then(|r| r.cells.get(col_idx))
                        .and_then(|c| c.blocks.get(para_idx).or_else(|| c.blocks.first()))
                        .and_then(|cb| match cb {
                            Block::Paragraph(p) => Some(flatten_para_text(p).chars().count()),
                            _ => None,
                        }),
                    _ => None,
                })
                .unwrap_or(0),
            CaretTarget::Header { section_idx, .. } => self.hf_text_len(section_idx, EditZone::Header),
            CaretTarget::Footer { section_idx, .. } => self.hf_text_len(section_idx, EditZone::Footer),
        }
    }

    fn hf_text_len(&self, section_idx: usize, zone: EditZone) -> usize {
        let Some(ref doc) = self.doc else { return 0 };
        let Some(sect) = doc.sections.get(section_idx) else {
            return 0;
        };
        let blocks = if zone == EditZone::Header {
            sect.header_default.as_deref()
        } else {
            sect.footer_default.as_deref()
        };
        blocks
            .map(|b| flatten_blocks_text(b).chars().count())
            .unwrap_or(0)
    }

    fn mutate_current_text<F>(&mut self, f: F)
    where
        F: FnOnce(&mut String, &mut usize),
    {
        let mut off = self.caret_offset();
        let target = self.caret.clone();
        let Some(ref mut doc) = self.doc else { return };
        match target {
            CaretTarget::BodyParagraph {
                section_idx,
                block_idx,
                ..
            } => {
                if let Some(Block::Paragraph(p)) = doc
                    .sections
                    .get_mut(section_idx)
                    .and_then(|s| s.blocks.get_mut(block_idx))
                {
                    let mut text = flatten_para_text(p);
                    off = off.min(text.chars().count());
                    f(&mut text, &mut off);
                    write_text_into_paragraph(p, &text);
                }
            }
            CaretTarget::TableCell {
                section_idx,
                block_idx,
                row_idx,
                col_idx,
                para_idx,
                ..
            } => {
                if let Some(Block::Table(tbl)) = doc
                    .sections
                    .get_mut(section_idx)
                    .and_then(|s| s.blocks.get_mut(block_idx))
                {
                    if let Some(cell) = tbl
                        .rows
                        .get_mut(row_idx)
                        .and_then(|r| r.cells.get_mut(col_idx))
                    {
                        if let Some(Block::Paragraph(p)) = cell.blocks.get_mut(para_idx) {
                            let mut text = flatten_para_text(p);
                            off = off.min(text.chars().count());
                            f(&mut text, &mut off);
                            write_text_into_paragraph(p, &text);
                        }
                    }
                }
            }
            CaretTarget::Header { section_idx, .. } => {
                if let Some(sect) = doc.sections.get_mut(section_idx) {
                    if let Some(ref mut blks) = sect.header_default {
                        let mut text = flatten_blocks_text(blks);
                        off = off.min(text.chars().count());
                        f(&mut text, &mut off);
                        write_text_into_blocks(blks, &text);
                    }
                }
            }
            CaretTarget::Footer { section_idx, .. } => {
                if let Some(sect) = doc.sections.get_mut(section_idx) {
                    if let Some(ref mut blks) = sect.footer_default {
                        let mut text = flatten_blocks_text(blks);
                        off = off.min(text.chars().count());
                        f(&mut text, &mut off);
                        write_text_into_blocks(blks, &text);
                    }
                }
            }
        }
        self.set_caret_offset(off);
    }

    fn compute_caret_visual(&self) -> CaretVisual {
        let formatting = self.current_formatting();
        let fallback = CaretVisual {
            page_index: 0,
            x: 48.0,
            y: 48.0,
            height: 16.0,
            zone: self.zone,
            active_cell_rect: None,
            can_undo: !self.undo_stack.is_empty(),
            can_redo: !self.redo_stack.is_empty(),
            formatting: formatting.clone(),
        };
        let Some(ref layout_res) = self.layout else {
            return fallback;
        };

        let off = self.caret_offset();
        let mut first_match: Option<(usize, &crate::engine::model::EditableRegion)> = None;
        let mut exact_match: Option<(usize, &crate::engine::model::EditableRegion)> = None;

        for page in &layout_res.pages {
            for reg in &page.regions {
                let matched = match self.caret {
                    CaretTarget::TableCell {
                        section_idx,
                        block_idx,
                        row_idx,
                        col_idx,
                        para_idx,
                        ..
                    } => {
                        reg.kind == RegionKind::TableCell
                            && reg.section_idx == Some(section_idx)
                            && reg.block_idx == Some(block_idx)
                            && reg.row_idx == Some(row_idx)
                            && reg.col_idx == Some(col_idx)
                            && reg.para_idx.unwrap_or(0) == para_idx
                    }
                    CaretTarget::BodyParagraph {
                        section_idx,
                        block_idx,
                        ..
                    } => {
                        reg.kind == RegionKind::Paragraph
                            && reg.section_idx == Some(section_idx)
                            && reg.block_idx == Some(block_idx)
                    }
                    CaretTarget::Header { section_idx, .. } => {
                        reg.kind == RegionKind::Header && reg.section_idx == Some(section_idx)
                    }
                    CaretTarget::Footer { section_idx, .. } => {
                        reg.kind == RegionKind::Footer && reg.section_idx == Some(section_idx)
                    }
                };
                if matched {
                    if first_match.is_none() {
                        first_match = Some((page.page_index, reg));
                    }
                    let seg_start = reg
                        .lines
                        .first()
                        .and_then(|l| l.spans.first())
                        .map(|s| s.char_start);
                    let seg_end = reg
                        .lines
                        .last()
                        .and_then(|l| l.spans.last())
                        .map(|s| s.char_end);
                    if let (Some(s0), Some(s1)) = (seg_start, seg_end) {
                        if off >= s0 && off <= s1 {
                            exact_match = Some((page.page_index, reg));
                            break;
                        }
                    }
                }
            }
            if exact_match.is_some() {
                break;
            }
        }

        if let Some((page_index, reg)) = exact_match.or(first_match) {
            let (cx, cy, ch) = compute_caret_xy_in_region(reg, off);
            let cell_rect = if reg.kind == RegionKind::TableCell {
                Some(reg.cell_rect.unwrap_or_else(|| Rect::new(reg.x, reg.y, reg.w, reg.h)))
            } else {
                None
            };
            return CaretVisual {
                page_index,
                x: cx,
                y: cy,
                height: ch,
                zone: self.zone,
                active_cell_rect: cell_rect,
                can_undo: !self.undo_stack.is_empty(),
                can_redo: !self.redo_stack.is_empty(),
                formatting,
            };
        }
        fallback
    }

    fn snapshot(&self) -> Result<SessionSnapshot, String> {
        let Some(ref layout_res) = self.layout else {
            return Err("No hay layout activo".to_string());
        };
        Ok(SessionSnapshot {
            layout: layout_res.clone(),
            caret: self.compute_caret_visual(),
        })
    }
}

// ---------------------------------------------------------------------------
// Helpers de texto, hit-testing y coordenadas de cursor usando FontMetricsEngine
// ---------------------------------------------------------------------------

fn first_run_flag<F: Fn(&Run) -> bool>(p: &Paragraph, pred: F) -> bool {
    p.inlines
        .iter()
        .find_map(|i| match i {
            InlineItem::Text(r) => Some(pred(r)),
            _ => None,
        })
        .unwrap_or(false)
}

fn for_each_run_mut<F: FnMut(&mut Run)>(p: &mut Paragraph, mut f: F) {
    let mut any = false;
    for item in &mut p.inlines {
        if let InlineItem::Text(r) = item {
            f(r);
            any = true;
        }
    }
    if !any {
        let mut r = Run {
            text: String::new(),
            font: p.default_font.clone(),
            size: p.default_font_size,
            bold: false,
            italic: false,
            underline: false,
            strike: false,
            color: "#000000".to_string(),
            highlight: None,
            vert_align: VertAlign::Baseline,
            all_caps: false,
            letter_spacing: 0.0,
        };
        f(&mut r);
        p.inlines.push(InlineItem::Text(r));
    }
}

fn char_to_byte(s: &str, char_idx: usize) -> usize {
    s.char_indices()
        .nth(char_idx)
        .map(|(b, _)| b)
        .unwrap_or(s.len())
}

fn dist_to_rect(px: f32, py: f32, x: f32, y: f32, w: f32, h: f32) -> f32 {
    let dx = if px < x {
        x - px
    } else if px > x + w {
        px - (x + w)
    } else {
        0.0
    };
    let dy = if py < y {
        y - py
    } else if py > y + h {
        py - (y + h)
    } else {
        0.0
    };
    (dx * dx + dy * dy).sqrt()
}

fn flatten_para_text(p: &Paragraph) -> String {
    let mut s = String::new();
    for item in &p.inlines {
        match item {
            InlineItem::Text(r) => s.push_str(&r.text),
            InlineItem::Tab { .. } => s.push('\t'),
            InlineItem::LineBreak => s.push('\n'),
            _ => {}
        }
    }
    s
}

fn flatten_blocks_text(blocks: &[Block]) -> String {
    let mut parts = Vec::new();
    for blk in blocks {
        if let Block::Paragraph(p) = blk {
            parts.push(flatten_para_text(p));
        }
    }
    parts.join("\n")
}

fn insert_in_paragraph_runs(p: &mut Paragraph, char_offset: usize, insert_str: &str) {
    if insert_str.is_empty() {
        return;
    }
    if insert_str == "\n" {
        // Insertar salto de línea preservando runs adyacentes
        let mut cursor = 0usize;
        for idx in 0..p.inlines.len() {
            match &mut p.inlines[idx] {
                InlineItem::Text(r) => {
                    let len = r.text.chars().count();
                    if char_offset <= cursor + len {
                        let local = char_offset - cursor;
                        let byte = char_to_byte(&r.text, local);
                        let tail = r.text.split_off(byte);
                        let mut tail_run = r.clone();
                        tail_run.text = tail;
                        p.inlines.insert(idx + 1, InlineItem::LineBreak);
                        if !tail_run.text.is_empty() {
                            p.inlines.insert(idx + 2, InlineItem::Text(tail_run));
                        }
                        return;
                    }
                    cursor += len;
                }
                InlineItem::Tab { .. } | InlineItem::LineBreak => {
                    if char_offset <= cursor {
                        p.inlines.insert(idx, InlineItem::LineBreak);
                        return;
                    }
                    cursor += 1;
                }
                _ => {}
            }
        }
        p.inlines.push(InlineItem::LineBreak);
        return;
    }

    let mut cursor = 0usize;
    let mut last_text_idx: Option<usize> = None;
    for idx in 0..p.inlines.len() {
        match &mut p.inlines[idx] {
            InlineItem::Text(r) => {
                let len = r.text.chars().count();
                if char_offset <= cursor + len {
                    let local = char_offset - cursor;
                    let byte = char_to_byte(&r.text, local);
                    r.text.insert_str(byte, insert_str);
                    return;
                }
                cursor += len;
                last_text_idx = Some(idx);
            }
            InlineItem::Tab { .. } | InlineItem::LineBreak => {
                cursor += 1;
            }
            _ => {}
        }
    }
    if let Some(idx) = last_text_idx {
        if let InlineItem::Text(r) = &mut p.inlines[idx] {
            r.text.push_str(insert_str);
            return;
        }
    }
    p.inlines.push(InlineItem::Text(Run {
        text: insert_str.to_string(),
        font: p.default_font.clone(),
        size: p.default_font_size,
        bold: false,
        italic: false,
        underline: false,
        strike: false,
        color: "#000000".to_string(),
        highlight: None,
        vert_align: VertAlign::Baseline,
        all_caps: false,
        letter_spacing: 0.0,
    }));
}

fn delete_char_in_paragraph_runs(p: &mut Paragraph, char_idx: usize) -> bool {
    let mut cursor = 0usize;
    for idx in 0..p.inlines.len() {
        match &mut p.inlines[idx] {
            InlineItem::Text(r) => {
                let len = r.text.chars().count();
                if char_idx < cursor + len {
                    let local = char_idx - cursor;
                    let start = char_to_byte(&r.text, local);
                    let end = char_to_byte(&r.text, local + 1);
                    r.text.drain(start..end);
                    return true;
                }
                cursor += len;
            }
            InlineItem::Tab { .. } | InlineItem::LineBreak => {
                if char_idx == cursor {
                    p.inlines.remove(idx);
                    return true;
                }
                cursor += 1;
            }
            _ => {}
        }
    }
    false
}

fn write_text_into_paragraph(p: &mut Paragraph, text: &str) {
    let template_run = p
        .inlines
        .iter()
        .find_map(|i| match i {
            InlineItem::Text(r) => Some(r.clone()),
            _ => None,
        })
        .unwrap_or_else(|| Run {
            text: String::new(),
            font: p.default_font.clone(),
            size: p.default_font_size,
            bold: false,
            italic: false,
            underline: false,
            strike: false,
            color: "#000000".to_string(),
            highlight: None,
            vert_align: VertAlign::Baseline,
            all_caps: false,
            letter_spacing: 0.0,
        });

    p.inlines.clear();
    let lines: Vec<&str> = text.split('\n').collect();
    for (idx, line) in lines.iter().enumerate() {
        if idx > 0 {
            p.inlines.push(InlineItem::LineBreak);
        }
        if !line.is_empty() {
            let mut r = template_run.clone();
            r.text = (*line).to_string();
            p.inlines.push(InlineItem::Text(r));
        }
    }
}

fn write_text_into_blocks(blocks: &mut Vec<Block>, text: &str) {
    if blocks.is_empty() {
        blocks.push(Block::Paragraph(empty_styled_paragraph(
            "Arial",
            14.0,
            "#000000",
            TextAlign::Left,
        )));
    }
    if let Some(Block::Paragraph(first)) = blocks.first_mut() {
        write_text_into_paragraph(first, text);
    }
    if blocks.len() > 1 {
        blocks.truncate(1);
    }
}

fn empty_styled_paragraph(font: &str, size: f32, color: &str, align: TextAlign) -> Paragraph {
    Paragraph {
        align,
        space_before: 0.0,
        space_after: 0.0,
        line_height: None,
        line_height_exact: false,
        line_multiple: 1.15,
        indent_left: 0.0,
        indent_right: 0.0,
        indent_first_line: 0.0,
        list_num_id: None,
        list_ilvl: 0,
        list_bullet: None,
        list_is_ordered: false,
        shading: None,
        borders: BorderSet::default(),
        tabs: Vec::new(),
        keep_next: false,
        keep_lines: false,
        page_break_before: false,
        inlines: vec![InlineItem::Text(Run {
            text: String::new(),
            font: font.to_string(),
            size,
            bold: false,
            italic: false,
            underline: false,
            strike: false,
            color: color.to_string(),
            highlight: None,
            vert_align: VertAlign::Baseline,
            all_caps: false,
            letter_spacing: 0.0,
        })],
        floats: Vec::new(),
        default_font: font.to_string(),
        default_font_size: size,
    }
}

/// Reemplaza apariciones de palabra completa dentro de los runs de texto de un párrafo.
fn replace_word_in_para(p: &mut Paragraph, word: &str, replacement: &str) {
    for item in &mut p.inlines {
        if let InlineItem::Text(r) = item {
            if !r.text.contains(word) {
                continue;
            }
            let mut out = String::with_capacity(r.text.len());
            let mut rest = r.text.as_str();
            while let Some(pos) = rest.find(word) {
                let before = rest[..pos].chars().next_back();
                let after = rest[pos + word.len()..].chars().next();
                let boundary = !before.map_or(false, |c| c.is_alphanumeric())
                    && !after.map_or(false, |c| c.is_alphanumeric());
                out.push_str(&rest[..pos]);
                out.push_str(if boundary { replacement } else { word });
                rest = &rest[pos + word.len()..];
            }
            out.push_str(rest);
            r.text = out;
        }
    }
}

fn replace_fonts_in_blocks(blocks: &mut [Block], set: &std::collections::HashSet<String>, fallback: &str) {
    for b in blocks {
        match b {
            Block::Paragraph(p) => {
                for item in &mut p.inlines {
                    match item {
                        InlineItem::Text(r) => {
                            if set.contains(&r.font.trim().to_lowercase()) {
                                r.font = fallback.to_string();
                            }
                        }
                        InlineItem::Tab { font, .. } => {
                            if set.contains(&font.trim().to_lowercase()) {
                                *font = fallback.to_string();
                            }
                        }
                        _ => {}
                    }
                }
            }
            Block::Table(tbl) => {
                for row in &mut tbl.rows {
                    for cell in &mut row.cells {
                        replace_fonts_in_blocks(&mut cell.blocks, set, fallback);
                    }
                }
            }
        }
    }
}

fn replace_word_in_blocks(blocks: &mut [Block], word: &str, replacement: &str) {
    for b in blocks {
        match b {
            Block::Paragraph(p) => replace_word_in_para(p, word, replacement),
            Block::Table(tbl) => {
                for row in &mut tbl.rows {
                    for cell in &mut row.cells {
                        replace_word_in_blocks(&mut cell.blocks, word, replacement);
                    }
                }
            }
        }
    }
}

fn recount_doc_words(doc: &LoomaDoc) -> (usize, usize) {
    let mut words = 0usize;
    let mut chars = 0usize;
    for s in &doc.sections {
        for b in &s.blocks {
            match b {
                Block::Paragraph(p) => {
                    let t = flatten_para_text(p);
                    words += t.split_whitespace().count();
                    chars += t.chars().count();
                }
                Block::Table(tbl) => {
                    for row in &tbl.rows {
                        for cell in &row.cells {
                            let t = flatten_blocks_text(&cell.blocks);
                            words += t.split_whitespace().count();
                            chars += t.chars().count();
                        }
                    }
                }
            }
        }
    }
    (words, chars)
}

/// Divide el texto de una región en líneas visuales usando `FontMetricsEngine` para hit-testing y caret.
fn wrap_region_lines(reg: &crate::engine::model::EditableRegion) -> Vec<(usize, String, f32)> {
    let fonts = FontMetricsEngine::global();
    let avail_w = (reg.w - reg.pad_left - reg.pad_right).max(16.0);
    let mut result: Vec<(usize, String, f32)> = Vec::new();
    let mut global_char_idx = 0usize;

    for raw_line in reg.text.split('\n') {
        let mut cur = String::new();
        let mut cur_w = 0.0f32;
        let mut line_start = global_char_idx;

        for ch in raw_line.chars() {
            let cw = fonts.measure_char(&reg.font, reg.bold, reg.italic, reg.size, ch);
            if !cur.is_empty() && cur_w + cw > avail_w {
                result.push((line_start, std::mem::take(&mut cur), cur_w));
                cur_w = 0.0;
                line_start = global_char_idx;
            }
            cur.push(ch);
            cur_w += cw;
            global_char_idx += 1;
        }
        result.push((line_start, cur, cur_w));
        global_char_idx += 1; // '\n'
    }

    if result.is_empty() {
        result.push((0, String::new(), 0.0));
    }
    result
}

fn compute_char_offset_in_region(
    reg: &crate::engine::model::EditableRegion,
    click_x: f32,
    click_y: f32,
) -> usize {
    let fonts = FontMetricsEngine::global();

    // Camino principal (patrón WordCraft `Placed::Lines`): usar las líneas y spans exactos del layout
    if !reg.lines.is_empty() {
        let ln = reg
            .lines
            .iter()
            .find(|l| click_y >= l.y && click_y <= l.y + l.height)
            .or_else(|| {
                reg.lines.iter().min_by(|a, b| {
                    let da = if click_y < a.y {
                        a.y - click_y
                    } else if click_y > a.y + a.height {
                        click_y - (a.y + a.height)
                    } else {
                        0.0
                    };
                    let db = if click_y < b.y {
                        b.y - click_y
                    } else if click_y > b.y + b.height {
                        click_y - (b.y + b.height)
                    } else {
                        0.0
                    };
                    da.total_cmp(&db)
                })
            })
            .unwrap();

        if ln.spans.is_empty() {
            return 0;
        }
        if click_x <= ln.spans[0].x {
            return ln.spans[0].char_start;
        }
        for span in &ln.spans {
            if click_x <= span.x + span.w {
                if span.text == "\t" {
                    return if click_x < span.x + span.w * 0.5 {
                        span.char_start
                    } else {
                        span.char_end
                    };
                }
                let mut x = span.x;
                let mut offset = span.char_start;
                for ch in span.text.chars() {
                    let cw = fonts.measure_char(&span.font, span.bold, span.italic, span.size, ch);
                    if click_x < x + cw * 0.5 {
                        return offset;
                    }
                    x += cw;
                    offset += 1;
                }
                return span.char_end;
            }
        }
        return ln.spans.last().map(|s| s.char_end).unwrap_or(0);
    }

    // Fallback para regiones sin líneas colocadas (p. ej. encabezado/pie vacío)
    let lines = wrap_region_lines(reg);
    let line_h = (reg.size * reg.line_height.max(1.12)).max(14.0);
    let total_h = lines.len() as f32 * line_h;
    let avail_h = (reg.h - reg.pad_top - reg.pad_bottom).max(0.0);
    let top_y = reg.y
        + reg.pad_top
        + match reg.v_align.as_str() {
            "center" => ((avail_h - total_h) * 0.5).max(0.0),
            "bottom" => (avail_h - total_h).max(0.0),
            _ => 0.0,
        };

    let line_idx = (((click_y - top_y) / line_h).floor() as isize)
        .clamp(0, lines.len().saturating_sub(1) as isize) as usize;
    let (line_start, ref line_str, line_w) = lines[line_idx];
    let avail_w = (reg.w - reg.pad_left - reg.pad_right).max(16.0);
    let start_x = reg.x
        + reg.pad_left
        + match reg.align.as_str() {
            "center" => ((avail_w - line_w) * 0.5).max(0.0),
            "right" => (avail_w - line_w).max(0.0),
            _ => 0.0,
        };

    let mut x = start_x;
    let mut offset = line_start;
    for ch in line_str.chars() {
        let cw = fonts.measure_char(&reg.font, reg.bold, reg.italic, reg.size, ch);
        if click_x < x + cw * 0.5 {
            return offset;
        }
        x += cw;
        offset += 1;
    }
    offset
}

fn compute_caret_xy_in_region(
    reg: &crate::engine::model::EditableRegion,
    target_offset: usize,
) -> (f32, f32, f32) {
    let fonts = FontMetricsEngine::global();

    // Camino principal (patrón WordCraft `Placed::Lines`): posición 1:1 con el SVG renderizado
    if !reg.lines.is_empty() {
        let mut chosen = reg.lines.last().unwrap();
        for ln in &reg.lines {
            if let (Some(first), Some(last)) = (ln.spans.first(), ln.spans.last()) {
                if target_offset <= last.char_end && target_offset >= first.char_start {
                    chosen = ln;
                    break;
                }
                if target_offset < first.char_start {
                    chosen = ln;
                    break;
                }
            }
        }
        if chosen.spans.is_empty() {
            return (chosen.start_x, chosen.y, (reg.size * 1.12).clamp(12.0, 32.0));
        }
        for span in &chosen.spans {
            if target_offset <= span.char_end {
                let h = (span.size * 1.12).clamp(12.0, 32.0);
                if target_offset <= span.char_start {
                    return (span.x, chosen.y, h);
                }
                if span.text == "\t" {
                    return (span.x + span.w, chosen.y, h);
                }
                let rel = target_offset.saturating_sub(span.char_start);
                let prefix: String = span.text.chars().take(rel).collect();
                let dx = fonts.measure_text(&span.font, span.bold, span.italic, span.size, &prefix);
                return (span.x + dx, chosen.y, h);
            }
        }
        let last = chosen.spans.last().unwrap();
        return (last.x + last.w, chosen.y, (last.size * 1.12).clamp(12.0, 32.0));
    }

    let lines = wrap_region_lines(reg);
    let line_h = (reg.size * reg.line_height.max(1.12)).max(14.0);
    let total_h = lines.len() as f32 * line_h;
    let avail_h = (reg.h - reg.pad_top - reg.pad_bottom).max(0.0);
    let top_y = reg.y
        + reg.pad_top
        + match reg.v_align.as_str() {
            "center" => ((avail_h - total_h) * 0.5).max(0.0),
            "bottom" => (avail_h - total_h).max(0.0),
            _ => 0.0,
        };
    let avail_w = (reg.w - reg.pad_left - reg.pad_right).max(16.0);

    let mut chosen_idx = lines.len().saturating_sub(1);
    for (idx, (start, text, _)) in lines.iter().enumerate() {
        let end = start + text.chars().count();
        if target_offset <= end {
            chosen_idx = idx;
            break;
        }
    }

    let (line_start, ref line_str, line_w) = lines[chosen_idx];
    let start_x = reg.x
        + reg.pad_left
        + match reg.align.as_str() {
            "center" => ((avail_w - line_w) * 0.5).max(0.0),
            "right" => (avail_w - line_w).max(0.0),
            _ => 0.0,
        };

    let rel_chars = target_offset.saturating_sub(line_start);
    let prefix: String = line_str.chars().take(rel_chars).collect();
    let dx = fonts.measure_text(&reg.font, reg.bold, reg.italic, reg.size, &prefix);
    let cy = top_y + chosen_idx as f32 * line_h;
    (start_x + dx, cy, (reg.size * 1.12).clamp(12.0, 32.0))
}

#[cfg(test)]
mod proofing_tests {
    use super::*;

    fn texts(snap: &SessionSnapshot) -> String {
        use crate::engine::model::DisplayItem;
        let mut out = String::new();
        for pg in &snap.layout.pages {
            for it in &pg.content {
                if let DisplayItem::Text { text, .. } = it {
                    out.push_str(text);
                    out.push(' ');
                }
            }
        }
        out
    }

    /// «Cambiar todas» reemplaza solo palabras completas, en todo el documento (se omite si falta el archivo de muestra).
    #[test]
    fn replace_all_words_changes_whole_words_everywhere() {
        let Ok(bytes) = std::fs::read(r"C:\Users\ctofa\Downloads\Videojuegos_Tendencia_2026-v3.docx") else { return };
        let mut s = EditorSession::default();
        let before = texts(&s.open_docx(&bytes).unwrap());
        let count = before.matches("videojuegos").count();
        assert!(count > 0, "la muestra debe contener la palabra");
        let after = texts(&s.apply_edit(EditOp::ReplaceAllWords { word: "videojuegos".into(), replacement: "juegosXQ".into() }).unwrap());
        assert!(after.matches("juegosXQ").count() >= 1);
        assert!(after.matches("videojuegos").count() < count, "debe reemplazar apariciones");
    }

    /// Abrir no revisa nada; revisar páginas es incremental y rápido (se omite si no existe el archivo de muestra).
    #[test]
    fn open_is_instant_and_proofing_is_incremental() {
        let Ok(bytes) = std::fs::read(r"C:\Users\ctofa\Downloads\Videojuegos_Tendencia_2026-v3.docx") else { return };
        crate::commands::spellcheck::load_dictionaries_blocking();
        let mut s = EditorSession::default();
        let t = std::time::Instant::now();
        let snap = s.open_docx(&bytes).unwrap();
        let open_ms = t.elapsed().as_millis();
        assert!(snap.layout.pages.iter().all(|p| p.proof_marks.is_empty()), "al abrir no debe haber revisión");
        assert!(open_ms < 3000, "abrir tardó {open_ms} ms");

        let t = std::time::Instant::now();
        let first = s.proof_pages(vec![0], vec![0]);
        let first_ms = t.elapsed().as_millis();
        println!("página 0 revisada en {first_ms} ms con {} marcas", first[0].marks.len());
        assert!(first_ms < 1500);
        assert!(!first[0].marks.is_empty());
    }

    /// «Sustituir por Arial» cambia las fuentes indicadas en cuerpo, tablas, encabezado y pie
    /// (se omite si `LOOMA_FONT_DOCX` no apunta a una muestra).
    #[test]
    fn replace_fonts_swaps_missing_fonts() {
        let Ok(path) = std::env::var("LOOMA_FONT_DOCX") else { return };
        let bytes = std::fs::read(path).expect("muestra");
        let mut s = EditorSession::default();
        s.open_docx(&bytes).unwrap();
        let fonts = |s: &EditorSession| -> String {
            let d = s.doc.as_ref().unwrap();
            format!("{:?}", d.sections.iter().map(|x| (&x.blocks, &x.header_default, &x.footer_default)).collect::<Vec<_>>())
        };
        assert!(fonts(&s).contains("Zzyzx Test"), "la muestra debe usar la fuente de prueba");
        assert!(s.doc.as_ref().unwrap().used_fonts.iter().any(|f| f == "Zzyzx Test"));
        s.apply_edit(EditOp::ReplaceFonts { fonts: vec!["zzyzx test".into()], fallback: "Arial".into() }).unwrap();
        assert!(!fonts(&s).contains("Zzyzx Test"), "no debe quedar la fuente sustituida");
        assert!(!s.doc.as_ref().unwrap().used_fonts.iter().any(|f| f == "Zzyzx Test"));
    }
}
