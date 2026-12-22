use crate::documents::types::DocumentStats;

/// Análisis de texto en una sola pasada UTF-8 fuera del hilo de UI (spawn_blocking).
#[tauri::command]
pub async fn count_words_rust(text: String) -> DocumentStats {
    tauri::async_runtime::spawn_blocking(move || {
        let mut word_count: usize = 0;
        let mut char_count: usize = 0;
        let mut char_count_no_spaces: usize = 0;
        let mut paragraph_count: usize = 0;
        let mut line_count: usize = 0;

        let mut in_word = false;
        let mut line_has_content = false;

        for ch in text.chars() {
            char_count += 1;
            if ch == '\n' {
                line_count += 1;
                if line_has_content {
                    paragraph_count += 1;
                    line_has_content = false;
                }
                in_word = false;
            } else if ch.is_whitespace() {
                in_word = false;
            } else {
                char_count_no_spaces += 1;
                line_has_content = true;
                if !in_word {
                    word_count += 1;
                    in_word = true;
                }
            }
        }

        if line_has_content {
            paragraph_count += 1;
            line_count += 1;
        } else if line_count == 0 && char_count > 0 {
            line_count = 1;
        }

        let reading_minutes = if word_count == 0 {
            0
        } else {
            ((word_count as f64) / 220.0).ceil() as usize
        };

        DocumentStats {
            word_count,
            char_count,
            char_count_no_spaces,
            paragraph_count: paragraph_count.max(if word_count > 0 { 1 } else { 0 }),
            line_count: line_count.max(if word_count > 0 { 1 } else { 0 }),
            reading_minutes,
        }
    })
    .await
    .unwrap_or(DocumentStats {
        word_count: 0,
        char_count: 0,
        char_count_no_spaces: 0,
        paragraph_count: 0,
        line_count: 0,
        reading_minutes: 0,
    })
}
