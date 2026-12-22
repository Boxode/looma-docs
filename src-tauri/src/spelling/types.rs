use serde::{Deserialize, Serialize};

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
