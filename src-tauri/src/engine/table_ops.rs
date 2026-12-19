//! Operaciones estructurales de tabla basadas en la CUADRÍCULA (grid), no en el índice de celda.
//!
//! Una celda puede abarcar varias columnas (`grid_span`) o varias filas (`v_merge`), por lo que
//! "la columna N" y "la celda N de la fila" dejan de ser lo mismo en cuanto hay celdas
//! combinadas (algo habitual en .docx importados). Estas funciones siguen el modelo de Wordcraft
//! (`doc/src/table.rs`): insertar/eliminar filas y columnas respeta los merges, combinar suma
//! spans y divide restaura la cuadrícula.

use crate::engine::model::{Block, Paragraph, Table, TableCell, TableRow, VMerge};

pub const MAX_COLS: usize = 63;
pub const MAX_ROWS: usize = 32767;

fn span(c: &TableCell) -> usize {
    c.grid_span.max(1)
}

/// Columna de cuadrícula en la que empieza la celda `ci` de la fila.
pub fn grid_start(row: &TableRow, ci: usize) -> usize {
    row.cells.iter().take(ci).map(span).sum()
}

/// Índice de la celda de la fila que cubre la columna de cuadrícula `g`.
pub fn cell_at_grid(row: &TableRow, g: usize) -> Option<usize> {
    let mut start = 0;
    for (i, c) in row.cells.iter().enumerate() {
        let end = start + span(c);
        if g >= start && g < end {
            return Some(i);
        }
        start = end;
    }
    None
}

/// Número real de columnas de cuadrícula (la mayor entre `grid_cols` y la suma de spans).
pub fn grid_count(tbl: &Table) -> usize {
    let spans = tbl
        .rows
        .iter()
        .map(|r| r.cells.iter().map(span).sum::<usize>())
        .max()
        .unwrap_or(0);
    tbl.grid_cols.len().max(spans)
}

/// Garantiza que `grid_cols` cubra todas las columnas usadas por las filas.
pub fn normalize_grid(tbl: &mut Table) {
    let need = grid_count(tbl);
    let fill = tbl.grid_cols.last().copied().unwrap_or(100.0);
    while tbl.grid_cols.len() < need {
        tbl.grid_cols.push(fill);
    }
}

/// Recalcula el ancho de cada celda a partir de la cuadrícula.
pub fn resync_widths(tbl: &mut Table) {
    normalize_grid(tbl);
    let grid = tbl.grid_cols.clone();
    for row in &mut tbl.rows {
        let mut g = 0;
        for cell in &mut row.cells {
            let s = span(cell);
            let w: f32 = (g..g + s).map(|i| grid.get(i).copied().unwrap_or(0.0)).sum();
            cell.width = Some(w);
            g += s;
        }
    }
}

fn blank_cell(like: &TableCell, width: f32, make_para: &dyn Fn() -> Paragraph) -> TableCell {
    TableCell {
        width: Some(width),
        grid_span: 1,
        v_merge: VMerge::None,
        v_align: like.v_align,
        margins: like.margins,
        shading: like.shading.clone(),
        borders: like.borders.clone(),
        blocks: vec![Block::Paragraph(make_para())],
    }
}

fn is_blank_block(b: &Block) -> bool {
    match b {
        Block::Paragraph(p) => p.inlines.iter().all(|i| match i {
            crate::engine::model::InlineItem::Text(r) => r.text.trim().is_empty(),
            _ => false,
        }),
        Block::Table(_) => false,
    }
}

/// Inserta una fila nueva sobre/bajo la fila `r`. Devuelve el índice de la fila nueva.
pub fn insert_row(
    tbl: &mut Table,
    r: usize,
    below: bool,
    make_para: &dyn Fn() -> Paragraph,
) -> Option<usize> {
    if tbl.rows.is_empty() || r >= tbl.rows.len() || tbl.rows.len() >= MAX_ROWS {
        return None;
    }
    let at = if below { r + 1 } else { r };
    let mut new_row = tbl.rows[r].clone();
    new_row.is_header = false;
    for (ci, cell) in new_row.cells.iter_mut().enumerate() {
        let g = grid_start(&tbl.rows[r], ci);
        // La celda queda DENTRO de una combinación vertical si la fila que quedará debajo
        // continúa la combinación en esa misma columna.
        let inside_merge = tbl
            .rows
            .get(at)
            .and_then(|below_row| cell_at_grid(below_row, g).map(|i| &below_row.cells[i]))
            .map(|c| c.v_merge == VMerge::Continue)
            .unwrap_or(false);
        cell.v_merge = if inside_merge { VMerge::Continue } else { VMerge::None };
        cell.blocks = vec![Block::Paragraph(make_para())];
    }
    tbl.rows.insert(at, new_row);
    Some(at)
}

/// Elimina la fila `r` conservando las combinaciones verticales que empezaban en ella.
pub fn delete_row(tbl: &mut Table, r: usize) -> bool {
    if tbl.rows.len() <= 1 || r >= tbl.rows.len() {
        return false;
    }
    let starts: Vec<(usize, usize)> = tbl.rows[r]
        .cells
        .iter()
        .enumerate()
        .filter(|(_, c)| c.v_merge == VMerge::Restart)
        .map(|(ci, c)| (grid_start(&tbl.rows[r], ci), span(c)))
        .collect();
    let removed = tbl.rows.remove(r);
    for (g, _) in starts {
        // La primera celda "Continue" que queda ahora en `r` pasa a iniciar la combinación.
        let Some(row) = tbl.rows.get_mut(r) else { continue };
        let Some(ci) = cell_at_grid(row, g) else { continue };
        if row.cells[ci].v_merge == VMerge::Continue {
            // Conserva el contenido de la celda eliminada en la nueva celda inicial.
            let src_ci = cell_at_grid(&removed, g);
            if let Some(src) = src_ci {
                let keep: Vec<Block> = removed.cells[src]
                    .blocks
                    .iter()
                    .filter(|b| !is_blank_block(b))
                    .cloned()
                    .collect();
                if !keep.is_empty() {
                    row.cells[ci].blocks = keep;
                }
            }
            row.cells[ci].v_merge = VMerge::Restart;
        }
    }
    // Una combinación de una sola fila deja de ser combinación.
    clean_orphan_merges(tbl);
    true
}

/// Convierte en `None` los `Restart` sin ningún `Continue` debajo y los `Continue` sin inicio.
pub fn clean_orphan_merges(tbl: &mut Table) {
    let rows = tbl.rows.len();
    for r in 0..rows {
        for ci in 0..tbl.rows[r].cells.len() {
            let g = grid_start(&tbl.rows[r], ci);
            let kind = tbl.rows[r].cells[ci].v_merge;
            match kind {
                VMerge::Restart => {
                    let continues = tbl
                        .rows
                        .get(r + 1)
                        .and_then(|nr| cell_at_grid(nr, g).map(|i| nr.cells[i].v_merge))
                        == Some(VMerge::Continue);
                    if !continues {
                        tbl.rows[r].cells[ci].v_merge = VMerge::None;
                    }
                }
                VMerge::Continue => {
                    let has_start = r > 0
                        && tbl
                            .rows
                            .get(r - 1)
                            .and_then(|pr| cell_at_grid(pr, g).map(|i| pr.cells[i].v_merge))
                            .map(|m| m == VMerge::Restart || m == VMerge::Continue)
                            .unwrap_or(false);
                    if !has_start {
                        tbl.rows[r].cells[ci].v_merge = VMerge::None;
                    }
                }
                VMerge::None => {}
            }
        }
    }
}

/// Inserta una columna a la izquierda/derecha de la columna de cuadrícula `g` (la del cursor).
/// Devuelve la columna de cuadrícula donde quedó la nueva.
pub fn insert_col(
    tbl: &mut Table,
    g: usize,
    right: bool,
    make_para: &dyn Fn() -> Paragraph,
) -> Option<usize> {
    normalize_grid(tbl);
    if tbl.grid_cols.is_empty() || grid_count(tbl) >= MAX_COLS {
        return None;
    }
    let g = g.min(tbl.grid_cols.len() - 1);
    let w = tbl.grid_cols[g];
    // Frontera de cuadrícula donde se inserta: al inicio o al final de la columna `g`.
    let boundary = if right { g + 1 } else { g };
    for row in &mut tbl.rows {
        let mut start = 0;
        let mut insert_at = row.cells.len();
        let mut widened = false;
        for (i, c) in row.cells.iter_mut().enumerate() {
            let end = start + span(c);
            if start < boundary && boundary < end {
                // La frontera cae dentro de una celda combinada: se ensancha.
                c.grid_span = span(c) + 1;
                widened = true;
                break;
            }
            if start >= boundary {
                insert_at = i;
                break;
            }
            start = end;
        }
        if widened {
            continue;
        }
        let like_idx = insert_at
            .saturating_sub(if right { 1 } else { 0 })
            .min(row.cells.len().saturating_sub(1));
        let like = row.cells.get(like_idx).cloned();
        if let Some(like) = like {
            let new_cell = blank_cell(&like, w, make_para);
            row.cells.insert(insert_at.min(row.cells.len()), new_cell);
        }
    }
    tbl.grid_cols.insert(boundary.min(tbl.grid_cols.len()), w);
    resync_widths(tbl);
    Some(boundary)
}

/// Elimina la columna de cuadrícula `g`. Las celdas que la abarcan encogen; las de ancho 1 se quitan.
pub fn delete_col(tbl: &mut Table, g: usize) -> bool {
    normalize_grid(tbl);
    if tbl.grid_cols.len() <= 1 || g >= tbl.grid_cols.len() {
        return false;
    }
    for row in &mut tbl.rows {
        if let Some(ci) = cell_at_grid(row, g) {
            if span(&row.cells[ci]) > 1 {
                row.cells[ci].grid_span = span(&row.cells[ci]) - 1;
            } else {
                row.cells.remove(ci);
            }
        }
    }
    tbl.grid_cols.remove(g);
    tbl.rows.retain(|r| !r.cells.is_empty());
    if tbl.rows.is_empty() {
        return false;
    }
    clean_orphan_merges(tbl);
    resync_widths(tbl);
    true
}

/// Fija el ancho de la columna de cuadrícula `g`.
pub fn set_col_width(tbl: &mut Table, g: usize, width: f32) -> bool {
    normalize_grid(tbl);
    if g >= tbl.grid_cols.len() {
        return false;
    }
    tbl.preferred_width_pct = None;
    tbl.grid_cols[g] = width;
    resync_widths(tbl);
    true
}

/// Combina la celda `(r, ci)` con la de su derecha; si no existe, con la de debajo.
/// Devuelve `true` si cambió algo.
pub fn merge(tbl: &mut Table, r: usize, ci: usize, make_para: &dyn Fn() -> Paragraph) -> bool {
    if r >= tbl.rows.len() || ci >= tbl.rows[r].cells.len() {
        return false;
    }
    let can_right = ci + 1 < tbl.rows[r].cells.len()
        && tbl.rows[r].cells[ci].v_merge == VMerge::None
        && tbl.rows[r].cells[ci + 1].v_merge == VMerge::None;
    if can_right {
        let right = tbl.rows[r].cells.remove(ci + 1);
        let cell = &mut tbl.rows[r].cells[ci];
        cell.grid_span = span(cell) + span(&right);
        cell.width = Some(cell.width.unwrap_or(0.0) + right.width.unwrap_or(0.0));
        let extra: Vec<Block> = right.blocks.into_iter().filter(|b| !is_blank_block(b)).collect();
        if !extra.is_empty() {
            if cell.blocks.iter().all(is_blank_block) {
                cell.blocks = extra;
            } else {
                cell.blocks.extend(extra);
            }
        }
        return true;
    }
    merge_down(tbl, r, ci, make_para)
}

fn merge_down(tbl: &mut Table, r: usize, ci: usize, make_para: &dyn Fn() -> Paragraph) -> bool {
    let g = grid_start(&tbl.rows[r], ci);
    let s = span(&tbl.rows[r].cells[ci]);
    if tbl.rows[r].cells[ci].v_merge == VMerge::Continue {
        return false;
    }
    // Último renglón de la combinación vertical actual.
    let mut last = r;
    if tbl.rows[r].cells[ci].v_merge == VMerge::Restart {
        while let Some(nr) = tbl.rows.get(last + 1) {
            match cell_at_grid(nr, g) {
                Some(i) if nr.cells[i].v_merge == VMerge::Continue => last += 1,
                _ => break,
            }
        }
    }
    let Some(target_row) = tbl.rows.get(last + 1) else { return false };
    let Some(ti) = cell_at_grid(target_row, g) else { return false };
    let t = &target_row.cells[ti];
    if grid_start(target_row, ti) != g || span(t) != s || t.v_merge != VMerge::None {
        return false;
    }
    let moved: Vec<Block> = tbl.rows[last + 1].cells[ti]
        .blocks
        .iter()
        .filter(|b| !is_blank_block(b))
        .cloned()
        .collect();
    tbl.rows[last + 1].cells[ti].v_merge = VMerge::Continue;
    tbl.rows[last + 1].cells[ti].blocks = vec![Block::Paragraph(make_para())];
    let top = &mut tbl.rows[r].cells[ci];
    top.v_merge = VMerge::Restart;
    if !moved.is_empty() {
        if top.blocks.iter().all(is_blank_block) {
            top.blocks = moved;
        } else {
            top.blocks.extend(moved);
        }
    }
    true
}

/// Divide la celda `(r, ci)`: si abarca varias columnas las separa; si es el inicio de una
/// combinación vertical la deshace.
pub fn split(tbl: &mut Table, r: usize, ci: usize, make_para: &dyn Fn() -> Paragraph) -> bool {
    if r >= tbl.rows.len() || ci >= tbl.rows[r].cells.len() {
        return false;
    }
    normalize_grid(tbl);
    let g = grid_start(&tbl.rows[r], ci);
    let s = span(&tbl.rows[r].cells[ci]);
    let kind = tbl.rows[r].cells[ci].v_merge;
    if kind == VMerge::Continue {
        return false;
    }
    if kind == VMerge::Restart {
        // Deshace la combinación vertical en todas las filas.
        let mut rr = r + 1;
        while rr < tbl.rows.len() {
            match cell_at_grid(&tbl.rows[rr], g) {
                Some(i) if tbl.rows[rr].cells[i].v_merge == VMerge::Continue => {
                    tbl.rows[rr].cells[i].v_merge = VMerge::None;
                    rr += 1;
                }
                _ => break,
            }
        }
        tbl.rows[r].cells[ci].v_merge = VMerge::None;
        return true;
    }
    if s <= 1 {
        return false;
    }
    let like = tbl.rows[r].cells[ci].clone();
    tbl.rows[r].cells[ci].grid_span = 1;
    for k in 1..s {
        let w = tbl.grid_cols.get(g + k).copied().unwrap_or(100.0);
        tbl.rows[r].cells.insert(ci + k, blank_cell(&like, w, make_para));
    }
    resync_widths(tbl);
    true
}

/// ¿Tiene la tabla celdas combinadas (horizontal o vertical)?
pub fn has_merges(tbl: &Table) -> bool {
    tbl.rows
        .iter()
        .any(|r| r.cells.iter().any(|c| span(c) > 1 || c.v_merge != VMerge::None))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::model::{BorderSet, InlineItem, Run, TextAlign, VAlign, VertAlign};

    fn para() -> Paragraph {
        Paragraph {
            align: TextAlign::Left,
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
                font: "Arial".into(),
                size: 14.0,
                bold: false,
                italic: false,
                underline: false,
                strike: false,
                color: "#000000".into(),
                highlight: None,
                vert_align: VertAlign::Baseline,
                all_caps: false,
                letter_spacing: 0.0,
            })],
            floats: Vec::new(),
            default_font: "Arial".into(),
            default_font_size: 14.0,
        }
    }

    fn cell() -> TableCell {
        TableCell {
            width: Some(100.0),
            grid_span: 1,
            v_merge: VMerge::None,
            v_align: VAlign::Top,
            margins: None,
            shading: None,
            borders: BorderSet::default(),
            blocks: vec![Block::Paragraph(para())],
        }
    }

    fn table(rows: usize, cols: usize) -> Table {
        Table {
            align: TextAlign::Left,
            indent_x: 0.0,
            preferred_width_pct: None,
            preferred_width_px: None,
            grid_cols: vec![100.0; cols],
            borders: BorderSet::default(),
            default_margins: Default::default(),
            rows: (0..rows)
                .map(|_| TableRow {
                    min_height: 26.0,
                    exact_height: false,
                    is_header: false,
                    cant_split: false,
                    cells: (0..cols).map(|_| cell()).collect(),
                })
                .collect(),
        }
    }

    fn spans_sum(t: &Table) -> Vec<usize> {
        t.rows.iter().map(|r| r.cells.iter().map(span).sum()).collect()
    }

    #[test]
    fn merge_right_then_split_restores_grid() {
        let mut t = table(2, 3);
        assert!(merge(&mut t, 0, 0, &para));
        assert_eq!(t.rows[0].cells.len(), 2);
        assert_eq!(t.rows[0].cells[0].grid_span, 2);
        assert_eq!(spans_sum(&t), vec![3, 3]);
        assert!(split(&mut t, 0, 0, &para));
        assert_eq!(t.rows[0].cells.len(), 3);
        assert_eq!(spans_sum(&t), vec![3, 3]);
    }

    #[test]
    fn insert_col_widens_a_spanning_cell() {
        let mut t = table(2, 3);
        assert!(merge(&mut t, 0, 0, &para)); // row 0: [2][1]
        insert_col(&mut t, 0, true, &para); // boundary at 1: falls inside the span
        assert_eq!(t.grid_cols.len(), 4);
        assert_eq!(spans_sum(&t), vec![4, 4]);
        assert_eq!(t.rows[0].cells[0].grid_span, 3);
    }

    #[test]
    fn delete_col_shrinks_span_and_keeps_rectangle() {
        let mut t = table(2, 3);
        assert!(merge(&mut t, 0, 0, &para));
        assert!(delete_col(&mut t, 0));
        assert_eq!(t.grid_cols.len(), 2);
        assert_eq!(spans_sum(&t), vec![2, 2]);
        assert_eq!(t.rows[0].cells[0].grid_span, 1);
    }

    #[test]
    fn merge_down_and_delete_restart_row_promotes_continue() {
        let mut t = table(3, 2);
        assert!(merge_down(&mut t, 0, 0, &para));
        assert!(merge_down(&mut t, 0, 0, &para));
        assert_eq!(t.rows[0].cells[0].v_merge, VMerge::Restart);
        assert_eq!(t.rows[1].cells[0].v_merge, VMerge::Continue);
        assert_eq!(t.rows[2].cells[0].v_merge, VMerge::Continue);
        assert!(delete_row(&mut t, 0));
        assert_eq!(t.rows[0].cells[0].v_merge, VMerge::Restart);
        assert_eq!(t.rows[1].cells[0].v_merge, VMerge::Continue);
        assert!(split(&mut t, 0, 0, &para));
        assert_eq!(t.rows[1].cells[0].v_merge, VMerge::None);
    }

    #[test]
    fn insert_row_inside_vertical_merge_stays_in_merge() {
        let mut t = table(3, 2);
        merge_down(&mut t, 0, 0, &para);
        merge_down(&mut t, 0, 0, &para);
        let at = insert_row(&mut t, 0, true, &para).unwrap();
        assert_eq!(at, 1);
        assert_eq!(t.rows[1].cells[0].v_merge, VMerge::Continue);
        assert_eq!(t.rows[1].cells[1].v_merge, VMerge::None);
        assert_eq!(t.rows.len(), 4);
    }

    #[test]
    fn cannot_delete_last_column_or_row() {
        let mut t = table(1, 1);
        assert!(!delete_col(&mut t, 0));
        assert!(!delete_row(&mut t, 0));
    }
}
