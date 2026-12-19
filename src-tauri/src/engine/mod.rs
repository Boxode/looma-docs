pub mod fonts;
pub mod geom;
pub mod layout;
pub mod model;
pub mod reader;
pub mod session;
pub mod table_ops;
pub mod writer;

use model::NativeLayoutResult;

/// Punto de entrada principal del motor nativo Rust de Looma Docs:
/// OpenXML (.docx) → Modelo LoomaDoc → Métricas TrueType → Layout 2D paginado → Display List.
pub fn parse_and_layout_docx(docx_bytes: &[u8]) -> Result<NativeLayoutResult, String> {
    let doc = reader::read_docx(docx_bytes)?;
    Ok(layout::layout_document(&doc))
}

#[cfg(test)]
mod security_tests;

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::model::DisplayItem;

    #[test]
    fn test_layout_real_docx_sample() {
        let sample_path = r"C:\Users\ctofa\.gemini\antigravity\brain\4213acdd-e23d-4210-84d5-85985729e919\.user_uploaded\media_1797280839203_89997e85.docx";
        let Ok(bytes) = std::fs::read(sample_path) else {
            return;
        };
        let result = parse_and_layout_docx(&bytes).expect("parse_and_layout_docx failed");
        println!(
            "=== LAYOUT SUMMARY ===\nPages: {}, Words: {}, Chars: {}, Paper: {}\nFonts: {:?}",
            result.pages.len(),
            result.word_count,
            result.char_count,
            result.paper_size,
            result.used_fonts
        );
        for page in &result.pages {
            let count_items = |items: &[DisplayItem]| -> (usize, usize, usize, usize, usize, usize) {
                let (mut r, mut e, mut p, mut l, mut i, mut t) = (0, 0, 0, 0, 0, 0);
                for it in items {
                    match it {
                        DisplayItem::Rect { .. } => r += 1,
                        DisplayItem::Ellipse { .. } => e += 1,
                        DisplayItem::Path { .. } => p += 1,
                        DisplayItem::Line { .. } => l += 1,
                        DisplayItem::Image { .. } => i += 1,
                        DisplayItem::Text { .. } => t += 1,
                    }
                }
                (r, e, p, l, i, t)
            };
            let b = count_items(&page.behind);
            let c = count_items(&page.content);
            let f = count_items(&page.front);
            println!(
                "Page {} ({:.1}x{:.1}px): behind={:?} content={:?} front={:?} (R,E,P,L,I,T)",
                page.page_index + 1,
                page.width,
                page.height,
                b,
                c,
                f
            );
            // Print first few text items on each page with their (x, y)
            let mut printed = 0;
            for it in page.content.iter().chain(page.front.iter()) {
                if let DisplayItem::Text { x, y, text, size, .. } = it {
                    if !text.trim().is_empty() && printed < 6 {
                        println!("   txt @ ({:.1}, {:.1}) {:.1}px: {:?}", x, y, size, text);
                        printed += 1;
                    }
                }
            }
        }
        assert!(!result.pages.is_empty(), "Expected at least 1 page");
        assert!(result.word_count > 100, "Expected >100 words");

        // Verificar precisión 1:1 de hit-test y cursor en párrafo multilínea (cero desplazamiento de 5-6 letras)
        let mut sess = session::EditorSession::default();
        let snap0 = sess.open_docx(&bytes).expect("open_docx");
        let multi_reg = snap0.layout.pages[0]
            .regions
            .iter()
            .find(|r| r.lines.len() >= 2 && r.text.contains("sales strategy"))
            .expect("Expected multi-line paragraph with placed lines")
            .clone();
        let line2 = &multi_reg.lines[1];
        let target_span = line2
            .spans
            .iter()
            .find(|s| s.text.contains("sales") || s.text.contains("strategy") || s.text.len() >= 4)
            .expect("Expected span on line 2");
        let click_x = target_span.x + 1.0;
        let click_y = line2.y + line2.height * 0.5;
        let snap1 = sess.click(0, click_x, click_y, false).expect("click line 2");
        assert!(
            (snap1.caret.x - target_span.x).abs() < 6.0,
            "Caret X ({}) must align with clicked span X ({})",
            snap1.caret.x,
            target_span.x
        );
        assert!(
            (snap1.caret.y - line2.y).abs() < 2.0,
            "Caret Y ({}) must match line 2 Y ({})",
            snap1.caret.y,
            line2.y
        );
        let snap2 = sess
            .apply_edit(session::EditOp::InsertText {
                text: "@@".to_string(),
            })
            .expect("insert @@");
        let edited_reg = snap2.layout.pages[0]
            .regions
            .iter()
            .find(|r| r.text.contains("@@"))
            .expect("Expected @@ in edited paragraph");
        assert!(
            edited_reg.text.contains(&format!("@@{}", target_span.text))
                || edited_reg.text.contains(&format!("{}@@", &target_span.text[..1])),
            "Expected @@ right at clicked word {:?}, got {:?}",
            target_span.text,
            edited_reg.text
        );
    }

    #[test]
    fn test_layout_ficha_producto_tables() {
        let sample_path = r"C:\Users\ctofa\.gemini\antigravity\brain\4213acdd-e23d-4210-84d5-85985729e919\.user_uploaded\media_1797305613350_521f8edb.docx";
        let Ok(bytes) = std::fs::read(sample_path) else {
            return;
        };
        let result = parse_and_layout_docx(&bytes).expect("parse_and_layout_docx failed");
        println!(
            "=== FICHA PRODUCTO ===\nPages: {}, Words: {}, Paper: {}",
            result.pages.len(),
            result.word_count,
            result.paper_size
        );
        for page in &result.pages {
            println!(
                "Page {} ({:.1}x{:.1}px) margins=(T:{:.1}, R:{:.1}, B:{:.1}, L:{:.1}) content_right={:.1}",
                page.page_index + 1,
                page.width,
                page.height,
                page.margin_top,
                page.margin_right,
                page.margin_bottom,
                page.margin_left,
                page.width - page.margin_right
            );
            let mut dashed_lines = 0usize;
            let mut solid_lines = 0usize;
            let mut max_rect_right = 0.0f32;
            for it in &page.content {
                match it {
                    DisplayItem::Rect { x, y, w, h, .. } => {
                        if x + w > max_rect_right {
                            max_rect_right = x + w;
                        }
                        if page.page_index == 0 {
                            println!("   rect @ ({:.1}, {:.1}) {:.1}x{:.1} -> right={:.1}", x, y, w, h, x + w);
                        }
                    }
                    DisplayItem::Line { dash, .. } => {
                        if dash.is_some() {
                            dashed_lines += 1;
                        } else {
                            solid_lines += 1;
                        }
                    }
                    _ => {}
                }
            }
            println!(
                "   max_rect_right={:.1}, solid_lines={}, dashed_lines={}, regions={}",
                max_rect_right,
                solid_lines,
                dashed_lines,
                page.regions.len()
            );
        }
        assert!(!result.pages.is_empty());
        let p1 = &result.pages[0];
        let expected_right = p1.width - p1.margin_right;
        let has_full_width_banner = p1.content.iter().any(|it| {
            matches!(it, DisplayItem::Rect { x, w, .. } if (x + w - expected_right).abs() < 4.0)
        });
        assert!(has_full_width_banner, "Expected table/banner to reach right margin symmetrically");

        // Probar sesión interactiva: hacer clic en "Descripción corta..." y escribir sin romper estilos
        let mut sess = session::EditorSession::default();
        let snap0 = sess.open_docx(&bytes).expect("open_docx");
        let desc_reg = snap0.layout.pages[0]
            .regions
            .iter()
            .find(|r| r.text.contains("Descripción corta"))
            .expect("Expected separate EditableRegion for Descripción corta")
            .clone();
        let snap1 = sess
            .click(0, desc_reg.x + desc_reg.pad_left + 10.0, desc_reg.y + 4.0, false)
            .expect("click");
        assert!(snap1.caret.formatting.in_table, "Expected in_table=true");
        assert!(
            snap1.caret.height < 20.0,
            "Expected normal caret height for 10pt text, got {}",
            snap1.caret.height
        );
        let snap2 = sess
            .apply_edit(session::EditOp::InsertText {
                text: "XYZ".to_string(),
            })
            .expect("insertText");
        let title_after = snap2.layout.pages[0]
            .regions
            .iter()
            .find(|r| r.text.contains("Nombre del producto"))
            .expect("Title paragraph must remain intact");
        let desc_after = snap2.layout.pages[0]
            .regions
            .iter()
            .find(|r| r.text.contains("XYZ"))
            .expect("Edited description paragraph must contain XYZ");
        assert!(
            desc_after.size < title_after.size,
            "Description font size ({}) must remain smaller than title ({})",
            desc_after.size,
            title_after.size
        );
    }
}

