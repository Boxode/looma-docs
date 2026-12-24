//! Sinónimos de internet (datos de Wiktionary, CC BY-SA 4.0), igual que en Looma Sheets:
//! Wikcionario para español y FreeDictionaryAPI.com para inglés. Solo se envía la palabra buscada.

use std::io::Read;
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;

const MAX_RESPONSE: u64 = 1024 * 1024;
const MAX_WORDS: usize = 20;
const MAX_GROUPS: usize = 12;

#[derive(Debug, Serialize)]
pub struct Meaning {
    pub kind: String,
    pub words: Vec<String>,
}

#[derive(Debug, Serialize)]
pub struct Synonyms {
    pub meanings: Vec<Meaning>,
    /// Página de Wiktionary de donde salen, para dar el crédito.
    pub source: String,
}

/// Grupos de sinónimos de la sección en español de una página del Wikcionario.
fn from_wikitext(page: &str) -> Vec<Meaning> {
    let Some(start) = page.find("{{lengua|es}}") else {
        return Vec::new();
    };
    let section = &page[start + "{{lengua|es}}".len()..];
    let section = &section[..section.find("{{lengua|").unwrap_or(section.len())];
    section
        .split("{{sinónimo|")
        .skip(1)
        .filter_map(|rest| {
            let body = &rest[..rest.find("}}")?];
            let words: Vec<String> = body
                .split('|')
                .filter(|w| !w.contains('=') && !w.contains(['{', '[', '<']) && !w.trim().is_empty())
                .map(|w| w.trim().to_string())
                .take(MAX_WORDS)
                .collect();
            (!body.contains("leng=") && !words.is_empty()).then(|| Meaning { kind: String::new(), words })
        })
        .take(MAX_GROUPS)
        .collect()
}

/// Sinónimos de la respuesta de FreeDictionaryAPI (datos de Wiktionary en inglés).
fn from_entries(reply: &Value) -> Vec<Meaning> {
    let list = |v: &Value| v.as_array().into_iter().flatten().filter_map(|w| w.as_str().map(str::to_string)).collect::<Vec<_>>();
    reply["entries"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|e| {
            let mut words = list(&e["synonyms"]);
            for sense in e["senses"].as_array().into_iter().flatten() {
                words.extend(list(&sense["synonyms"]));
            }
            let mut seen = std::collections::HashSet::new();
            words.retain(|w| seen.insert(w.clone()));
            words.truncate(MAX_WORDS);
            let kind = e["partOfSpeech"].as_str().unwrap_or_default().to_string();
            (!words.is_empty()).then_some(Meaning { kind, words })
        })
        .take(MAX_GROUPS)
        .collect()
}

/// La palabra y sus posibles singulares; vacío si no es algo que se pueda buscar.
fn forms(word: &str) -> Vec<String> {
    let word = word.trim().to_lowercase();
    if word.is_empty() || word.chars().count() > 60 || !word.chars().all(|c| c.is_alphabetic() || c == '-' || c == ' ') {
        return Vec::new();
    }
    let singular = [word.strip_suffix('s'), word.strip_suffix("es")].into_iter().flatten().filter(|w| !w.is_empty()).map(str::to_string);
    std::iter::once(word.clone()).chain(singular).collect()
}

fn fetch(request: ureq::Request) -> Result<Option<Value>, String> {
    let failed = || "No se pudo consultar Wiktionary. Revisa tu conexión.".to_string();
    let response = match request.call() {
        Ok(r) => r,
        Err(ureq::Error::Status(404, _)) => return Ok(None),
        Err(_) => return Err(failed()),
    };
    let mut raw = String::new();
    response.into_reader().take(MAX_RESPONSE).read_to_string(&mut raw).map_err(|_| failed())?;
    serde_json::from_str(&raw).map(Some).map_err(|_| failed())
}

fn lookup(word: &str, english: bool) -> Result<Synonyms, String> {
    // Wikimedia exige un User-Agent que identifique a la aplicación.
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(3))
        .timeout(Duration::from_secs(8))
        .redirects(0)
        .user_agent(concat!("LoomaDocs/", env!("CARGO_PKG_VERSION"), " (https://getlooma.one)"))
        .build();
    // Una petición detrás de otra, como pide la norma de Wikimedia.
    for form in forms(word) {
        let path = form.replace(' ', "%20");
        let request = if english {
            agent.get(&format!("https://freedictionaryapi.com/api/v1/entries/en/{path}"))
        } else {
            agent
                .get("https://es.wiktionary.org/w/api.php")
                .query("action", "parse")
                .query("page", &form)
                .query("prop", "wikitext")
                .query("format", "json")
                .query("formatversion", "2")
        };
        let Some(reply) = fetch(request)? else { continue };
        let meanings = if english {
            from_entries(&reply)
        } else {
            from_wikitext(reply["parse"]["wikitext"].as_str().unwrap_or_default())
        };
        if !meanings.is_empty() {
            let host = if english { "en" } else { "es" };
            return Ok(Synonyms { meanings, source: format!("https://{host}.wiktionary.org/wiki/{}", form.replace(' ', "_")) });
        }
    }
    Ok(Synonyms { meanings: Vec::new(), source: String::new() })
}

#[tauri::command]
pub async fn spellcheck_synonyms(word: String, english: bool) -> Result<Synonyms, String> {
    tauri::async_runtime::spawn_blocking(move || lookup(&word, english))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn reads_only_spanish_synonyms() {
        let page = "== {{lengua|es}} ==\n{{sinónimo|hogar|morada}}\n{{sinónimo|leng=ca|llar}}\n== {{lengua|it}} ==\n{{sinónimo|dimora}}";
        let words: Vec<_> = from_wikitext(page).into_iter().flat_map(|m| m.words).collect();
        assert_eq!(words, ["hogar", "morada"]);
    }

    #[test]
    fn merges_english_synonyms_without_repeats() {
        let reply = json!({ "entries": [{ "partOfSpeech": "adjective", "synonyms": ["quick"], "senses": [{ "synonyms": ["quick", "rapid"] }] }] });
        let found = from_entries(&reply);
        assert_eq!((found[0].kind.as_str(), found[0].words.clone()), ("adjective", vec!["quick".to_string(), "rapid".to_string()]));
    }

    #[test]
    fn only_words_are_looked_up() {
        assert_eq!(forms(" Casas "), ["casas", "casa"]);
        for bad in ["", "a/b", "x?y=1", "123", &"a".repeat(61)] {
            assert!(forms(bad).is_empty(), "{bad}");
        }
    }
}
