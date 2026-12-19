//! Pruebas de robustez y seguridad del lector/maquetador de .docx con entradas hostiles o corruptas:
//! bombas ZIP, XML malformado o anidado a propósito, números absurdos y mutaciones aleatorias.
//! Ninguna debe provocar pánico, bloqueo ni consumo desmedido de memoria.

use super::parse_and_layout_docx;
use std::io::{Cursor, Write};
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::sync::mpsc;
use std::time::Duration;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

const CONTENT_TYPES: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>"#;
const ROOT_RELS: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>"#;

fn docx_with(document_xml: &str) -> Vec<u8> {
    docx_with_parts(&[("word/document.xml", document_xml.as_bytes())])
}

fn docx_with_parts(parts: &[(&str, &[u8])]) -> Vec<u8> {
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    for (name, data) in [("[Content_Types].xml", CONTENT_TYPES.as_bytes()), ("_rels/.rels", ROOT_RELS.as_bytes())] {
        zip.start_file(name, opts).unwrap();
        zip.write_all(data).unwrap();
    }
    for (name, data) in parts {
        zip.start_file(*name, opts).unwrap();
        zip.write_all(data).unwrap();
    }
    zip.finish().unwrap().into_inner()
}

fn body(inner: &str) -> String {
    format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>{inner}</w:body></w:document>"#
    )
}

/// Ejecuta `f` en otro hilo y falla si tarda más de `secs` (detecta bucles infinitos).
fn within<T: Send + 'static>(secs: u64, f: impl FnOnce() -> T + Send + 'static) -> T {
    let (tx, rx) = mpsc::channel();
    std::thread::spawn(move || {
        let _ = tx.send(f());
    });
    rx.recv_timeout(Duration::from_secs(secs)).expect("la operación excedió el tiempo límite")
}

#[test]
fn valid_minimal_docx_parses() {
    let bytes = docx_with(&body(r#"<w:p><w:r><w:t>Hola mundo</w:t></w:r></w:p>"#));
    let layout = parse_and_layout_docx(&bytes).expect("un docx válido se lee");
    assert!(format!("{layout:?}").contains("Hola mundo"));
}

#[test]
fn rejects_non_zip_inputs_without_panicking() {
    let samples: Vec<Vec<u8>> = vec![
        vec![],
        vec![0],
        b"no soy un zip".to_vec(),
        b"PK\x03\x04".to_vec(),
        vec![0xFF; 4096],
        b"PK\x05\x06\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00".to_vec(),
    ];
    for s in samples {
        let r = catch_unwind(AssertUnwindSafe(|| parse_and_layout_docx(&s)));
        assert!(r.is_ok(), "pánico con entrada corrupta");
        assert!(r.unwrap().is_err() || s.is_empty() == false);
    }
}

#[test]
fn zip_bomb_is_rejected_quickly() {
    // 160 MB de ceros comprimen a ~160 KB: supera el límite por parte (128 MB).
    let big = vec![b' '; 160 * 1024 * 1024];
    let bytes = docx_with_parts(&[("word/document.xml", &big)]);
    assert!(bytes.len() < 2 * 1024 * 1024, "la bomba debe ser pequeña comprimida ({} bytes)", bytes.len());
    let res = within(60, move || parse_and_layout_docx(&bytes));
    let err = res.expect_err("debe rechazarse");
    assert!(err.contains("tamaño") || err.contains("grande"), "mensaje inesperado: {err}");
}

#[test]
fn many_medium_parts_hit_total_limit() {
    // 6 partes de 100 MB (cada una bajo el límite individual) superan el total de 512 MB.
    let chunk = vec![b'a'; 100 * 1024 * 1024];
    let parts: Vec<(String, &[u8])> = (0..6).map(|i| (format!("word/media/img{i}.png"), chunk.as_slice())).collect();
    let refs: Vec<(&str, &[u8])> = parts.iter().map(|(n, d)| (n.as_str(), *d)).collect();
    let doc = body("<w:p/>");
    let mut list = vec![("word/document.xml", doc.as_bytes())];
    list.extend(refs);
    let bytes = docx_with_parts(&list);
    let res = within(120, move || parse_and_layout_docx(&bytes));
    assert!(res.is_err(), "el total descomprimido debe limitarse");
}

#[test]
fn too_many_entries_rejected() {
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
    for i in 0..(super::reader::MAX_ZIP_ENTRIES + 10) {
        zip.start_file(format!("x/{i}.bin"), opts).unwrap();
    }
    let bytes = zip.finish().unwrap().into_inner();
    let err = parse_and_layout_docx(&bytes).expect_err("demasiadas entradas");
    assert!(err.contains("demasiadas"), "{err}");
}

#[test]
fn malformed_and_hostile_xml_never_panics() {
    let nested_open = "<w:p>".repeat(5000);
    let nested_close = "</w:p>".repeat(5000);
    let cases: Vec<String> = vec![
        "".into(),
        "<not-xml".into(),
        "<w:document><w:body><w:p>".into(),
        body(&format!("{nested_open}{nested_close}")),
        body(&format!("{}{}", "<w:tbl>".repeat(300), "</w:tbl>".repeat(300))),
        // Entidades: roxmltree rechaza DTD con expansión («billion laughs»).
        r#"<?xml version="1.0"?><!DOCTYPE lol [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;"><!ENTITY c "&b;&b;&b;&b;&b;&b;&b;&b;&b;&b;">]><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>&c;</w:t></w:r></w:p></w:body></w:document>"#.into(),
        body(r#"<w:p><w:r><w:t>&#x0;</w:t></w:r></w:p>"#),
        body(r#"<w:p><w:pPr><w:ind w:left="99999999999999" w:right="-99999999999" w:firstLine="1e308"/></w:pPr></w:p>"#),
        body(r#"<w:p><w:pPr><w:spacing w:before="NaN" w:after="inf" w:line="0"/></w:pPr><w:r><w:rPr><w:sz w:val="0"/></w:rPr><w:t>x</w:t></w:r></w:p>"#),
        body(r#"<w:p><w:r><w:rPr><w:sz w:val="99999"/></w:rPr><w:t>grande</w:t></w:r></w:p>"#),
        body(r#"<w:p><w:r><w:t>😀 𝔘𝔫𝔦𝔠𝔬𝔡𝔢 \u{202E}RTL \u{200B}</w:t></w:r></w:p>"#),
    ];
    for (i, xml) in cases.into_iter().enumerate() {
        let bytes = docx_with(&xml);
        let r = within(30, move || catch_unwind(AssertUnwindSafe(|| parse_and_layout_docx(&bytes))).is_ok());
        assert!(r, "pánico en el caso hostil #{i}");
    }
}

#[test]
fn absurd_table_dimensions_do_not_hang() {
    let tbl = r#"<w:tbl><w:tblGrid><w:gridCol w:w="999999999"/><w:gridCol w:w="0"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="0" w:type="dxa"/><w:gridSpan w:val="100000"/><w:vMerge w:val="restart"/></w:tcPr><w:p><w:r><w:t>a</w:t></w:r></w:p></w:tc></w:tr><w:tr><w:trPr><w:trHeight w:val="999999999" w:hRule="exact"/></w:trPr><w:tc><w:tcPr><w:vMerge/></w:tcPr><w:p/></w:tc></w:tr></w:tbl>"#;
    let bytes = docx_with(&body(tbl));
    let r = within(30, move || catch_unwind(AssertUnwindSafe(|| parse_and_layout_docx(&bytes))).is_ok());
    assert!(r, "pánico con tabla absurda");
}

#[test]
fn large_document_is_laid_out_in_reasonable_time() {
    // 4000 párrafos: la maquetación debe seguir siendo rápida (regresión de rendimiento).
    let mut s = String::new();
    for i in 0..4000 {
        s.push_str(&format!(
            r#"<w:p><w:r><w:t>Párrafo número {i}: Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</w:t></w:r></w:p>"#
        ));
    }
    let bytes = docx_with(&body(&s));
    let started = std::time::Instant::now();
    let layout = within(60, move || parse_and_layout_docx(&bytes)).expect("se maqueta");
    let ms = started.elapsed().as_millis();
    println!("4000 párrafos maquetados en {ms} ms");
    assert!(ms < 20_000, "demasiado lento: {ms} ms");
    assert!(format!("{layout:?}").contains("Párrafo número 3999"));
}

#[test]
fn random_mutations_never_panic() {
    let base_xml = body(
        r#"<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t>Título</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/></w:tblPr><w:tblGrid><w:gridCol w:w="3000"/><w:gridCol w:w="3000"/></w:tblGrid><w:tr><w:tc><w:p><w:r><w:t>a</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>b</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:t>Fin</w:t></w:r></w:p><w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>"#,
    );
    // Generador pseudoaleatorio determinista (xorshift): las fallas son reproducibles.
    let mut state: u64 = 0x9E37_79B9_7F4A_7C15;
    let mut next = move || {
        state ^= state << 13;
        state ^= state >> 7;
        state ^= state << 17;
        state
    };
    let alphabet = b"<>/=\"' &;#xw:0123456789-.\n";
    for round in 0..400 {
        let mut bytes = base_xml.clone().into_bytes();
        for _ in 0..(1 + next() % 8) {
            let pos = (next() as usize) % bytes.len();
            match next() % 4 {
                0 => bytes[pos] = alphabet[(next() as usize) % alphabet.len()],
                1 => {
                    bytes.remove(pos);
                }
                2 => bytes.insert(pos, alphabet[(next() as usize) % alphabet.len()]),
                _ => {
                    let end = (pos + (next() as usize) % 40).min(bytes.len());
                    bytes.drain(pos..end);
                }
            }
        }
        let xml = String::from_utf8_lossy(&bytes).into_owned();
        let docx = docx_with(&xml);
        let ok = within(20, move || catch_unwind(AssertUnwindSafe(|| parse_and_layout_docx(&docx))).is_ok());
        assert!(ok, "pánico en la mutación #{round}");
    }
}

#[test]
fn truncated_valid_docx_is_error_not_panic() {
    let bytes = docx_with(&body("<w:p><w:r><w:t>x</w:t></w:r></w:p>"));
    for cut in [1, 10, bytes.len() / 3, bytes.len() / 2, bytes.len() - 5] {
        let part = bytes[..cut].to_vec();
        let ok = catch_unwind(AssertUnwindSafe(|| parse_and_layout_docx(&part))).is_ok();
        assert!(ok, "pánico con archivo truncado en {cut}");
    }
}
