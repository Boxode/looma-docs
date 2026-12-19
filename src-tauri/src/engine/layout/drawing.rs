use std::collections::HashMap;

use crate::engine::geom::Rect;
use crate::engine::model::{
    Block, DisplayItem, DrawingObject, EditableRegion, PaintFill, RegionKind, ShapeKind,
    StrokeStyle, VAlign,
};
use crate::engine::layout::para::{layout_paragraph_box, PageFieldCtx};
use crate::engine::layout::table::{extract_blocks_style, valign_to_str};

/// Construye el atributo SVG `transform` para rotación y/o volteo alrededor del centro de `rect`.
pub fn build_svg_transform(rect: Rect, rot_deg: f32, flip_h: bool, flip_v: bool) -> Option<String> {
    if rot_deg.abs() < 0.05 && !flip_h && !flip_v {
        return None;
    }
    let cx = rect.x + rect.w * 0.5;
    let cy = rect.y + rect.h * 0.5;
    let mut parts = Vec::new();
    if rot_deg.abs() >= 0.05 {
        parts.push(format!("rotate({:.2} {:.2} {:.2})", rot_deg, cx, cy));
    }
    if flip_h || flip_v {
        let sx = if flip_h { -1.0 } else { 1.0 };
        let sy = if flip_v { -1.0 } else { 1.0 };
        parts.push(format!(
            "translate({:.2} {:.2}) scale({:.0} {:.0}) translate({:.2} {:.2})",
            cx, cy, sx, sy, -cx, -cy
        ));
    }
    Some(parts.join(" "))
}

pub fn emit_drawing(
    obj: &DrawingObject,
    rect: Rect,
    default_tab: f32,
    field_ctx: PageFieldCtx,
    out: &mut Vec<DisplayItem>,
    regions_out: Option<&mut Vec<EditableRegion>>,
) {
    let transform = build_svg_transform(rect, obj.rot_deg, obj.flip_h, obj.flip_v);
    let mut reg_buf = regions_out;

    // Si la forma tiene blipFill (relleno con imagen), renderizar la imagen dentro del rectángulo
    if let Some(ref data_url) = obj.blip_fill_data_url {
        out.push(DisplayItem::Image {
            x: rect.x,
            y: rect.y,
            w: rect.w,
            h: rect.h,
            data_url: data_url.clone(),
            transform: transform.clone(),
        });
    } else {
        emit_shape_kind(
            &obj.kind,
            rect,
            &obj.fill,
            &obj.stroke,
            transform,
            default_tab,
            field_ctx,
            out,
            reg_buf.as_deref_mut(),
        );
    }

    if let Some(ref blocks) = obj.text_box {
        emit_textbox_blocks(
            blocks,
            rect,
            obj.text_inset,
            obj.text_valign,
            default_tab,
            field_ctx,
            out,
            reg_buf,
        );
    }
}

#[allow(clippy::too_many_arguments)]
fn emit_shape_kind(
    kind: &ShapeKind,
    rect: Rect,
    fill: &Option<PaintFill>,
    stroke: &Option<StrokeStyle>,
    transform: Option<String>,
    default_tab: f32,
    field_ctx: PageFieldCtx,
    out: &mut Vec<DisplayItem>,
    mut regions_out: Option<&mut Vec<EditableRegion>>,
) {
    match kind {
        ShapeKind::Rect { rx } => {
            if fill.is_some() || stroke.is_some() {
                out.push(DisplayItem::Rect {
                    x: rect.x,
                    y: rect.y,
                    w: rect.w,
                    h: rect.h,
                    rx: *rx,
                    fill: fill.clone(),
                    stroke: stroke.clone(),
                    transform,
                });
            }
        }
        ShapeKind::Ellipse => {
            if fill.is_some() || stroke.is_some() {
                out.push(DisplayItem::Ellipse {
                    cx: rect.x + rect.w * 0.5,
                    cy: rect.y + rect.h * 0.5,
                    rx: rect.w * 0.5,
                    ry: rect.h * 0.5,
                    fill: fill.clone(),
                    stroke: stroke.clone(),
                    transform,
                });
            }
        }
        ShapeKind::Preset { prst } => {
            if fill.is_some() || stroke.is_some() {
                if let Some(d) = preset_geometry_path(prst, rect) {
                    out.push(DisplayItem::Path {
                        d,
                        fill: fill.clone(),
                        stroke: stroke.clone(),
                        transform,
                    });
                } else {
                    out.push(DisplayItem::Rect {
                        x: rect.x,
                        y: rect.y,
                        w: rect.w,
                        h: rect.h,
                        rx: 0.0,
                        fill: fill.clone(),
                        stroke: stroke.clone(),
                        transform,
                    });
                }
            }
        }
        ShapeKind::CustomPath { d } => {
            if !d.is_empty() && (fill.is_some() || stroke.is_some()) {
                let translated = translate_svg_path(d, rect.x, rect.y);
                out.push(DisplayItem::Path {
                    d: translated,
                    fill: fill.clone(),
                    stroke: stroke.clone(),
                    transform,
                });
            }
        }
        ShapeKind::Image { data_url } => {
            out.push(DisplayItem::Image {
                x: rect.x,
                y: rect.y,
                w: rect.w,
                h: rect.h,
                data_url: data_url.clone(),
                transform,
            });
        }
        ShapeKind::Group { children } => {
            for ch in children {
                let child_rect = Rect {
                    x: rect.x + ch.rel_x,
                    y: rect.y + ch.rel_y,
                    w: ch.rel_w,
                    h: ch.rel_h,
                };
                let child_tf = build_svg_transform(child_rect, ch.rot_deg, ch.flip_h, ch.flip_v);
                emit_shape_kind(
                    &ch.kind,
                    child_rect,
                    &ch.fill,
                    &ch.stroke,
                    child_tf,
                    default_tab,
                    field_ctx,
                    out,
                    regions_out.as_deref_mut(),
                );
                if let Some(ref blocks) = ch.text_box {
                    emit_textbox_blocks(
                        blocks,
                        child_rect,
                        ch.text_inset,
                        ch.text_valign,
                        default_tab,
                        field_ctx,
                        out,
                        regions_out.as_deref_mut(),
                    );
                }
            }
        }
    }
}

/// Genera rutas SVG exactas para geometrías predefinidas comunes de DrawingML (`a:prstGeom`).
fn preset_geometry_path(prst: &str, r: Rect) -> Option<String> {
    let (x, y, w, h) = (r.x, r.y, r.w, r.h);
    let x2 = x + w;
    let y2 = y + h;
    let cx = x + w * 0.5;
    let cy = y + h * 0.5;
    let d = match prst {
        "line" | "straightConnector1" => format!("M {:.2} {:.2} L {:.2} {:.2}", x, y, x2, y2),
        "triangle" => format!("M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z", cx, y, x2, y2, x, y2),
        "rtTriangle" => format!("M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z", x, y, x2, y2, x, y2),
        "diamond" => format!(
            "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
            cx, y, x2, cy, cx, y2, x, cy
        ),
        "parallelogram" => {
            let off = w * 0.20;
            format!(
                "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                x + off, y, x2, y, x2 - off, y2, x, y2
            )
        }
        "trapezoid" => {
            let off = w * 0.18;
            format!(
                "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                x + off, y, x2 - off, y, x2, y2, x, y2
            )
        }
        "rightArrow" => {
            let head = (w * 0.32).min(h * 0.75);
            let shaft_t = y + h * 0.25;
            let shaft_b = y + h * 0.75;
            format!(
                "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                x, shaft_t, x2 - head, shaft_t, x2 - head, y, x2, cy, x2 - head, y2, x2 - head, shaft_b, x, shaft_b
            )
        }
        "leftArrow" => {
            let head = (w * 0.32).min(h * 0.75);
            let shaft_t = y + h * 0.25;
            let shaft_b = y + h * 0.75;
            format!(
                "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                x, cy, x + head, y, x + head, shaft_t, x2, shaft_t, x2, shaft_b, x + head, shaft_b, x + head, y2
            )
        }
        "downArrow" => {
            let head = (h * 0.32).min(w * 0.75);
            let shaft_l = x + w * 0.25;
            let shaft_r = x + w * 0.75;
            format!(
                "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                shaft_l, y, shaft_r, y, shaft_r, y2 - head, x2, y2 - head, cx, y2, x, y2 - head, shaft_l, y2 - head
            )
        }
        "upArrow" => {
            let head = (h * 0.32).min(w * 0.75);
            let shaft_l = x + w * 0.25;
            let shaft_r = x + w * 0.75;
            format!(
                "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                cx, y, x2, y + head, shaft_r, y + head, shaft_r, y2, shaft_l, y2, shaft_l, y + head, x, y + head
            )
        }
        "chevron" => {
            let tip = (w * 0.25).min(h * 0.6);
            format!(
                "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                x, y, x2 - tip, y, x2, cy, x2 - tip, y2, x, y2, x + tip, cy
            )
        }
        "pentagon" => format!(
            "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
            cx, y, x2, y + h * 0.38, x + w * 0.81, y2, x + w * 0.19, y2, x, y + h * 0.38
        ),
        "hexagon" => {
            let off = w * 0.22;
            format!(
                "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                x + off, y, x2 - off, y, x2, cy, x2 - off, y2, x + off, y2, x, cy
            )
        }
        "plus" => {
            let a = x + w * 0.33;
            let b = x + w * 0.67;
            let c = y + h * 0.33;
            let e = y + h * 0.67;
            format!(
                "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                a, y, b, y, b, c, x2, c, x2, e, b, e, b, y2, a, y2, a, e, x, e, x, c, a, c
            )
        }
        "star5" => {
            let mut s = String::new();
            let rx_out = w * 0.5;
            let ry_out = h * 0.5;
            let rx_in = rx_out * 0.382;
            let ry_in = ry_out * 0.382;
            for i in 0..10 {
                let ang = -std::f32::consts::FRAC_PI_2 + (i as f32) * std::f32::consts::PI / 5.0;
                let (rx, ry) = if i % 2 == 0 { (rx_out, ry_out) } else { (rx_in, ry_in) };
                let px = cx + rx * ang.cos();
                let py = cy + ry * ang.sin();
                s.push_str(&format!("{} {:.2} {:.2} ", if i == 0 { "M" } else { "L" }, px, py));
            }
            s.push('Z');
            s
        }
        _ => return None,
    };
    Some(d)
}

#[allow(clippy::too_many_arguments)]
fn emit_textbox_blocks(
    blocks: &[Block],
    rect: Rect,
    inset: (f32, f32, f32, f32),
    valign: VAlign,
    default_tab: f32,
    field_ctx: PageFieldCtx,
    out: &mut Vec<DisplayItem>,
    regions_out: Option<&mut Vec<EditableRegion>>,
) {
    let (top, right, bottom, left) = inset;
    let bx = rect.x + left;
    let bw = (rect.w - left - right).max(12.0);
    let avail_h = (rect.h - top - bottom).max(10.0);

    let mut temp_items = Vec::new();
    let mut y = 0.0f32;
    let mut counters: HashMap<(String, usize), usize> = HashMap::new();

    for b in blocks {
        if let Block::Paragraph(p) = b {
            let used_h = layout_paragraph_box(
                p,
                bx,
                y,
                bw,
                default_tab,
                field_ctx,
                &mut counters,
                &mut temp_items,
            );
            y += used_h;
        }
    }

    let dy = rect.y
        + top
        + match valign {
            VAlign::Top => 0.0,
            VAlign::Center => ((avail_h - y) * 0.5).max(0.0),
            VAlign::Bottom => (avail_h - y).max(0.0),
        };

    for mut it in temp_items {
        shift_item_y(&mut it, dy);
        out.push(it);
    }

    if let Some(regs) = regions_out {
        let (align, font, size, bold, italic, color, line_height, text) =
            extract_blocks_style(blocks, field_ctx);
        let idx = regs.len();
        regs.push(EditableRegion {
            id: format!("tbx_{}", idx),
            kind: RegionKind::TextBox,
            x: rect.x,
            y: rect.y,
            w: rect.w,
            h: rect.h,
            pad_top: top,
            pad_right: right,
            pad_bottom: bottom,
            pad_left: left,
            v_align: valign_to_str(valign),
            align,
            font,
            size,
            bold,
            italic,
            color,
            line_height,
            text,
            table_id: None,
            section_idx: None,
            block_idx: None,
            row_idx: None,
            col_idx: None,
            para_idx: None,
            cell_rect: None,
            lines: Vec::new(),
        });
    }
}

pub fn shift_item_y(item: &mut DisplayItem, dy: f32) {
    if dy.abs() < 0.001 {
        return;
    }
    match item {
        DisplayItem::Rect { y, .. } => *y += dy,
        DisplayItem::Ellipse { cy, .. } => *cy += dy,
        DisplayItem::Line { y1, y2, .. } => {
            *y1 += dy;
            *y2 += dy;
        }
        DisplayItem::Image { y, .. } => *y += dy,
        DisplayItem::Text { y, .. } => *y += dy,
        DisplayItem::Path { d, .. } => {
            *d = translate_svg_path(d, 0.0, dy);
        }
    }
}

pub fn translate_svg_path(d: &str, dx: f32, dy: f32) -> String {
    let mut out = String::with_capacity(d.len() + 32);
    let mut tokens = d.split_whitespace();
    while let Some(tok) = tokens.next() {
        match tok {
            "M" | "L" => {
                if let (Some(xs), Some(ys)) = (tokens.next(), tokens.next()) {
                    if let (Ok(x), Ok(y)) = (xs.parse::<f32>(), ys.parse::<f32>()) {
                        out.push_str(&format!("{} {:.2} {:.2} ", tok, x + dx, y + dy));
                    }
                }
            }
            "Q" => {
                let mut vals = [0.0f32; 4];
                let mut ok = true;
                for v in &mut vals {
                    if let Some(s) = tokens.next().and_then(|t| t.parse::<f32>().ok()) {
                        *v = s;
                    } else {
                        ok = false;
                        break;
                    }
                }
                if ok {
                    out.push_str(&format!(
                        "Q {:.2} {:.2} {:.2} {:.2} ",
                        vals[0] + dx,
                        vals[1] + dy,
                        vals[2] + dx,
                        vals[3] + dy
                    ));
                }
            }
            "C" => {
                let mut vals = [0.0f32; 6];
                let mut ok = true;
                for v in &mut vals {
                    if let Some(s) = tokens.next().and_then(|t| t.parse::<f32>().ok()) {
                        *v = s;
                    } else {
                        ok = false;
                        break;
                    }
                }
                if ok {
                    out.push_str(&format!(
                        "C {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} ",
                        vals[0] + dx,
                        vals[1] + dy,
                        vals[2] + dx,
                        vals[3] + dy,
                        vals[4] + dx,
                        vals[5] + dy
                    ));
                }
            }
            "Z" => out.push_str("Z "),
            other => {
                out.push_str(other);
                out.push(' ');
            }
        }
    }
    out
}
