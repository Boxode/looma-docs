use roxmltree::Node;

use crate::engine::geom::{emu_to_px, AnchorRef, FloatAlign, FloatSpec, WrapMode};
use crate::engine::model::{
    Block, DrawingObject, GroupChild, PaintFill, ShapeKind, StrokeStyle, VAlign,
};
use crate::engine::reader::blocks::{parse_blocks_from_container, ParseCtx};
use crate::engine::reader::theme::{attr, child_named, parse_paint_fill, parse_stroke};

pub fn parse_drawing(drawing_node: &Node<'_, '_>, ctx: &mut ParseCtx<'_>) -> Option<DrawingObject> {
    let anchor = child_named(drawing_node, "anchor");
    let inline = child_named(drawing_node, "inline");
    let container = anchor.or(inline)?;
    let is_anchor = anchor.is_some();

    let extent = child_named(&container, "extent");
    let width = extent
        .and_then(|e| attr(&e, "cx"))
        .and_then(|v| v.parse::<f32>().ok())
        .map(emu_to_px)
        .unwrap_or(100.0);
    let height = extent
        .and_then(|e| attr(&e, "cy"))
        .and_then(|v| v.parse::<f32>().ok())
        .map(emu_to_px)
        .unwrap_or(40.0);

    let float = if is_anchor {
        let behind_doc = attr(&container, "behindDoc")
            .map(|v| v == "1" || v == "true")
            .unwrap_or(false);
        let (h_ref, h_offset, h_align) = parse_position_node(&container, "positionH");
        let (v_ref, v_offset, v_align) = parse_position_node(&container, "positionV");
        let wrap = if child_named(&container, "wrapNone").is_some() {
            WrapMode::None
        } else if child_named(&container, "wrapTopAndBottom").is_some() {
            WrapMode::TopAndBottom
        } else if child_named(&container, "wrapSquare").is_some()
            || child_named(&container, "wrapTight").is_some()
            || child_named(&container, "wrapThrough").is_some()
        {
            WrapMode::Square
        } else {
            WrapMode::None
        };
        let dist_t = attr(&container, "distT")
            .and_then(|v| v.parse::<f32>().ok())
            .map(emu_to_px)
            .unwrap_or(0.0);
        let dist_b = attr(&container, "distB")
            .and_then(|v| v.parse::<f32>().ok())
            .map(emu_to_px)
            .unwrap_or(0.0);
        let dist_l = attr(&container, "distL")
            .and_then(|v| v.parse::<f32>().ok())
            .map(emu_to_px)
            .unwrap_or(0.0);
        let dist_r = attr(&container, "distR")
            .and_then(|v| v.parse::<f32>().ok())
            .map(emu_to_px)
            .unwrap_or(0.0);

        Some(FloatSpec {
            behind_doc,
            h_ref,
            h_offset,
            h_align,
            v_ref,
            v_offset,
            v_align,
            wrap,
            dist_t,
            dist_b,
            dist_l,
            dist_r,
        })
    } else {
        None
    };

    let graphic = container
        .descendants()
        .find(|n| n.is_element() && n.tag_name().name() == "graphicData")?;

    // 1. Grupo de formas (wpg:wgp)
    if let Some(wgp) = graphic
        .children()
        .find(|c| c.is_element() && c.tag_name().name() == "wgp")
    {
        let (ch_off_x, ch_off_y, ch_ext_x, ch_ext_y) = parse_group_ch_xfrm(&wgp);
        let mut children = Vec::new();
        collect_group_children(
            &wgp,
            ch_off_x,
            ch_off_y,
            ch_ext_x.max(1.0),
            ch_ext_y.max(1.0),
            width,
            height,
            ctx,
            &mut children,
        );
        return Some(DrawingObject {
            width,
            height,
            kind: ShapeKind::Group { children },
            fill: None,
            stroke: None,
            blip_fill_data_url: None,
            rot_deg: 0.0,
            flip_h: false,
            flip_v: false,
            text_box: None,
            text_inset: (0.0, 0.0, 0.0, 0.0),
            text_valign: VAlign::Top,
            float,
        });
    }

    // 2. Imagen (pic:pic)
    if let Some(pic) = graphic
        .children()
        .find(|c| c.is_element() && c.tag_name().name() == "pic")
    {
        let data_url = extract_blip_data_url(&pic, ctx)?;
        let (rot_deg, flip_h, flip_v) = pic
            .descendants()
            .find(|n| n.is_element() && n.tag_name().name() == "xfrm")
            .map(|xf| parse_xfrm_rot_flip(&xf))
            .unwrap_or((0.0, false, false));
        return Some(DrawingObject {
            width,
            height,
            kind: ShapeKind::Image { data_url },
            fill: None,
            stroke: None,
            blip_fill_data_url: None,
            rot_deg,
            flip_h,
            flip_v,
            text_box: None,
            text_inset: (0.0, 0.0, 0.0, 0.0),
            text_valign: VAlign::Top,
            float,
        });
    }

    // 3. Forma WordprocessingShape (wps:wsp)
    if let Some(wsp) = graphic
        .children()
        .find(|c| c.is_element() && c.tag_name().name() == "wsp")
    {
        let (kind, fill, stroke, blip_fill, rot_deg, flip_h, flip_v, text_box, text_inset, text_valign) =
            parse_wsp(&wsp, width, height, ctx);
        return Some(DrawingObject {
            width,
            height,
            kind,
            fill,
            stroke,
            blip_fill_data_url: blip_fill,
            rot_deg,
            flip_h,
            flip_v,
            text_box,
            text_inset,
            text_valign,
            float,
        });
    }

    None
}

/// Parsea formas legadas VML (`w:pict` → `v:shape`, `v:rect`, `v:roundrect`, `v:oval`, `v:line`).
pub fn parse_vml_pict(pict_node: &Node<'_, '_>, ctx: &mut ParseCtx<'_>) -> Option<DrawingObject> {
    let shape = pict_node.descendants().find(|n| {
        n.is_element()
            && matches!(
                n.tag_name().name(),
                "shape" | "rect" | "roundrect" | "oval" | "line"
            )
    })?;
    let tag = shape.tag_name().name();
    let style_str = attr(&shape, "style").unwrap_or("");
    let props = parse_css_inline_style(style_str);

    let width = parse_vml_dim(props.get("width").map(|s| s.as_str())).unwrap_or(100.0);
    let height = parse_vml_dim(props.get("height").map(|s| s.as_str())).unwrap_or(40.0);
    let is_abs = props
        .get("position")
        .map(|s| s.eq_ignore_ascii_case("absolute"))
        .unwrap_or(false);

    let float = if is_abs {
        let h_offset = parse_vml_dim(props.get("margin-left").or(props.get("left")).map(|s| s.as_str()))
            .unwrap_or(0.0);
        let v_offset = parse_vml_dim(props.get("margin-top").or(props.get("top")).map(|s| s.as_str()))
            .unwrap_or(0.0);
        let z_index = props
            .get("z-index")
            .and_then(|v| v.parse::<i32>().ok())
            .unwrap_or(0);
        let h_ref = match props
            .get("mso-position-horizontal-relative")
            .map(|s| s.as_str())
        {
            Some("page") => AnchorRef::Page,
            Some("margin") => AnchorRef::Margin,
            _ => AnchorRef::Column,
        };
        let v_ref = match props
            .get("mso-position-vertical-relative")
            .map(|s| s.as_str())
        {
            Some("page") => AnchorRef::Page,
            Some("margin") => AnchorRef::Margin,
            _ => AnchorRef::Paragraph,
        };
        Some(FloatSpec {
            behind_doc: z_index < 0,
            h_ref,
            h_offset,
            h_align: None,
            v_ref,
            v_offset,
            v_align: None,
            wrap: WrapMode::None,
            dist_t: 0.0,
            dist_b: 0.0,
            dist_l: 0.0,
            dist_r: 0.0,
        })
    } else {
        None
    };

    // Imagen VML (`v:imagedata`)
    if let Some(imagedata) = shape
        .descendants()
        .find(|n| n.is_element() && n.tag_name().name() == "imagedata")
    {
        if let Some(rid) = attr(&imagedata, "id").or_else(|| attr(&imagedata, "relid")) {
            if let Some(data_url) = ctx.rels.get(rid).cloned() {
                return Some(DrawingObject {
                    width,
                    height,
                    kind: ShapeKind::Image { data_url },
                    fill: None,
                    stroke: None,
                    blip_fill_data_url: None,
                    rot_deg: 0.0,
                    flip_h: false,
                    flip_v: false,
                    text_box: None,
                    text_inset: (0.0, 0.0, 0.0, 0.0),
                    text_valign: VAlign::Top,
                    float,
                });
            }
        }
    }

    let filled = attr(&shape, "filled")
        .map(|v| v != "f" && v != "false")
        .unwrap_or(true);
    let fill = if filled {
        attr(&shape, "fillcolor").map(|c| PaintFill::Solid {
            color: normalize_vml_color(c),
            opacity: 1.0,
        })
    } else {
        None
    };

    let stroked = attr(&shape, "stroked")
        .map(|v| v != "f" && v != "false")
        .unwrap_or(true);
    let stroke = if stroked {
        let color = attr(&shape, "strokecolor")
            .map(normalize_vml_color)
            .unwrap_or_else(|| "#000000".to_string());
        let sw = attr(&shape, "strokeweight")
            .and_then(|s| parse_vml_dim(Some(s)))
            .unwrap_or(1.0);
        Some(StrokeStyle {
            color,
            width: sw.max(0.5),
            opacity: 1.0,
        })
    } else {
        None
    };

    let kind = match tag {
        "oval" => ShapeKind::Ellipse,
        "roundrect" => ShapeKind::Rect {
            rx: (width.min(height) * 0.15).min(18.0),
        },
        "line" => ShapeKind::Preset {
            prst: "line".to_string(),
        },
        _ => ShapeKind::Rect { rx: 0.0 },
    };

    let text_box = shape
        .descendants()
        .find(|n| n.is_element() && n.tag_name().name() == "txbxContent")
        .map(|tx| parse_blocks_from_container(&tx, ctx));

    Some(DrawingObject {
        width,
        height,
        kind,
        fill,
        stroke,
        blip_fill_data_url: None,
        rot_deg: 0.0,
        flip_h: false,
        flip_v: false,
        text_box,
        text_inset: (4.0, 6.0, 4.0, 6.0),
        text_valign: VAlign::Top,
        float,
    })
}

fn parse_css_inline_style(s: &str) -> std::collections::HashMap<String, String> {
    let mut map = std::collections::HashMap::new();
    for part in s.split(';') {
        if let Some((k, v)) = part.split_once(':') {
            map.insert(k.trim().to_ascii_lowercase(), v.trim().to_string());
        }
    }
    map
}

fn parse_vml_dim(val: Option<&str>) -> Option<f32> {
    let s = val?.trim().to_ascii_lowercase();
    if let Some(n) = s.strip_suffix("pt") {
        n.trim().parse::<f32>().ok().map(|v| v * (96.0 / 72.0))
    } else if let Some(n) = s.strip_suffix("in") {
        n.trim().parse::<f32>().ok().map(|v| v * 96.0)
    } else if let Some(n) = s.strip_suffix("cm") {
        n.trim().parse::<f32>().ok().map(|v| v * (96.0 / 2.54))
    } else if let Some(n) = s.strip_suffix("mm") {
        n.trim().parse::<f32>().ok().map(|v| v * (96.0 / 25.4))
    } else if let Some(n) = s.strip_suffix("px") {
        n.trim().parse::<f32>().ok()
    } else {
        s.parse::<f32>().ok()
    }
}

fn normalize_vml_color(c: &str) -> String {
    let t = c.trim();
    if t.starts_with('#') {
        t.to_string()
    } else if t.len() == 6 && t.chars().all(|ch| ch.is_ascii_hexdigit()) {
        format!("#{}", t)
    } else {
        t.to_string()
    }
}

fn parse_position_node(
    anchor: &Node<'_, '_>,
    tag: &str,
) -> (AnchorRef, f32, Option<FloatAlign>) {
    let Some(pos) = child_named(anchor, tag) else {
        return (AnchorRef::Column, 0.0, None);
    };
    let rel = match attr(&pos, "relativeFrom").unwrap_or("column") {
        "page" => AnchorRef::Page,
        "margin" => AnchorRef::Margin,
        "paragraph" => AnchorRef::Paragraph,
        "line" => AnchorRef::Line,
        "character" => AnchorRef::Character,
        _ => AnchorRef::Column,
    };
    let align = child_named(&pos, "align")
        .and_then(|n| n.text())
        .and_then(|t| match t.trim() {
            "left" => Some(FloatAlign::Left),
            "center" => Some(FloatAlign::Center),
            "right" => Some(FloatAlign::Right),
            "top" => Some(FloatAlign::Top),
            "bottom" => Some(FloatAlign::Bottom),
            "inside" => Some(FloatAlign::Inside),
            "outside" => Some(FloatAlign::Outside),
            _ => None,
        });
    let offset = child_named(&pos, "posOffset")
        .and_then(|n| n.text())
        .and_then(|t| t.trim().parse::<f32>().ok())
        .map(emu_to_px)
        .unwrap_or(0.0);
    (rel, offset, align)
}

fn parse_xfrm_rot_flip(xf: &Node<'_, '_>) -> (f32, bool, bool) {
    let rot_deg = attr(xf, "rot")
        .and_then(|v| v.parse::<f32>().ok())
        .map(|r| r / 60000.0)
        .unwrap_or(0.0);
    let flip_h = attr(xf, "flipH")
        .map(|v| v == "1" || v == "true")
        .unwrap_or(false);
    let flip_v = attr(xf, "flipV")
        .map(|v| v == "1" || v == "true")
        .unwrap_or(false);
    (rot_deg, flip_h, flip_v)
}

fn parse_group_ch_xfrm(wgp: &Node<'_, '_>) -> (f32, f32, f32, f32) {
    if let Some(grp_sp_pr) = child_named(wgp, "grpSpPr") {
        if let Some(xfrm) = child_named(&grp_sp_pr, "xfrm") {
            let ch_off_x = child_named(&xfrm, "chOff")
                .and_then(|n| attr(&n, "x"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            let ch_off_y = child_named(&xfrm, "chOff")
                .and_then(|n| attr(&n, "y"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            let ch_ext_x = child_named(&xfrm, "chExt")
                .and_then(|n| attr(&n, "cx"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(1.0);
            let ch_ext_y = child_named(&xfrm, "chExt")
                .and_then(|n| attr(&n, "cy"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(1.0);
            return (ch_off_x, ch_off_y, ch_ext_x, ch_ext_y);
        }
    }
    (0.0, 0.0, 1.0, 1.0)
}

#[allow(clippy::too_many_arguments)]
fn collect_group_children(
    wgp: &Node<'_, '_>,
    ch_off_x: f32,
    ch_off_y: f32,
    ch_ext_x: f32,
    ch_ext_y: f32,
    group_w: f32,
    group_h: f32,
    ctx: &mut ParseCtx<'_>,
    out: &mut Vec<GroupChild>,
) {
    for ch in wgp.children().filter(|c| c.is_element()) {
        let tag = ch.tag_name().name();
        if tag == "wsp" {
            let (ox, oy, cx, cy) = extract_sp_xfrm(&ch);
            let rel_x = ((ox - ch_off_x) / ch_ext_x) * group_w;
            let rel_y = ((oy - ch_off_y) / ch_ext_y) * group_h;
            let rel_w = (cx / ch_ext_x) * group_w;
            let rel_h = (cy / ch_ext_y) * group_h;
            let (
                mut kind,
                fill,
                stroke,
                blip_fill,
                rot_deg,
                flip_h,
                flip_v,
                text_box,
                text_inset,
                text_valign,
            ) = parse_wsp(&ch, rel_w, rel_h, ctx);
            if let Some(url) = blip_fill {
                kind = ShapeKind::Image { data_url: url };
            }
            out.push(GroupChild {
                rel_x,
                rel_y,
                rel_w,
                rel_h,
                kind,
                fill,
                stroke,
                rot_deg,
                flip_h,
                flip_v,
                text_box,
                text_inset,
                text_valign,
            });
        } else if tag == "pic" {
            let (ox, oy, cx, cy) = extract_sp_xfrm(&ch);
            let rel_x = ((ox - ch_off_x) / ch_ext_x) * group_w;
            let rel_y = ((oy - ch_off_y) / ch_ext_y) * group_h;
            let rel_w = (cx / ch_ext_x) * group_w;
            let rel_h = (cy / ch_ext_y) * group_h;
            if let Some(data_url) = extract_blip_data_url(&ch, ctx) {
                let (rot_deg, flip_h, flip_v) = ch
                    .descendants()
                    .find(|n| n.is_element() && n.tag_name().name() == "xfrm")
                    .map(|xf| parse_xfrm_rot_flip(&xf))
                    .unwrap_or((0.0, false, false));
                out.push(GroupChild {
                    rel_x,
                    rel_y,
                    rel_w,
                    rel_h,
                    kind: ShapeKind::Image { data_url },
                    fill: None,
                    stroke: None,
                    rot_deg,
                    flip_h,
                    flip_v,
                    text_box: None,
                    text_inset: (0.0, 0.0, 0.0, 0.0),
                    text_valign: VAlign::Top,
                });
            }
        } else if tag == "wgp" {
            let (ox, oy, cx, cy) = extract_grp_xfrm(&ch);
            let sub_w = (cx / ch_ext_x) * group_w;
            let sub_h = (cy / ch_ext_y) * group_h;
            let sub_x = ((ox - ch_off_x) / ch_ext_x) * group_w;
            let sub_y = ((oy - ch_off_y) / ch_ext_y) * group_h;
            let (s_ox, s_oy, s_ex, s_ey) = parse_group_ch_xfrm(&ch);
            let mut sub_children = Vec::new();
            collect_group_children(
                &ch,
                s_ox,
                s_oy,
                s_ex.max(1.0),
                s_ey.max(1.0),
                sub_w,
                sub_h,
                ctx,
                &mut sub_children,
            );
            for mut sc in sub_children {
                sc.rel_x += sub_x;
                sc.rel_y += sub_y;
                out.push(sc);
            }
        }
    }
}

fn extract_sp_xfrm(node: &Node<'_, '_>) -> (f32, f32, f32, f32) {
    if let Some(sp_pr) = child_named(node, "spPr") {
        if let Some(xfrm) = child_named(&sp_pr, "xfrm") {
            let ox = child_named(&xfrm, "off")
                .and_then(|n| attr(&n, "x"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            let oy = child_named(&xfrm, "off")
                .and_then(|n| attr(&n, "y"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            let cx = child_named(&xfrm, "ext")
                .and_then(|n| attr(&n, "cx"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            let cy = child_named(&xfrm, "ext")
                .and_then(|n| attr(&n, "cy"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            return (ox, oy, cx, cy);
        }
    }
    (0.0, 0.0, 0.0, 0.0)
}

fn extract_grp_xfrm(node: &Node<'_, '_>) -> (f32, f32, f32, f32) {
    if let Some(grp_sp_pr) = child_named(node, "grpSpPr") {
        if let Some(xfrm) = child_named(&grp_sp_pr, "xfrm") {
            let ox = child_named(&xfrm, "off")
                .and_then(|n| attr(&n, "x"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            let oy = child_named(&xfrm, "off")
                .and_then(|n| attr(&n, "y"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            let cx = child_named(&xfrm, "ext")
                .and_then(|n| attr(&n, "cx"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            let cy = child_named(&xfrm, "ext")
                .and_then(|n| attr(&n, "cy"))
                .and_then(|v| v.parse::<f32>().ok())
                .unwrap_or(0.0);
            return (ox, oy, cx, cy);
        }
    }
    (0.0, 0.0, 0.0, 0.0)
}

fn extract_blip_data_url(node: &Node<'_, '_>, ctx: &ParseCtx<'_>) -> Option<String> {
    let blip = node
        .descendants()
        .find(|n| n.is_element() && n.tag_name().name() == "blip")?;
    let rid = attr(&blip, "embed").or_else(|| attr(&blip, "link"))?;
    ctx.rels.get(rid).cloned()
}

#[allow(clippy::type_complexity)]
fn parse_wsp(
    wsp: &Node<'_, '_>,
    w: f32,
    h: f32,
    ctx: &mut ParseCtx<'_>,
) -> (
    ShapeKind,
    Option<PaintFill>,
    Option<StrokeStyle>,
    Option<String>,
    f32,
    bool,
    bool,
    Option<Vec<Block>>,
    (f32, f32, f32, f32),
    VAlign,
) {
    let sp_pr = child_named(wsp, "spPr");
    let fill = sp_pr
        .as_ref()
        .and_then(|sp| parse_paint_fill(sp, ctx.theme));
    let stroke = sp_pr.as_ref().and_then(|sp| parse_stroke(sp, ctx.theme));
    let blip_fill = sp_pr
        .as_ref()
        .and_then(|sp| child_named(sp, "blipFill"))
        .and_then(|bf| extract_blip_data_url(&bf, ctx));
    let (rot_deg, flip_h, flip_v) = sp_pr
        .as_ref()
        .and_then(|sp| child_named(sp, "xfrm"))
        .map(|xf| parse_xfrm_rot_flip(&xf))
        .unwrap_or((0.0, false, false));

    let kind = if let Some(sp) = sp_pr.as_ref() {
        if let Some(cust) = child_named(sp, "custGeom") {
            let d = parse_cust_geom_to_svg_path(&cust, w, h);
            ShapeKind::CustomPath { d }
        } else if let Some(prst) = child_named(sp, "prstGeom") {
            let pname = attr(&prst, "prst").unwrap_or("rect");
            match pname {
                "ellipse" => ShapeKind::Ellipse,
                "roundRect" => {
                    let adj = child_named(&prst, "avLst")
                        .and_then(|av| child_named(&av, "gd"))
                        .and_then(|gd| attr(&gd, "fmla"))
                        .and_then(|f| f.strip_prefix("val "))
                        .and_then(|n| n.parse::<f32>().ok())
                        .map(|v| (v / 100000.0).clamp(0.0, 0.5))
                        .unwrap_or(0.16);
                    ShapeKind::Rect {
                        rx: w.min(h) * adj,
                    }
                }
                "rect" => ShapeKind::Rect { rx: 0.0 },
                other => ShapeKind::Preset {
                    prst: other.to_string(),
                },
            }
        } else {
            ShapeKind::Rect { rx: 0.0 }
        }
    } else {
        ShapeKind::Rect { rx: 0.0 }
    };

    let (text_inset, text_valign) = if let Some(bp) = child_named(wsp, "bodyPr") {
        let l = attr(&bp, "lIns")
            .and_then(|v| v.parse::<f32>().ok())
            .map(emu_to_px)
            .unwrap_or(6.0);
        let r = attr(&bp, "rIns")
            .and_then(|v| v.parse::<f32>().ok())
            .map(emu_to_px)
            .unwrap_or(6.0);
        let t = attr(&bp, "tIns")
            .and_then(|v| v.parse::<f32>().ok())
            .map(emu_to_px)
            .unwrap_or(4.0);
        let b = attr(&bp, "bIns")
            .and_then(|v| v.parse::<f32>().ok())
            .map(emu_to_px)
            .unwrap_or(4.0);
        let valign = match attr(&bp, "anchor").unwrap_or("t") {
            "ctr" => VAlign::Center,
            "b" => VAlign::Bottom,
            _ => VAlign::Top,
        };
        ((t, r, b, l), valign)
    } else {
        ((4.0, 6.0, 4.0, 6.0), VAlign::Top)
    };

    let text_box = child_named(wsp, "txbx")
        .and_then(|tx| child_named(&tx, "txbxContent"))
        .map(|content| parse_blocks_from_container(&content, ctx));

    (
        kind,
        fill,
        stroke,
        blip_fill,
        rot_deg,
        flip_h,
        flip_v,
        text_box,
        text_inset,
        text_valign,
    )
}

/// Convierte `<a:custGeom><a:pathLst><a:path w="..." h="...">` a coordenadas locales SVG `(0..w, 0..h)`.
fn parse_cust_geom_to_svg_path(cust: &Node<'_, '_>, target_w: f32, target_h: f32) -> String {
    let mut d = String::new();
    let Some(path_lst) = child_named(cust, "pathLst") else {
        return d;
    };
    for p in path_lst
        .children()
        .filter(|c| c.is_element() && c.tag_name().name() == "path")
    {
        let pw = attr(&p, "w")
            .and_then(|v| v.parse::<f32>().ok())
            .filter(|v| *v > 0.0)
            .unwrap_or(target_w.max(1.0));
        let ph = attr(&p, "h")
            .and_then(|v| v.parse::<f32>().ok())
            .filter(|v| *v > 0.0)
            .unwrap_or(target_h.max(1.0));
        let sx = target_w / pw;
        let sy = target_h / ph;

        for cmd in p.children().filter(|c| c.is_element()) {
            let ctag = cmd.tag_name().name();
            match ctag {
                "moveTo" => {
                    if let Some(pt) = child_named(&cmd, "pt") {
                        let (x, y) = parse_pt(&pt, sx, sy);
                        d.push_str(&format!("M {:.2} {:.2} ", x, y));
                    }
                }
                "lnTo" => {
                    if let Some(pt) = child_named(&cmd, "pt") {
                        let (x, y) = parse_pt(&pt, sx, sy);
                        d.push_str(&format!("L {:.2} {:.2} ", x, y));
                    }
                }
                "cubicBezTo" => {
                    let pts: Vec<(f32, f32)> = cmd
                        .children()
                        .filter(|c| c.is_element() && c.tag_name().name() == "pt")
                        .map(|pt| parse_pt(&pt, sx, sy))
                        .collect();
                    if pts.len() == 3 {
                        d.push_str(&format!(
                            "C {:.2} {:.2} {:.2} {:.2} {:.2} {:.2} ",
                            pts[0].0, pts[0].1, pts[1].0, pts[1].1, pts[2].0, pts[2].1
                        ));
                    }
                }
                "quadBezTo" => {
                    let pts: Vec<(f32, f32)> = cmd
                        .children()
                        .filter(|c| c.is_element() && c.tag_name().name() == "pt")
                        .map(|pt| parse_pt(&pt, sx, sy))
                        .collect();
                    if pts.len() == 2 {
                        d.push_str(&format!(
                            "Q {:.2} {:.2} {:.2} {:.2} ",
                            pts[0].0, pts[0].1, pts[1].0, pts[1].1
                        ));
                    }
                }
                "close" => d.push_str("Z "),
                _ => {}
            }
        }
    }
    d
}

fn parse_pt(pt: &Node<'_, '_>, sx: f32, sy: f32) -> (f32, f32) {
    let x = attr(pt, "x")
        .and_then(|v| v.parse::<f32>().ok())
        .unwrap_or(0.0)
        * sx;
    let y = attr(pt, "y")
        .and_then(|v| v.parse::<f32>().ok())
        .unwrap_or(0.0)
        * sy;
    (x, y)
}
