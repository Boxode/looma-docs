use serde::{Deserialize, Serialize};

/// Conversión de unidades OpenXML a píxeles CSS a 96 DPI (1 pt = 96/72 px, 1 in = 96 px).
#[inline]
pub fn twips_to_px(twips: f32) -> f32 {
    twips / 15.0
}

#[inline]
pub fn emu_to_px(emu: f32) -> f32 {
    emu / 9525.0
}

#[inline]
pub fn half_pts_to_px(half_pts: f32) -> f32 {
    (half_pts / 2.0) * (96.0 / 72.0)
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize)]
pub struct Rect {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
}

impl Rect {
    pub fn new(x: f32, y: f32, w: f32, h: f32) -> Self {
        Self { x, y, w, h }
    }

    #[inline]
    pub fn right(&self) -> f32 {
        self.x + self.w
    }

    #[inline]
    pub fn bottom(&self) -> f32 {
        self.y + self.h
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AnchorRef {
    Page,
    Margin,
    #[default]
    Column,
    Paragraph,
    Line,
    Character,
    TopMargin,
    BottomMargin,
    LeftMargin,
    RightMargin,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum WrapMode {
    #[default]
    None,
    TopAndBottom,
    Square,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FloatAlign {
    Left,
    Center,
    Right,
    Top,
    Bottom,
    Inside,
    Outside,
}

#[derive(Debug, Clone, Copy)]
pub struct PageFrame {
    pub width: f32,
    pub height: f32,
    pub margin_left: f32,
    pub margin_right: f32,
    pub margin_top: f32,
    pub margin_bottom: f32,
}

impl PageFrame {
    #[inline]
    pub fn content_width(&self) -> f32 {
        (self.width - self.margin_left - self.margin_right).max(80.0)
    }

    #[inline]
    pub fn content_bottom(&self) -> f32 {
        (self.height - self.margin_bottom).max(self.margin_top + 80.0)
    }

    #[inline]
    pub fn content_height(&self) -> f32 {
        (self.content_bottom() - self.margin_top).max(80.0)
    }
}

#[derive(Debug, Clone, Copy, Default)]
pub struct FloatSpec {
    pub behind_doc: bool,
    pub h_ref: AnchorRef,
    pub h_offset: f32,
    pub h_align: Option<FloatAlign>,
    pub v_ref: AnchorRef,
    pub v_offset: f32,
    pub v_align: Option<FloatAlign>,
    pub wrap: WrapMode,
    pub dist_t: f32,
    pub dist_b: f32,
    pub dist_l: f32,
    pub dist_r: f32,
}

/// Calcula el rectángulo exacto de un objeto flotante en coordenadas de página
/// (inspirado directamente en WordCraft `crates/layout/src/floats.rs`).
pub fn compute_float_rect(
    frame: PageFrame,
    col: Rect,
    anchor_y: f32,
    w: f32,
    h: f32,
    float: &FloatSpec,
) -> Rect {
    let (hx_start, hx_extent) = match float.h_ref {
        AnchorRef::Page => (0.0, frame.width),
        AnchorRef::Margin => (frame.margin_left, frame.content_width()),
        AnchorRef::LeftMargin => (0.0, frame.margin_left),
        AnchorRef::RightMargin => (frame.width - frame.margin_right, frame.margin_right),
        _ => (col.x, col.w),
    };

    let (vy_start, vy_extent) = match float.v_ref {
        AnchorRef::Page => (0.0, frame.height),
        AnchorRef::Margin => (frame.margin_top, frame.content_height()),
        AnchorRef::TopMargin => (0.0, frame.margin_top),
        AnchorRef::BottomMargin => (frame.height - frame.margin_bottom, frame.margin_bottom),
        _ => (anchor_y, 0.0),
    };

    let rx = match float.h_align {
        Some(FloatAlign::Left | FloatAlign::Inside) => hx_start,
        Some(FloatAlign::Center) => hx_start + (hx_extent - w) * 0.5,
        Some(FloatAlign::Right | FloatAlign::Outside) => hx_start + hx_extent - w,
        _ => hx_start + float.h_offset,
    };

    let ry = match float.v_align {
        Some(FloatAlign::Top) => vy_start,
        Some(FloatAlign::Center) if vy_extent > 0.0 => vy_start + (vy_extent - h) * 0.5,
        Some(FloatAlign::Bottom) if vy_extent > 0.0 => vy_start + vy_extent - h,
        _ => vy_start + float.v_offset,
    };

    Rect::new(rx, ry, w.max(0.5), h.max(0.5))
}
