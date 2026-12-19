use serde::Serialize;

use super::geom::FloatSpec;

/// Relleno de forma o fondo (sólido o degradado lineal).
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum PaintFill {
    Solid {
        color: String,
        opacity: f32,
    },
    LinearGradient {
        angle_deg: f32,
        stops: Vec<GradientStop>,
    },
}

#[derive(Debug, Clone, Serialize)]
pub struct GradientStop {
    pub offset: f32, // 0..100
    pub color: String,
    pub opacity: f32,
}

#[derive(Debug, Clone, Serialize)]
pub struct StrokeStyle {
    pub color: String,
    pub width: f32,
    pub opacity: f32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum TextAlign {
    Left,
    Center,
    Right,
    Justify,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum VertAlign {
    Baseline,
    Superscript,
    Subscript,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum VAlign {
    Top,
    Center,
    Bottom,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum VMerge {
    None,
    Restart,
    Continue,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TabAlign {
    Left,
    Center,
    Right,
    Decimal,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TabLeader {
    None,
    Dot,
    Hyphen,
    Underscore,
}

#[derive(Debug, Clone, Copy)]
pub struct TabStop {
    pub pos: f32,
    pub align: TabAlign,
    pub leader: TabLeader,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FieldKind {
    Page,
    NumPages,
}

#[derive(Debug, Clone, Copy)]
pub struct CellMargins {
    pub top: f32,
    pub right: f32,
    pub bottom: f32,
    pub left: f32,
}

impl Default for CellMargins {
    fn default() -> Self {
        Self {
            top: 4.0,
            right: 8.0,
            bottom: 4.0,
            left: 8.0,
        }
    }
}

/// Geometría de un objeto DrawingML / VML.
#[derive(Debug, Clone)]
pub enum ShapeKind {
    Rect { rx: f32 },
    Ellipse,
    Preset { prst: String },
    CustomPath { d: String },
    Image { data_url: String },
    Group { children: Vec<GroupChild> },
}

#[derive(Debug, Clone)]
pub struct GroupChild {
    pub rel_x: f32,
    pub rel_y: f32,
    pub rel_w: f32,
    pub rel_h: f32,
    pub kind: ShapeKind,
    pub fill: Option<PaintFill>,
    pub stroke: Option<StrokeStyle>,
    pub rot_deg: f32,
    pub flip_h: bool,
    pub flip_v: bool,
    pub text_box: Option<Vec<Block>>,
    pub text_inset: (f32, f32, f32, f32), // top, right, bottom, left
    pub text_valign: VAlign,
}

#[derive(Debug, Clone)]
pub struct DrawingObject {
    pub width: f32,
    pub height: f32,
    pub kind: ShapeKind,
    pub fill: Option<PaintFill>,
    pub stroke: Option<StrokeStyle>,
    pub blip_fill_data_url: Option<String>,
    pub rot_deg: f32,
    pub flip_h: bool,
    pub flip_v: bool,
    pub text_box: Option<Vec<Block>>,
    pub text_inset: (f32, f32, f32, f32),
    pub text_valign: VAlign,
    /// `Some(float)` si es un `wp:anchor` flotante; `None` si es `wp:inline`.
    pub float: Option<FloatSpec>,
}

#[derive(Debug, Clone)]
pub struct Run {
    pub text: String,
    pub font: String,
    pub size: f32,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub strike: bool,
    pub color: String,
    pub highlight: Option<String>,
    pub vert_align: VertAlign,
    pub all_caps: bool,
    pub letter_spacing: f32,
}

#[derive(Debug, Clone)]
pub enum InlineItem {
    Text(Run),
    Tab {
        font: String,
        size: f32,
        color: String,
    },
    Field {
        kind: FieldKind,
        font: String,
        size: f32,
        bold: bool,
        italic: bool,
        color: String,
    },
    LineBreak,
    PageBreak,
    ColumnBreak,
    InlineDrawing(DrawingObject),
}

#[derive(Debug, Clone)]
pub struct BorderSide {
    pub color: String,
    pub width: f32,
    pub dashed: bool,
}

#[derive(Debug, Clone, Default)]
pub struct BorderSet {
    pub top: Option<BorderSide>,
    pub bottom: Option<BorderSide>,
    pub left: Option<BorderSide>,
    pub right: Option<BorderSide>,
    pub inside_h: Option<BorderSide>,
    pub inside_v: Option<BorderSide>,
}

#[derive(Debug, Clone)]
pub struct Paragraph {
    pub align: TextAlign,
    pub space_before: f32,
    pub space_after: f32,
    pub line_height: Option<f32>,      // exact/atLeast in px
    pub line_height_exact: bool,
    pub line_multiple: f32,            // e.g. 1.15
    pub indent_left: f32,
    pub indent_right: f32,
    pub indent_first_line: f32,        // negative for hanging indent
    pub list_num_id: Option<String>,
    pub list_ilvl: usize,
    pub list_bullet: Option<String>,
    pub list_is_ordered: bool,
    pub shading: Option<String>,
    pub borders: BorderSet,
    pub tabs: Vec<TabStop>,
    pub keep_next: bool,
    pub keep_lines: bool,
    pub page_break_before: bool,
    pub inlines: Vec<InlineItem>,
    pub floats: Vec<DrawingObject>,
    /// Tamaño base de fuente del párrafo (para párrafos vacíos espaciadores).
    pub default_font: String,
    pub default_font_size: f32,
}

#[derive(Debug, Clone)]
pub struct TableCell {
    pub width: Option<f32>,
    pub grid_span: usize,
    pub v_merge: VMerge,
    pub v_align: VAlign,
    pub margins: Option<CellMargins>,
    pub shading: Option<String>,
    pub borders: BorderSet,
    pub blocks: Vec<Block>,
}

#[derive(Debug, Clone)]
pub struct TableRow {
    pub min_height: f32,
    pub exact_height: bool,
    pub is_header: bool,
    pub cant_split: bool,
    pub cells: Vec<TableCell>,
}

#[derive(Debug, Clone)]
pub struct Table {
    pub align: TextAlign,
    pub indent_x: f32,
    pub preferred_width_pct: Option<f32>, // 0.0..=1.0 (ej. 5000 pct -> 1.0)
    pub preferred_width_px: Option<f32>,
    pub grid_cols: Vec<f32>,
    pub borders: BorderSet,
    pub default_margins: CellMargins,
    pub rows: Vec<TableRow>,
}

#[derive(Debug, Clone)]
pub enum Block {
    Paragraph(Paragraph),
    Table(Table),
}

#[derive(Debug, Clone)]
pub struct Section {
    pub page_width: f32,
    pub page_height: f32,
    pub margin_top: f32,
    pub margin_right: f32,
    pub margin_bottom: f32,
    pub margin_left: f32,
    pub header_dist: f32,
    pub footer_dist: f32,
    pub title_pg: bool,
    pub columns_count: usize,
    pub columns_space: f32,
    pub column_widths: Vec<f32>,
    pub header_default: Option<Vec<Block>>,
    pub header_first: Option<Vec<Block>>,
    pub header_even: Option<Vec<Block>>,
    pub footer_default: Option<Vec<Block>>,
    pub footer_first: Option<Vec<Block>>,
    pub footer_even: Option<Vec<Block>>,
    pub blocks: Vec<Block>,
}

#[derive(Debug, Clone)]
pub struct LoomaDoc {
    pub sections: Vec<Section>,
    pub default_tab_stop: f32,
    pub even_odd_headers: bool,
    pub used_fonts: Vec<String>,
    pub word_count: usize,
    pub char_count: usize,
}

// ---------------------------------------------------------------------------
// Display List (Salida serializable hacia el visor SVG/Canvas en React)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum DisplayItem {
    Rect {
        x: f32,
        y: f32,
        w: f32,
        h: f32,
        rx: f32,
        fill: Option<PaintFill>,
        stroke: Option<StrokeStyle>,
        #[serde(skip_serializing_if = "Option::is_none")]
        transform: Option<String>,
    },
    Ellipse {
        cx: f32,
        cy: f32,
        rx: f32,
        ry: f32,
        fill: Option<PaintFill>,
        stroke: Option<StrokeStyle>,
        #[serde(skip_serializing_if = "Option::is_none")]
        transform: Option<String>,
    },
    Path {
        d: String,
        fill: Option<PaintFill>,
        stroke: Option<StrokeStyle>,
        #[serde(skip_serializing_if = "Option::is_none")]
        transform: Option<String>,
    },
    Line {
        x1: f32,
        y1: f32,
        x2: f32,
        y2: f32,
        color: String,
        width: f32,
        #[serde(skip_serializing_if = "Option::is_none")]
        dash: Option<String>,
    },
    Image {
        x: f32,
        y: f32,
        w: f32,
        h: f32,
        data_url: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        transform: Option<String>,
    },
    Text {
        x: f32,
        y: f32, // baseline y
        text: String,
        font: String,
        size: f32,
        bold: bool,
        italic: bool,
        underline: bool,
        color: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        max_w: Option<f32>,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum RegionKind {
    Paragraph,
    TableCell,
    TextBox,
    Header,
    Footer,
}

#[derive(Debug, Clone)]
pub struct PlacedSpan {
    pub x: f32,
    pub w: f32,
    pub char_start: usize,
    pub char_end: usize,
    pub text: String,
    pub font: String,
    pub size: f32,
    pub bold: bool,
    pub italic: bool,
}

#[derive(Debug, Clone)]
pub struct PlacedLine {
    pub y: f32,
    pub height: f32,
    pub start_x: f32,
    pub spans: Vec<PlacedSpan>,
}

/// Región estructural editable unificada (una celda completa de tabla —llena o vacía—,
/// un párrafo completo, una caja de texto o una zona de encabezado/pie de página).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EditableRegion {
    pub id: String,
    pub kind: RegionKind,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub pad_top: f32,
    pub pad_right: f32,
    pub pad_bottom: f32,
    pub pad_left: f32,
    pub v_align: String, // "top" | "center" | "bottom"
    pub align: String,   // "left" | "center" | "right" | "justify"
    pub font: String,
    pub size: f32,
    pub bold: bool,
    pub italic: bool,
    pub color: String,
    pub line_height: f32,
    pub text: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub table_id: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub section_idx: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub block_idx: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub row_idx: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub col_idx: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub para_idx: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cell_rect: Option<super::geom::Rect>,
    /// Líneas exactas colocadas por el motor de layout (patrón WordCraft `Placed::Lines`) para hit-testing y caret 1:1.
    #[serde(skip_serializing)]
    pub lines: Vec<PlacedLine>,
}

/// Marca de revisión ortográfica (rojo ondulado) o gramatical/acentuación (azul ondulado)
/// calculada en Rust con métricas TrueType exactas (inspirada en WordCraft `para/proof.rs`).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProofMark {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub kind: String, // "spelling" | "grammar"
    pub word: String,
    pub suggestion: String,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayPage {
    pub page_index: usize,
    pub width: f32,
    pub height: f32,
    pub margin_top: f32,
    pub margin_right: f32,
    pub margin_bottom: f32,
    pub margin_left: f32,
    pub header_zone_y: f32,
    pub footer_zone_y: f32,
    /// Capa 1: formas/fondos detrás del texto (`behindDoc="1"`).
    pub behind: Vec<DisplayItem>,
    /// Capa 2: encabezados, pies, texto, tablas, bordes, subrayados e imágenes en línea.
    pub content: Vec<DisplayItem>,
    /// Capa 3: formas, cuadros de texto e imágenes flotantes sobre el texto.
    pub front: Vec<DisplayItem>,
    /// Regiones estructurales editables unificadas (celdas de tabla, párrafos, cajas de texto, H/F).
    pub regions: Vec<EditableRegion>,
    /// Subrayados ondulados de ortografía (rojo) y acentuación/gramática (azul).
    pub proof_marks: Vec<ProofMark>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeLayoutResult {
    pub pages: Vec<DisplayPage>,
    pub used_fonts: Vec<String>,
    pub word_count: usize,
    pub char_count: usize,
    pub paper_size: String,
}
