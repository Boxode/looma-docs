//! Cifrado de claves API, cabeceras y variables de entorno en `ai_config.json` (AES-256-GCM).
//! La clave maestra se guarda en el llavero del sistema: Administrador de credenciales (Windows),
//! Llavero (macOS) o Secret Service (Linux). Si no hay llavero, los valores se quedan como estaban y
//! la interfaz lo avisa (`ai_secrets_protected`).

use std::sync::OnceLock;

use base64::{engine::general_purpose::STANDARD, Engine};
use ring::aead::{Aad, LessSafeKey, Nonce, UnboundKey, AES_256_GCM, NONCE_LEN};
use ring::rand::{SecureRandom, SystemRandom};

use crate::ai::mcp::AiConfig;

const PREFIX: &str = "enc:v1:";
pub type Key = [u8; 32];

/// La clave maestra; solo se crea si el llavero confirma que todavía no hay ninguna.
pub fn master_key() -> Option<Key> {
    static KEY: OnceLock<Key> = OnceLock::new();
    if let Some(key) = KEY.get() {
        return Some(*key);
    }
    // Las pruebas no tocan el llavero real.
    if cfg!(test) {
        return None;
    }
    let entry = keyring::Entry::new("one.getlooma.docs", "config-key").ok()?;
    let key: Key = match entry.get_password() {
        Ok(saved) => STANDARD.decode(saved).ok()?.try_into().ok()?,
        Err(keyring::Error::NoEntry) => {
            let mut fresh = [0u8; 32];
            SystemRandom::new().fill(&mut fresh).ok()?;
            entry.set_password(&STANDARD.encode(fresh)).ok()?;
            fresh
        }
        Err(_) => return None,
    };
    Some(*KEY.get_or_init(|| key))
}

fn cipher(key: &Key) -> Option<LessSafeKey> {
    UnboundKey::new(&AES_256_GCM, key).ok().map(LessSafeKey::new)
}

fn encrypt(plain: &str, key: &Key) -> Option<String> {
    let mut nonce = [0u8; NONCE_LEN];
    SystemRandom::new().fill(&mut nonce).ok()?;
    let mut data = plain.as_bytes().to_vec();
    cipher(key)?.seal_in_place_append_tag(Nonce::assume_unique_for_key(nonce), Aad::empty(), &mut data).ok()?;
    let mut out = nonce.to_vec();
    out.append(&mut data);
    Some(format!("{PREFIX}{}", STANDARD.encode(out)))
}

fn decrypt(value: &str, key: &Key) -> Option<String> {
    let raw = STANDARD.decode(value.strip_prefix(PREFIX)?).ok()?;
    if raw.len() < NONCE_LEN {
        return None;
    }
    let (nonce, data) = raw.split_at(NONCE_LEN);
    let mut data = data.to_vec();
    let nonce = Nonce::try_assume_unique_for_key(nonce).ok()?;
    let plain = cipher(key)?.open_in_place(nonce, Aad::empty(), &mut data).ok()?;
    String::from_utf8(plain.to_vec()).ok()
}

/// Todos los valores secretos de la configuración, con un nombre estable para emparejarlos.
fn secrets(cfg: &mut AiConfig) -> Vec<(String, &mut String)> {
    let mut out = Vec::new();
    for p in &mut cfg.providers {
        out.push((format!("provider/{}", p.id), &mut p.api_key));
    }
    for s in &mut cfg.mcp_servers {
        out.push((format!("mcp/{}/auth", s.id), &mut s.auth_header));
        for (name, value) in &mut s.env {
            out.push((format!("mcp/{}/env/{name}", s.id), value));
        }
    }
    out
}

/// Descifra al leer. Devuelve `true` si había secretos en texto plano (de una versión anterior).
/// Lo que no se puede descifrar queda vacío: nunca se envía el texto cifrado como si fuera la clave.
pub fn open(cfg: &mut AiConfig, key: Option<&Key>) -> bool {
    let mut had_plain = false;
    for (_, value) in secrets(cfg) {
        if value.starts_with(PREFIX) {
            *value = key.and_then(|k| decrypt(value, k)).unwrap_or_default();
        } else if !value.is_empty() {
            had_plain = true;
        }
    }
    had_plain
}

/// Cifra antes de escribir. `previous` es lo que hay en disco: un secreto que ahora no se puede leer
/// (llavero bloqueado) se conserva en lugar de borrarse al guardar.
pub fn seal(cfg: &mut AiConfig, previous: Option<&AiConfig>, key: Option<&Key>) {
    let mut previous = previous.cloned();
    let old: std::collections::HashMap<String, String> =
        previous.as_mut().map(|p| secrets(p).into_iter().map(|(n, v)| (n, v.clone())).collect()).unwrap_or_default();
    for (name, value) in secrets(cfg) {
        if value.is_empty() {
            if let Some(kept) = old.get(&name).filter(|v| v.starts_with(PREFIX) && key.and_then(|k| decrypt(v, k)).is_none()) {
                value.clone_from(kept);
            }
        } else if !value.starts_with(PREFIX) {
            if let Some(sealed) = key.and_then(|k| encrypt(value, k)) {
                *value = sealed;
            }
        }
    }
}

#[tauri::command]
pub fn ai_secrets_protected() -> bool {
    master_key().is_some()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn with_key(secret: &str) -> AiConfig {
        let mut cfg = AiConfig::default();
        cfg.providers[0].api_key = secret.into();
        cfg
    }

    #[test]
    fn seals_and_opens_without_leaving_the_secret_on_disk() {
        let key = [7u8; 32];
        let mut cfg = with_key("sk-secreto");
        seal(&mut cfg, None, Some(&key));
        assert!(cfg.providers[0].api_key.starts_with(PREFIX));
        assert!(!serde_json::to_string(&cfg).unwrap().contains("sk-secreto"));
        assert!(!open(&mut cfg, Some(&key)));
        assert_eq!(cfg.providers[0].api_key, "sk-secreto");
        assert!(open(&mut cfg, Some(&key)), "plain text is reported so it gets migrated");
    }

    #[test]
    fn a_locked_keychain_neither_leaks_nor_erases() {
        let key = [7u8; 32];
        let mut disk = with_key("sk-secreto");
        seal(&mut disk, None, Some(&key));

        let mut loaded = disk.clone();
        open(&mut loaded, None);
        assert_eq!(loaded.providers[0].api_key, "");
        seal(&mut loaded, Some(&disk), None);
        assert_eq!(loaded.providers[0].api_key, disk.providers[0].api_key);

        // Con el llavero disponible, borrar la clave sí la borra.
        let mut cleared = with_key("");
        seal(&mut cleared, Some(&disk), Some(&key));
        assert_eq!(cleared.providers[0].api_key, "");
    }
}
