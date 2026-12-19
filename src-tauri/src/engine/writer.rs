use std::io::{Cursor, Write};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

use crate::engine::model::{
    Block, BorderSet, BorderSide, InlineItem, LoomaDoc, Paragraph, Section, Table, TextAlign,
    VAlign,
};

fn px_to_twips(px: f32) -> i32 {
    (px * 15.0).round() as i32
}

fn px_to_half_pts(px: f32) -> i32 {
    ((px * 72.0 / 96.0) * 2.0).round().max(12.0) as i32
}

fn esc(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn strip_hash(color: &str) -> String {
    color.trim().trim_start_matches('#').to_string()
}

fn write_border_side(tag: &str, side: &Option<BorderSide>, out: &mut String) {
    if let Some(b) = side {
        let sz = ((b.width * 72.0 / 96.0) * 8.0).round().max(4.0) as i32;
        out.push_str(&format!(
            "<w:{} w:val=\"single\" w:sz=\"{}\" w:space=\"0\" w:color=\"{}\"/>",
            tag,
            sz,
            strip_hash(&b.color)
        ));
    }
}

fn write_borders(tag: &str, b: &BorderSet, out: &mut String) {
    if b.top.is_none()
        && b.bottom.is_none()
        && b.left.is_none()
        && b.right.is_none()
        && b.inside_h.is_none()
        && b.inside_v.is_none()
    {
        return;
    }
    out.push_str(&format!("<w:{}>", tag));
    write_border_side("top", &b.top, out);
    write_border_side("left", &b.left, out);
    write_border_side("bottom", &b.bottom, out);
    write_border_side("right", &b.right, out);
    write_border_side("insideH", &b.inside_h, out);
    write_border_side("insideV", &b.inside_v, out);
    out.push_str(&format!("</w:{}>", tag));
}

fn write_paragraph_xml(p: &Paragraph, out: &mut String) {
    out.push_str("<w:p><w:pPr>");
    let jc = match p.align {
        TextAlign::Center => "center",
        TextAlign::Right => "right",
        TextAlign::Justify => "both",
        TextAlign::Left => "left",
    };
    out.push_str(&format!("<w:jc w:val=\"{}\"/>", jc));
    let before = px_to_twips(p.space_before);
    let after = px_to_twips(p.space_after);
    let line = (p.line_multiple * 240.0).round().max(200.0) as i32;
    out.push_str(&format!(
        "<w:spacing w:before=\"{}\" w:after=\"{}\" w:line=\"{}\" w:lineRule=\"auto\"/>",
        before, after, line
    ));
    if let Some(ref bg) = p.shading {
        out.push_str(&format!(
            "<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"{}\"/>",
            strip_hash(bg)
        ));
    }
    write_borders("pBdr", &p.borders, out);
    out.push_str("</w:pPr>");

    for item in &p.inlines {
        match item {
            InlineItem::Text(r) => {
                out.push_str("<w:r><w:rPr>");
                out.push_str(&format!(
                    "<w:rFonts w:ascii=\"{}\" w:hAnsi=\"{}\" w:cs=\"{}\"/>",
                    esc(&r.font),
                    esc(&r.font),
                    esc(&r.font)
                ));
                if r.bold {
                    out.push_str("<w:b/>");
                }
                if r.italic {
                    out.push_str("<w:i/>");
                }
                if r.underline {
                    out.push_str("<w:u w:val=\"single\"/>");
                }
                if r.strike {
                    out.push_str("<w:strike/>");
                }
                let sz = px_to_half_pts(r.size);
                out.push_str(&format!("<w:sz w:val=\"{}\"/><w:szCs w:val=\"{}\"/>", sz, sz));
                out.push_str(&format!("<w:color w:val=\"{}\"/>", strip_hash(&r.color)));
                out.push_str("</w:rPr>");
                out.push_str(&format!("<w:t xml:space=\"preserve\">{}</w:t></w:r>", esc(&r.text)));
            }
            InlineItem::Tab { .. } => out.push_str("<w:r><w:tab/></w:r>"),
            InlineItem::LineBreak => out.push_str("<w:r><w:br/></w:r>"),
            InlineItem::PageBreak => out.push_str("<w:r><w:br w:type=\"page\"/></w:r>"),
            InlineItem::ColumnBreak => out.push_str("<w:r><w:br w:type=\"column\"/></w:r>"),
            _ => {}
        }
    }
    out.push_str("</w:p>");
}

fn write_table_xml(tbl: &Table, out: &mut String) {
    out.push_str("<w:tbl><w:tblPr>");
    let jc = match tbl.align {
        TextAlign::Center => "center",
        TextAlign::Right => "right",
        _ => "left",
    };
    out.push_str(&format!("<w:jc w:val=\"{}\"/>", jc));
    write_borders("tblBorders", &tbl.borders, out);
    out.push_str("</w:tblPr><w:tblGrid>");
    for &w in &tbl.grid_cols {
        out.push_str(&format!("<w:gridCol w:w=\"{}\"/>", px_to_twips(w).max(200)));
    }
    out.push_str("</w:tblGrid>");

    for row in &tbl.rows {
        out.push_str("<w:tr><w:trPr>");
        if row.min_height > 0.0 {
            out.push_str(&format!(
                "<w:trHeight w:val=\"{}\"/>",
                px_to_twips(row.min_height)
            ));
        }
        if row.is_header {
            out.push_str("<w:tblHeader/>");
        }
        if row.cant_split {
            out.push_str("<w:cantSplit/>");
        }
        out.push_str("</w:trPr>");

        for cell in &row.cells {
            out.push_str("<w:tc><w:tcPr>");
            if let Some(w) = cell.width {
                out.push_str(&format!(
                    "<w:tcW w:w=\"{}\" w:type=\"dxa\"/>",
                    px_to_twips(w).max(200)
                ));
            }
            if cell.grid_span > 1 {
                out.push_str(&format!("<w:gridSpan w:val=\"{}\"/>", cell.grid_span));
            }
            write_borders("tcBorders", &cell.borders, out);
            if let Some(ref bg) = cell.shading {
                out.push_str(&format!(
                    "<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"{}\"/>",
                    strip_hash(bg)
                ));
            }
            let va = match cell.v_align {
                VAlign::Center => "center",
                VAlign::Bottom => "bottom",
                VAlign::Top => "top",
            };
            out.push_str(&format!("<w:vAlign w:val=\"{}\"/>", va));
            out.push_str("</w:tcPr>");

            if cell.blocks.is_empty() {
                out.push_str("<w:p/>");
            } else {
                for blk in &cell.blocks {
                    match blk {
                        Block::Paragraph(p) => write_paragraph_xml(p, out),
                        Block::Table(nested) => write_table_xml(nested, out),
                    }
                }
            }
            out.push_str("</w:tc>");
        }
        out.push_str("</w:tr>");
    }
    out.push_str("</w:tbl>");
}

fn write_sect_pr(s: &Section, has_hdr: bool, has_ftr: bool, out: &mut String) {
    out.push_str("<w:sectPr>");
    if has_hdr {
        out.push_str("<w:headerReference w:type=\"default\" r:id=\"rIdHdr1\"/>");
    }
    if has_ftr {
        out.push_str("<w:footerReference w:type=\"default\" r:id=\"rIdFtr1\"/>");
    }
    let orient = if s.page_width > s.page_height {
        " w:orient=\"landscape\""
    } else {
        ""
    };
    out.push_str(&format!(
        "<w:pgSz w:w=\"{}\" w:h=\"{}\"{}/>",
        px_to_twips(s.page_width),
        px_to_twips(s.page_height),
        orient
    ));
    out.push_str(&format!(
        "<w:pgMar w:top=\"{}\" w:right=\"{}\" w:bottom=\"{}\" w:left=\"{}\" w:header=\"{}\" w:footer=\"{}\"/>",
        px_to_twips(s.margin_top),
        px_to_twips(s.margin_right),
        px_to_twips(s.margin_bottom),
        px_to_twips(s.margin_left),
        px_to_twips(s.header_dist),
        px_to_twips(s.footer_dist)
    ));
    if s.columns_count > 1 {
        out.push_str(&format!(
            "<w:cols w:num=\"{}\" w:space=\"{}\"/>",
            s.columns_count,
            px_to_twips(s.columns_space)
        ));
    }
    out.push_str("</w:sectPr>");
}

/// Serializa un `LoomaDoc` completo a bytes OpenXML `.docx` válidos directamente en Rust.
pub fn write_docx(doc: &LoomaDoc) -> Result<Vec<u8>, String> {
    let mut buf = Cursor::new(Vec::new());
    let mut zip = ZipWriter::new(&mut buf);
    let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

    let first_sect = doc.sections.first();
    let has_hdr = first_sect.and_then(|s| s.header_default.as_ref()).is_some();
    let has_ftr = first_sect.and_then(|s| s.footer_default.as_ref()).is_some();

    // 1. [Content_Types].xml
    let mut ct = String::from(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>"#,
    );
    if has_hdr {
        ct.push_str("\n  <Override PartName=\"/word/header1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml\"/>");
    }
    if has_ftr {
        ct.push_str("\n  <Override PartName=\"/word/footer1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml\"/>");
    }
    ct.push_str("\n</Types>");
    zip.start_file("[Content_Types].xml", opts).map_err(|e| e.to_string())?;
    zip.write_all(ct.as_bytes()).map_err(|e| e.to_string())?;

    // 2. _rels/.rels
    let root_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>"#;
    zip.start_file("_rels/.rels", opts).map_err(|e| e.to_string())?;
    zip.write_all(root_rels.as_bytes()).map_err(|e| e.to_string())?;

    // 3. docProps/core.xml
    let core_xml = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:creator>Looma Docs Desktop</dc:creator>
</cp:coreProperties>"#;
    zip.start_file("docProps/core.xml", opts).map_err(|e| e.to_string())?;
    zip.write_all(core_xml.as_bytes()).map_err(|e| e.to_string())?;

    // 4. word/_rels/document.xml.rels
    let mut doc_rels = String::from(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">"#,
    );
    if has_hdr {
        doc_rels.push_str("\n  <Relationship Id=\"rIdHdr1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/header\" Target=\"header1.xml\"/>");
    }
    if has_ftr {
        doc_rels.push_str("\n  <Relationship Id=\"rIdFtr1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer\" Target=\"footer1.xml\"/>");
    }
    doc_rels.push_str("\n</Relationships>");
    zip.start_file("word/_rels/document.xml.rels", opts).map_err(|e| e.to_string())?;
    zip.write_all(doc_rels.as_bytes()).map_err(|e| e.to_string())?;

    // 5. word/header1.xml & word/footer1.xml
    if let Some(hdr_blks) = first_sect.and_then(|s| s.header_default.as_ref()) {
        let mut hxml = String::from(
            r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">"#,
        );
        for blk in hdr_blks {
            match blk {
                Block::Paragraph(p) => write_paragraph_xml(p, &mut hxml),
                Block::Table(t) => write_table_xml(t, &mut hxml),
            }
        }
        hxml.push_str("</w:hdr>");
        zip.start_file("word/header1.xml", opts).map_err(|e| e.to_string())?;
        zip.write_all(hxml.as_bytes()).map_err(|e| e.to_string())?;
    }

    if let Some(ftr_blks) = first_sect.and_then(|s| s.footer_default.as_ref()) {
        let mut fxml = String::from(
            r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">"#,
        );
        for blk in ftr_blks {
            match blk {
                Block::Paragraph(p) => write_paragraph_xml(p, &mut fxml),
                Block::Table(t) => write_table_xml(t, &mut fxml),
            }
        }
        fxml.push_str("</w:ftr>");
        zip.start_file("word/footer1.xml", opts).map_err(|e| e.to_string())?;
        zip.write_all(fxml.as_bytes()).map_err(|e| e.to_string())?;
    }

    // 6. word/document.xml
    let mut dxml = String::from(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>"#,
    );
    for (idx, sect) in doc.sections.iter().enumerate() {
        for blk in &sect.blocks {
            match blk {
                Block::Paragraph(p) => write_paragraph_xml(p, &mut dxml),
                Block::Table(t) => write_table_xml(t, &mut dxml),
            }
        }
        if idx + 1 == doc.sections.len() {
            write_sect_pr(sect, has_hdr, has_ftr, &mut dxml);
        }
    }
    dxml.push_str("</w:body></w:document>");
    zip.start_file("word/document.xml", opts).map_err(|e| e.to_string())?;
    zip.write_all(dxml.as_bytes()).map_err(|e| e.to_string())?;

    zip.finish().map_err(|e| e.to_string())?;
    Ok(buf.into_inner())
}
