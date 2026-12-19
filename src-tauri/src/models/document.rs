use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct FileResult {
    #[serde(rename = "filePath")]
    pub file_path: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
    pub content: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SaveResult {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DocumentStats {
    #[serde(rename = "wordCount")]
    pub word_count: usize,
    #[serde(rename = "charCount")]
    pub char_count: usize,
    #[serde(rename = "charCountNoSpaces")]
    pub char_count_no_spaces: usize,
    #[serde(rename = "paragraphCount")]
    pub paragraph_count: usize,
    #[serde(rename = "lineCount")]
    pub line_count: usize,
    #[serde(rename = "readingMinutes")]
    pub reading_minutes: usize,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SpellcheckWordInput {
    pub word: String,
    #[serde(rename = "startIndex")]
    pub start_index: usize,
    #[serde(rename = "endIndex")]
    pub end_index: usize,
    #[serde(rename = "tableId")]
    pub table_id: Option<String>,
    #[serde(rename = "tableIndex")]
    pub table_index: Option<usize>,
    #[serde(rename = "trIndex")]
    pub tr_index: Option<usize>,
    #[serde(rename = "tdIndex")]
    pub td_index: Option<usize>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SpellcheckIssueResult {
    pub id: String,
    pub word: String,
    pub suggestion: String,
    pub reason: String,
    #[serde(rename = "startIndex")]
    pub start_index: usize,
    #[serde(rename = "endIndex")]
    pub end_index: usize,
    #[serde(rename = "tableId")]
    pub table_id: Option<String>,
    #[serde(rename = "tableIndex")]
    pub table_index: Option<usize>,
    #[serde(rename = "trIndex")]
    pub tr_index: Option<usize>,
    #[serde(rename = "tdIndex")]
    pub td_index: Option<usize>,
}
