//! Ortografía: corrector, diccionarios y motor de sugerencias.
#[cfg(feature = "ai")]
pub mod online;
pub mod spellcheck;
pub mod suggest;
#[cfg(feature = "ai")]
pub mod synonyms;
pub mod types;
