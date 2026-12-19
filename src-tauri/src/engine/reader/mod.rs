pub mod blocks;
pub mod drawing;
pub mod styles;
pub mod theme;

use base64::Engine as _;
use roxmltree::Document as XmlDoc;
use std::collections::{BTreeSet, HashMap};
use std::io::{Cursor, Read};
use zip::ZipArchive;

use crate::engine::geom::twips_to_px;
use crate::engine::model::{Block, LoomaDoc, Section};
use blocks::{parse_blocks_from_container, parse_paragraph, parse_sect_pr, parse_table, ParseCtx, SectionRefs};
use styles::{parse_numbering, parse_styles};
use theme::{attr, child_named, parse_theme};

/// Límites contra «bombas ZIP» (un .docx pequeño que se expande a gigabytes y agota la memoria).
pub const MAX_ZIP_ENTRIES: usize = 20_000;
pub const MAX_ENTRY_BYTES: u64 = 128 * 1024 * 1024;
pub const MAX_TOTAL_BYTES: u64 = 512 * 1024 * 1024;

/// Profundidad máxima de anidación XML aceptada. Un documento real rara vez pasa de ~40 niveles;
/// una anidación extrema desbordaría la pila del hilo (cierre brusco de toda la aplicación).
pub const MAX_XML_DEPTH: usize = 96;

/// Calcula la profundidad máxima de anidación de elementos con una pasada lineal por los bytes,
/// sin construir el árbol (barata y a prueba de recursión).
pub fn xml_max_depth(xml: &str) -> usize {
    let b = xml.as_bytes();
    let (mut i, mut depth, mut max) = (0usize, 0usize, 0usize);
    while i < b.len() {
        if b[i] != b'<' {
            i += 1;
            continue;
        }
        if b[i..].starts_with(b"<!--") {
            i = xml[i..].find("-->").map(|p| i + p + 3).unwrap_or(b.len());
            continue;
        }
        if b[i..].starts_with(b"<![CDATA[") {
            i = xml[i..].find("]]>").map(|p| i + p + 3).unwrap_or(b.len());
            continue;
        }
        let close = b.get(i + 1) == Some(&b'/');
        let special = matches!(b.get(i + 1), Some(b'?') | Some(b'!'));
        // Busca el '>' que cierra la etiqueta respetando comillas en atributos.
        let mut j = i + 1;
        let mut quote = 0u8;
        while j < b.len() {
            let c = b[j];
            if quote != 0 {
                if c == quote {
                    quote = 0;
                }
            } else if c == b'"' || c == b'\'' {
                quote = c;
            } else if c == b'>' {
                break;
            }
            j += 1;
        }
        let self_closing = j > i && b.get(j.wrapping_sub(1)) == Some(&b'/');
        if close {
            depth = depth.saturating_sub(1);
        } else if !special {
            if !self_closing {
                depth += 1;
                max = max.max(depth);
            } else {
                max = max.max(depth + 1);
            }
        }
        i = j + 1;
    }
    max
}

/// Lee un archivo `.docx` completo desde memoria y construye un `LoomaDoc` estructurado
/// incluyendo encabezados, pies de página, columnas, estilos, tablas y gráficos DrawingML/VML.
pub fn read_docx(bytes: &[u8]) -> Result<LoomaDoc, String> {
    let cursor = Cursor::new(bytes);
    let mut archive = ZipArchive::new(cursor).map_err(|e| format!("ZIP inválido: {e}"))?;

    let mut files_text: HashMap<String, String> = HashMap::new();
    let mut files_bin: HashMap<String, Vec<u8>> = HashMap::new();

    if archive.len() > MAX_ZIP_ENTRIES {
        return Err(format!("El documento tiene demasiadas partes internas ({}).", archive.len()));
    }
    let mut total_read: u64 = 0;
    for i in 0..archive.len() {
        let entry = archive
            .by_index(i)
            .map_err(|e| format!("Error leyendo entrada ZIP: {e}"))?;
        if entry.is_dir() {
            continue;
        }
        let name = entry.name().map(|n| n.replace('\\', "/")).unwrap_or_default();
        let lower = name.to_ascii_lowercase();
        let wants_text = lower.ends_with(".xml") || lower.ends_with(".rels");
        let wants_bin = !wants_text && lower.starts_with("word/media/");
        if !wants_text && !wants_bin {
            continue;
        }
        if entry.size() > MAX_ENTRY_BYTES {
            return Err(format!("La parte «{name}» del documento es demasiado grande."));
        }
        // `take` protege aunque la cabecera del ZIP mienta sobre el tamaño descomprimido.
        let mut limited = entry.take(MAX_ENTRY_BYTES + 1);
        let mut buf = Vec::new();
        let _ = limited.read_to_end(&mut buf);
        if buf.len() as u64 > MAX_ENTRY_BYTES {
            return Err(format!("La parte «{name}» del documento supera el tamaño permitido."));
        }
        total_read += buf.len() as u64;
        if total_read > MAX_TOTAL_BYTES {
            return Err("El documento descomprimido supera el tamaño permitido.".to_string());
        }
        if wants_text {
            let text = String::from_utf8_lossy(&buf).into_owned();
            if xml_max_depth(&text) > MAX_XML_DEPTH {
                return Err(format!("La parte «{name}» tiene un anidamiento XML excesivo."));
            }
            files_text.insert(lower, text);
        } else {
            files_bin.insert(lower, buf);
        }
    }

    // 1. Settings (`word/settings.xml`): defaultTabStop, evenAndOddHeaders
    let mut default_tab_stop = 48.0f32; // 0.5 inch = 720 twips = 48 px
    let mut even_odd_headers = false;
    if let Some(settings_xml) = files_text.get("word/settings.xml") {
        if let Ok(sdoc) = XmlDoc::parse(settings_xml) {
            if let Some(dts) = sdoc
                .descendants()
                .find(|n| n.is_element() && n.tag_name().name() == "defaultTabStop")
            {
                if let Some(v) = attr(&dts, "val").and_then(|s| s.parse::<f32>().ok()) {
                    let px = twips_to_px(v);
                    if px >= 4.0 {
                        default_tab_stop = px;
                    }
                }
            }
            even_odd_headers = sdoc
                .descendants()
                .any(|n| n.is_element() && n.tag_name().name() == "evenAndOddHeaders");
        }
    }

    // 2. Tema, estilos y numeración
    let theme = files_text
        .get("word/theme/theme1.xml")
        .map(|s| parse_theme(s))
        .unwrap_or_default();
    let styles = files_text
        .get("word/styles.xml")
        .map(|s| parse_styles(s, &theme))
        .unwrap_or_else(|| parse_styles("", &theme));
    let numbering = files_text
        .get("word/numbering.xml")
        .map(|s| parse_numbering(s))
        .unwrap_or_default();

    // 3. Relaciones del documento principal (imágenes + encabezados/pies)
    let (doc_media_rels, doc_part_rels) = parse_rels_map(
        files_text.get("word/_rels/document.xml.rels").map(|s| s.as_str()),
        &files_bin,
    );

    // 4. Fuentes realmente usadas: las registran los párrafos/ejecuciones al leerse.
    //    (fontTable.xml declara TODAS las fuentes, incluidas MS Mincho / MS Gothic que Word añade
    //    siempre y que el texto no usa; no deben aparecer como «faltantes»).
    let mut used_fonts: BTreeSet<String> = BTreeSet::new();


    // 5. Cuerpo principal (`word/document.xml`)
    let doc_xml = files_text
        .get("word/document.xml")
        .ok_or_else(|| "El archivo .docx no contiene word/document.xml".to_string())?;
    let xml_doc = XmlDoc::parse(doc_xml).map_err(|e| format!("XML inválido en document.xml: {e}"))?;

    let body = xml_doc
        .descendants()
        .find(|n| n.is_element() && n.tag_name().name() == "body")
        .ok_or_else(|| "No se encontró <w:body>".to_string())?;

    let mut word_count = 0usize;
    let mut char_count = 0usize;

    let mut ctx = ParseCtx {
        theme: &theme,
        styles: &styles,
        numbering: &numbering,
        rels: &doc_media_rels,
        used_fonts: &mut used_fonts,
        word_count: &mut word_count,
        char_count: &mut char_count,
    };

    let mut sections_with_refs: Vec<(Section, SectionRefs)> = Vec::new();
    let mut current_blocks: Vec<Block> = Vec::new();

    for ch in body.children().filter(|c| c.is_element()) {
        let tag = ch.tag_name().name();
        match tag {
            "p" => {
                let p = parse_paragraph(&ch, &mut ctx);
                current_blocks.push(Block::Paragraph(p));
                if let Some(ppr) = child_named(&ch, "pPr") {
                    if let Some(sect_pr) = child_named(&ppr, "sectPr") {
                        let (mut sect, refs) = parse_sect_pr(&sect_pr);
                        sect.blocks = std::mem::take(&mut current_blocks);
                        sections_with_refs.push((sect, refs));
                    }
                }
            }
            "tbl" => {
                let tbl = parse_table(&ch, &mut ctx);
                current_blocks.push(Block::Table(tbl));
            }
            "sdt" => {
                if let Some(sc) = child_named(&ch, "sdtContent") {
                    current_blocks.extend(parse_blocks_from_container(&sc, &mut ctx));
                }
            }
            "sectPr" => {
                let (mut sect, refs) = parse_sect_pr(&ch);
                sect.blocks = std::mem::take(&mut current_blocks);
                sections_with_refs.push((sect, refs));
            }
            _ => {}
        }
    }

    if !current_blocks.is_empty() || sections_with_refs.is_empty() {
        sections_with_refs.push((
            Section {
                page_width: 793.7,
                page_height: 1122.5,
                margin_top: 96.0,
                margin_right: 96.0,
                margin_bottom: 96.0,
                margin_left: 96.0,
                header_dist: 48.0,
                footer_dist: 48.0,
                title_pg: false,
                columns_count: 1,
                columns_space: 48.0,
                column_widths: Vec::new(),
                header_default: None,
                header_first: None,
                header_even: None,
                footer_default: None,
                footer_first: None,
                footer_even: None,
                blocks: current_blocks,
            },
            SectionRefs::default(),
        ));
    }

    // 6. Cargar encabezados y pies de página (con herencia link-to-previous como WordCraft)
    let mut parsed_parts_cache: HashMap<String, Vec<Block>> = HashMap::new();
    let mut load_part = |rid: &Option<String>,
                         used_fonts: &mut BTreeSet<String>|
     -> Option<Vec<Block>> {
        let rid_str = rid.as_ref()?;
        let target_path = doc_part_rels.get(rid_str)?;
        if let Some(cached) = parsed_parts_cache.get(target_path) {
            return Some(cached.clone());
        }
        let xml = files_text.get(target_path)?;
        let part_doc = XmlDoc::parse(xml).ok()?;
        let root = part_doc.root_element();

        // Relaciones propias del header/footer (ej. `word/_rels/header1.xml.rels`)
        let rels_path = if let Some(fname) = target_path.strip_prefix("word/") {
            format!("word/_rels/{}.rels", fname)
        } else {
            String::new()
        };
        let (part_media_rels, _) = parse_rels_map(
            files_text.get(&rels_path).map(|s| s.as_str()),
            &files_bin,
        );
        let mut dummy_w = 0usize;
        let mut dummy_c = 0usize;
        let mut pctx = ParseCtx {
            theme: &theme,
            styles: &styles,
            numbering: &numbering,
            rels: &part_media_rels,
            used_fonts,
            word_count: &mut dummy_w,
            char_count: &mut dummy_c,
        };
        let blks = parse_blocks_from_container(&root, &mut pctx);
        parsed_parts_cache.insert(target_path.clone(), blks.clone());
        Some(blks)
    };

    let mut prev_h_def: Option<Vec<Block>> = None;
    let mut prev_h_first: Option<Vec<Block>> = None;
    let mut prev_h_even: Option<Vec<Block>> = None;
    let mut prev_f_def: Option<Vec<Block>> = None;
    let mut prev_f_first: Option<Vec<Block>> = None;
    let mut prev_f_even: Option<Vec<Block>> = None;

    let mut sections = Vec::with_capacity(sections_with_refs.len());
    for (mut sect, refs) in sections_with_refs {
        let h_def = load_part(&refs.header_default, &mut used_fonts).or_else(|| prev_h_def.clone());
        let h_first = load_part(&refs.header_first, &mut used_fonts).or_else(|| prev_h_first.clone());
        let h_even = load_part(&refs.header_even, &mut used_fonts).or_else(|| prev_h_even.clone());
        let f_def = load_part(&refs.footer_default, &mut used_fonts).or_else(|| prev_f_def.clone());
        let f_first = load_part(&refs.footer_first, &mut used_fonts).or_else(|| prev_f_first.clone());
        let f_even = load_part(&refs.footer_even, &mut used_fonts).or_else(|| prev_f_even.clone());

        prev_h_def = h_def.clone();
        prev_h_first = h_first.clone();
        prev_h_even = h_even.clone();
        prev_f_def = f_def.clone();
        prev_f_first = f_first.clone();
        prev_f_even = f_even.clone();

        sect.header_default = h_def;
        sect.header_first = h_first;
        sect.header_even = h_even;
        sect.footer_default = f_def;
        sect.footer_first = f_first;
        sect.footer_even = f_even;
        sections.push(sect);
    }

    Ok(LoomaDoc {
        sections,
        default_tab_stop,
        even_odd_headers,
        used_fonts: used_fonts.into_iter().collect(),
        word_count,
        char_count,
    })
}

/// Parsea un archivo `.rels` y devuelve:
/// 1) `rId -> data:image/...;base64,...` para recursos multimedia
/// 2) `rId -> word/header1.xml` (ruta normalizada en minúsculas) para partes XML
fn parse_rels_map(
    rels_xml: Option<&str>,
    files_bin: &HashMap<String, Vec<u8>>,
) -> (HashMap<String, String>, HashMap<String, String>) {
    let mut media_rels = HashMap::new();
    let mut part_rels = HashMap::new();
    let Some(xml) = rels_xml else {
        return (media_rels, part_rels);
    };
    let Ok(rels_doc) = XmlDoc::parse(xml) else {
        return (media_rels, part_rels);
    };
    for node in rels_doc
        .descendants()
        .filter(|n| n.is_element() && n.tag_name().name() == "Relationship")
    {
        let Some(id) = attr(&node, "Id") else { continue };
        let Some(target) = attr(&node, "Target") else { continue };
        let norm = target.trim_start_matches('/').replace('\\', "/");
        let full = if norm.to_ascii_lowercase().starts_with("word/") {
            norm.to_ascii_lowercase()
        } else {
            format!("word/{}", norm.trim_start_matches("./").to_ascii_lowercase())
        };
        if let Some(bin) = files_bin.get(&full) {
            let mime = if full.ends_with(".png") {
                "image/png"
            } else if full.ends_with(".jpg") || full.ends_with(".jpeg") {
                "image/jpeg"
            } else if full.ends_with(".gif") {
                "image/gif"
            } else if full.ends_with(".svg") {
                "image/svg+xml"
            } else if full.ends_with(".webp") {
                "image/webp"
            } else if full.ends_with(".bmp") {
                "image/bmp"
            } else {
                "application/octet-stream"
            };
            let b64 = base64::engine::general_purpose::STANDARD.encode(bin);
            media_rels.insert(id.to_string(), format!("data:{};base64,{}", mime, b64));
        } else if full.ends_with(".xml") {
            part_rels.insert(id.to_string(), full);
        }
    }
    (media_rels, part_rels)
}

#[cfg(test)]
mod header_footer_tests {
    use super::read_docx;

    /// Un .docx exportado por Looma con encabezado y pie debe conservarlos al leerse
    /// (se omite si `LOOMA_HF_DOCX` no apunta a un archivo de muestra).
    #[test]
    fn reads_exported_header_and_footer() {
        let Ok(path) = std::env::var("LOOMA_HF_DOCX") else { return };
        let bytes = std::fs::read(path).expect("muestra");
        let doc = read_docx(&bytes).expect("lectura");
        let sect = format!("{:?}", doc.sections);
        let hdr = format!("{:?}", doc.sections.iter().map(|s| &s.header_default).collect::<Vec<_>>());
        let ftr = format!("{:?}", doc.sections.iter().map(|s| &s.footer_default).collect::<Vec<_>>());
        assert!(!sect.is_empty());
        assert!(hdr.contains("Confidencial"), "falta el encabezado: {hdr}");
        assert!(ftr.contains("No distribuir"), "falta el pie: {ftr}");
    }
}

#[cfg(test)]
mod depth_tests {
    use super::*;

    #[test]
    fn measures_depth() {
        assert_eq!(xml_max_depth("<a><b><c/></b></a>"), 3);
        assert_eq!(xml_max_depth("<?xml version=\"1.0\"?><a x=\"<b>\"><!-- <z><z> --><![CDATA[<q><q>]]></a>"), 1);
        assert_eq!(xml_max_depth(""), 0);
        assert_eq!(xml_max_depth(&format!("{}{}", "<p>".repeat(500), "</p>".repeat(500))), 500);
    }
}
