//! Motor de sugerencias ortográficas (español + inglés), independiente del diccionario concreto.
//! Es el equivalente en Rust de `src/modules/spelling/services/suggestionEngine.ts` (mismo algoritmo):
//! candidatos propios (confusiones fonéticas, tildes, transposiciones, letras de más/menos, teclas vecinas),
//! validados contra el diccionario y ordenados por un coste de edición ponderado.

use std::collections::{HashMap, HashSet};

const LETTERS: &str = "abcdefghijklmnopqrstuvwxyzñáéíóúü";

const PHONETIC: &[(&str, &str)] = &[
    ("s", "z"), ("z", "s"), ("s", "c"), ("c", "s"), ("z", "c"), ("c", "z"),
    ("b", "v"), ("v", "b"), ("ll", "y"), ("y", "ll"), ("g", "j"), ("j", "g"),
    ("", "h"), ("h", ""), ("x", "s"), ("s", "x"), ("k", "c"), ("c", "k"),
    ("qu", "k"), ("k", "qu"), ("qu", "c"), ("c", "qu"), ("nb", "mb"), ("np", "mp"),
    ("mb", "nb"), ("mp", "np"), ("n", "ñ"), ("ñ", "n"), ("ñ", "ni"), ("i", "y"),
    ("y", "i"), ("cc", "c"), ("c", "cc"), ("rr", "r"), ("r", "rr"), ("ss", "s"),
    ("s", "ss"), ("ct", "cc"), ("cs", "x"), ("gu", "g"), ("g", "gu"), ("gü", "gu"),
    ("gu", "gü"), ("w", "u"), ("u", "w"), ("ph", "f"), ("f", "ph"), ("sc", "s"), ("s", "sc"),
];

const SPLIT_PREPOSITIONS: &[&str] = &["a", "en", "de", "con", "por", "sin", "que", "sobre", "entre", "hasta"];
const PLURAL_PREV: &[&str] = &[
    "los", "las", "unos", "unas", "mis", "tus", "sus", "estos", "estas", "esos", "esas", "nuestros",
    "nuestras", "muchos", "muchas", "varios", "varias", "the", "these", "those",
];
const SINGULAR_MASC_PREV: &[&str] = &["el", "un", "este", "ese", "aquel", "mi", "tu", "su", "nuestro"];
const SINGULAR_FEM_PREV: &[&str] = &["la", "una", "esta", "esa", "aquella", "nuestra"];

fn strip_accent(c: char) -> char {
    match c {
        'á' => 'a',
        'é' => 'e',
        'í' => 'i',
        'ó' => 'o',
        'ú' | 'ü' => 'u',
        other => other,
    }
}

pub fn strip_accents(s: &str) -> String {
    s.chars().map(strip_accent).collect()
}

fn accents_of(base: char) -> &'static [char] {
    match base {
        'a' => &['á'],
        'e' => &['é'],
        'i' => &['í'],
        'o' => &['ó'],
        'u' => &['ú', 'ü'],
        _ => &[],
    }
}

fn is_vowel(c: char) -> bool {
    matches!(c, 'a' | 'e' | 'i' | 'o' | 'u')
}

/// Clave fonética del español (seseo, h muda, b/v, ll/y…): palabras que suenan igual comparten clave.
pub fn phonetic_key(word: &str) -> String {
    let chars: Vec<char> = strip_accents(&word.to_lowercase()).chars().collect();
    let mut out: Vec<char> = Vec::with_capacity(chars.len() + 2);
    let ei = |c: Option<&char>| matches!(c, Some('e') | Some('i'));
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        let next = chars.get(i + 1);
        match c {
            'q' if next == Some(&'u') && ei(chars.get(i + 2)) => {
                out.push('k');
                i += 2;
                continue;
            }
            'g' if next == Some(&'u') && ei(chars.get(i + 2)) => {
                out.push('g');
                i += 2;
                continue;
            }
            'c' => out.push(if ei(next) { 's' } else { 'k' }),
            'z' => out.push('s'),
            'q' => out.push('k'),
            'g' => out.push(if ei(next) { 'j' } else { 'g' }),
            'x' => {
                out.push('k');
                out.push('s');
            }
            'h' => {}
            'v' => out.push('b'),
            'w' => out.push('u'),
            'l' if next == Some(&'l') => {
                out.push('y');
                i += 2;
                continue;
            }
            'ñ' => {
                out.push('n');
                out.push('y');
            }
            'm' if matches!(next, Some('b') | Some('p')) => out.push('n'),
            other => out.push(other),
        }
        i += 1;
    }
    let n = out.len();
    if n >= 2 && out[n - 1] == 'i' && is_vowel(out[n - 2]) {
        out[n - 1] = 'y';
    }
    let mut collapsed: Vec<char> = Vec::with_capacity(out.len());
    for c in out {
        if collapsed.last() != Some(&c) {
            collapsed.push(c);
        }
    }
    collapsed.into_iter().collect()
}

fn keyboard_neighbors(c: char) -> &'static str {
    match c {
        'q' => "wasd", 'w' => "qeasd", 'e' => "wrsdf", 'r' => "etdfg", 't' => "ryfgh",
        'y' => "tughj", 'u' => "yihjk", 'i' => "uojkl", 'o' => "ipkl", 'p' => "ol",
        'a' => "qwsz", 's' => "awedxz", 'd' => "serfcx", 'f' => "drtgvc", 'g' => "ftyhbv",
        'h' => "gyujnb", 'j' => "huikmn", 'k' => "jiolm", 'l' => "kop", 'z' => "asx",
        'x' => "zsdc", 'c' => "xdfv", 'v' => "cfgb", 'b' => "vghn", 'n' => "bhjm",
        'm' => "njk", 'ñ' => "nlp",
        _ => "",
    }
}

fn sub_cost(p: char, q: char) -> f32 {
    if p == q {
        return 0.0;
    }
    let (pa, qa) = (strip_accent(p), strip_accent(q));
    if pa == qa {
        return 0.25;
    }
    let (kp, kq) = (phonetic_key(&pa.to_string()), phonetic_key(&qa.to_string()));
    if !kp.is_empty() && kp == kq {
        return 0.45;
    }
    if keyboard_neighbors(pa).contains(qa) {
        return 0.8;
    }
    1.0
}

fn ins_cost(c: char) -> f32 {
    if c == 'h' {
        0.45
    } else {
        1.0
    }
}

/// Distancia Damerau–Levenshtein ponderada (letras que suenan igual y tildes cuestan poco).
pub fn weighted_distance(a: &str, b: &str) -> f32 {
    let x: Vec<char> = a.to_lowercase().chars().collect();
    let y: Vec<char> = b.to_lowercase().chars().collect();
    let (n, m) = (x.len(), y.len());
    let mut d = vec![vec![0f32; m + 1]; n + 1];
    for i in 1..=n {
        d[i][0] = d[i - 1][0] + ins_cost(x[i - 1]);
    }
    for j in 1..=m {
        d[0][j] = d[0][j - 1] + ins_cost(y[j - 1]);
    }
    for i in 1..=n {
        for j in 1..=m {
            let del_c = if i > 1 && x[i - 1] == x[i - 2] { 0.6 } else { ins_cost(x[i - 1]) };
            let ins_c = if j > 1 && y[j - 1] == y[j - 2] { 0.6 } else { ins_cost(y[j - 1]) };
            let mut best = (d[i - 1][j] + del_c)
                .min(d[i][j - 1] + ins_c)
                .min(d[i - 1][j - 1] + sub_cost(x[i - 1], y[j - 1]));
            if i > 1 && j > 1 && x[i - 1] == y[j - 2] && x[i - 2] == y[j - 1] {
                best = best.min(d[i - 2][j - 2] + 0.8);
            }
            d[i][j] = best;
        }
    }
    d[n][m]
}

fn accent_variants(word: &str) -> Vec<String> {
    let chars: Vec<char> = word.chars().collect();
    let mut out = Vec::new();
    for (i, &c) in chars.iter().enumerate() {
        let base = strip_accent(c);
        let mut options: Vec<char> = vec![base];
        options.extend_from_slice(accents_of(base));
        for o in options {
            if o != c {
                let mut v = chars.clone();
                v[i] = o;
                out.push(v.into_iter().collect());
            }
        }
    }
    out
}

fn phonetic_variants(word: &str) -> Vec<String> {
    let chars: Vec<char> = word.chars().collect();
    let mut out = Vec::new();
    for (from, to) in PHONETIC {
        if from.is_empty() {
            for i in 0..=chars.len() {
                let mut s: String = chars[..i].iter().collect();
                s.push_str(to);
                s.extend(chars[i..].iter());
                out.push(s);
            }
            continue;
        }
        let f: Vec<char> = from.chars().collect();
        if f.len() > chars.len() {
            continue;
        }
        for i in 0..=(chars.len() - f.len()) {
            if chars[i..i + f.len()] == f[..] {
                let mut s: String = chars[..i].iter().collect();
                s.push_str(to);
                s.extend(chars[i + f.len()..].iter());
                out.push(s);
            }
        }
    }
    out
}

fn family_permutations(word: &str) -> Vec<String> {
    let mut results: HashSet<String> = HashSet::new();
    results.insert(word.to_string());
    for fam in ["scz", "bv", "gj"] {
        let fam: Vec<char> = fam.chars().collect();
        let mut next: HashSet<String> = HashSet::new();
        for w in &results {
            let wc: Vec<char> = w.chars().collect();
            let positions: Vec<usize> = wc.iter().enumerate().filter(|(_, c)| fam.contains(c)).map(|(i, _)| i).collect();
            if positions.is_empty() || positions.len() > 4 {
                next.insert(w.clone());
                continue;
            }
            let total = fam.len().pow(positions.len() as u32);
            for k in 0..total {
                let mut chars = wc.clone();
                let mut n = k;
                for &pos in &positions {
                    chars[pos] = fam[n % fam.len()];
                    n /= fam.len();
                }
                next.insert(chars.into_iter().collect());
            }
        }
        results = next;
        if results.len() > 400 {
            break;
        }
    }
    results.remove(word);
    results.into_iter().collect()
}

fn deletes_and_transposes(word: &str) -> Vec<String> {
    let chars: Vec<char> = word.chars().collect();
    let mut out = Vec::new();
    for i in 0..chars.len() {
        let mut v = chars.clone();
        v.remove(i);
        out.push(v.into_iter().collect());
    }
    for i in 0..chars.len().saturating_sub(1) {
        let mut v = chars.clone();
        v.swap(i, i + 1);
        out.push(v.into_iter().collect());
    }
    out
}

fn inserts_and_replaces(word: &str) -> Vec<String> {
    let chars: Vec<char> = word.chars().collect();
    let mut out = Vec::new();
    for i in 0..=chars.len() {
        for c in LETTERS.chars() {
            let mut v = chars.clone();
            v.insert(i, c);
            out.push(v.into_iter().collect());
            if i < chars.len() {
                let mut r = chars.clone();
                r[i] = c;
                out.push(r.into_iter().collect());
            }
        }
    }
    out
}

fn context_adjustment(prev: Option<&str>, cand: &str) -> f32 {
    let Some(p) = prev else { return 0.0 };
    let p = p.to_lowercase();
    let c = cand.to_lowercase();
    if PLURAL_PREV.contains(&p.as_str()) {
        return if c.ends_with('s') { -0.12 } else { 0.12 };
    }
    if SINGULAR_MASC_PREV.contains(&p.as_str()) {
        return if c.ends_with('s') {
            0.12
        } else if c.ends_with('o') || c.ends_with("or") {
            -0.08
        } else {
            0.0
        };
    }
    if SINGULAR_FEM_PREV.contains(&p.as_str()) {
        return if c.ends_with('s') {
            0.12
        } else if c.ends_with('a') || c.ends_with("ión") || c.ends_with("dad") {
            -0.08
        } else {
            0.0
        };
    }
    0.0
}

/// ¿Empiezan igual (o suenan igual al inicio: b/v, s/z, c/k, h muda)? Un error en la primera letra es poco frecuente.
fn same_initial(a: &str, b: &str) -> bool {
    let first = |w: &str| -> Option<char> {
        let t = strip_accents(w);
        t.trim_start_matches('h').chars().next()
    };
    match (first(a), first(b)) {
        (Some(x), Some(y)) => x == y || phonetic_key(&x.to_string()) == phonetic_key(&y.to_string()),
        _ => true,
    }
}

fn capitalize(s: &str) -> String {
    let mut it = s.chars();
    match it.next() {
        Some(f) => f.to_uppercase().collect::<String>() + it.as_str(),
        None => String::new(),
    }
}

fn match_case(original: &str, s: &str) -> String {
    let letters: Vec<char> = original.chars().filter(|c| c.is_alphabetic()).collect();
    if letters.len() > 1 && letters.iter().all(|c| c.is_uppercase()) {
        return s.to_uppercase();
    }
    if original.chars().next().map_or(false, |c| c.is_uppercase()) {
        return capitalize(s);
    }
    s.to_string()
}

pub struct SuggestOptions<'a> {
    pub is_correct: &'a dyn Fn(&str) -> bool,
    pub is_preferred: Option<&'a dyn Fn(&str) -> bool>,
    pub library: Vec<String>,
    pub prev: Option<String>,
    pub max: usize,
}

/// Devuelve hasta `max` palabras correctas ordenadas de más a menos probable.
pub fn rank_suggestions(raw_word: &str, opts: &SuggestOptions) -> Vec<String> {
    let word = raw_word.trim();
    if word.is_empty() || word.chars().count() > 48 {
        // Palabras de cientos de letras (URL, hash…) no son errores ortográficos: generar candidatos sería carísimo.
        return vec![];
    }
    let lower = word.to_lowercase();
    let mut valid_cache: HashMap<String, bool> = HashMap::new();
    let valid = |w: &str, cache: &mut HashMap<String, bool>| -> bool {
        if w.is_empty() || w == lower {
            return false;
        }
        if let Some(v) = cache.get(w) {
            return *v;
        }
        let v = (opts.is_correct)(w) || (opts.is_correct)(&capitalize(w));
        cache.insert(w.to_string(), v);
        v
    };

    let mut lib_rank: HashMap<String, usize> = HashMap::new();
    for (i, s) in opts.library.iter().filter(|s| s.chars().all(|c| c.is_alphabetic())).enumerate() {
        lib_rank.entry(s.to_lowercase()).or_insert(i);
    }
    let key = phonetic_key(&lower);
    let lower_len = lower.chars().count() as f32;
    let mut scored: Vec<(String, f32)> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();

    // Valida y puntúa los candidatos nuevos de un lote.
    let mut eval = |batch: HashSet<String>,
                    valid: &mut dyn FnMut(&str) -> bool,
                    scored: &mut Vec<(String, f32)>| {
        for cand in batch {
            if !seen.insert(cand.clone()) || cand.chars().count() < 2 || !valid(&cand) {
                continue;
            }
            let mut cost = weighted_distance(&lower, &cand);
            let ck = phonetic_key(&cand);
            if ck == key {
                cost = cost.min(0.4 + if strip_accents(&cand) == strip_accents(&lower) { 0.0 } else { 0.1 });
            } else {
                cost = cost.min(0.45 + weighted_distance(&key, &ck) * 0.95);
            }
            if !same_initial(&lower, &cand) {
                cost += 0.35;
            }
            if let Some(pref) = opts.is_preferred {
                if !pref(&cand) && !pref(&capitalize(&cand)) {
                    cost += 0.4;
                }
            }
            if let Some(&r) = lib_rank.get(&cand) {
                cost -= 0.01 * (3usize.saturating_sub(r)) as f32 + 0.01;
            }
            cost += (cand.chars().count() as f32 - lower_len).abs() * 0.02 + context_adjustment(opts.prev.as_deref(), &cand);
            scored.push((cand, cost));
        }
    };
    let mut valid_fn = |w: &str| valid(w, &mut valid_cache);

    // Etapa 1 (rápida): ediciones baratas, una letra de más/menos y familias fonéticas con tilde.
    let mut stage: HashSet<String> = HashSet::new();
    stage.extend(phonetic_variants(&lower));
    stage.extend(accent_variants(&lower));
    stage.extend(deletes_and_transposes(&lower));
    stage.extend(inserts_and_replaces(&lower));
    let mut bases = vec![lower.clone()];
    bases.extend(family_permutations(&lower));
    for c in &bases {
        if *c != lower {
            stage.insert(c.clone());
        }
        stage.extend(accent_variants(c));
        let no_h = c.replace('h', "");
        stage.extend(accent_variants(&no_h));
        stage.insert(no_h);
    }
    for s in opts.library.iter().filter(|s| s.chars().all(|c| c.is_alphabetic())) {
        stage.insert(s.to_lowercase());
    }
    eval(stage, &mut valid_fn, &mut scored);

    // Etapa 2 (solo si hay pocas opciones buenas): fonética y tildes combinadas con otra edición.
    if !scored.iter().any(|(_, c)| *c <= 0.5) {
        let phon1: Vec<String> = phonetic_variants(&lower).into_iter().chain(accent_variants(&lower)).collect();
        let mut stage2: HashSet<String> = HashSet::new();
        for c in &phon1 {
            stage2.extend(phonetic_variants(c));
            stage2.extend(accent_variants(c));
            stage2.extend(deletes_and_transposes(c));
        }
        for c in phon1.iter().take(16) {
            stage2.extend(inserts_and_replaces(c));
        }
        eval(stage2, &mut valid_fn, &mut scored);
    }

    // Palabras pegadas que deberían ir separadas: «aveces» → «a veces», «enserio» → «en serio».
    let best_single = scored.iter().fold(f32::INFINITY, |m, (_, c)| m.min(*c));
    let lchars: Vec<char> = lower.chars().collect();
    if lchars.len() >= 4 {
        for i in 1..lchars.len() {
            let left: String = lchars[..i].iter().collect();
            let right: String = lchars[i..].iter().collect();
            let fn_left = SPLIT_PREPOSITIONS.contains(&left.as_str());
            let (ll, rl) = (left.chars().count(), right.chars().count());
            if if fn_left { rl < 4 } else { ll < 4 || rl < 4 } {
                continue;
            }
            if !(opts.is_correct)(&left) {
                continue;
            }
            let mut best_right: Option<(String, f32)> = if valid(&right, &mut valid_cache) { Some((right.clone(), 0.0)) } else { None };
            if best_right.is_none() && fn_left {
                let mut variants: HashSet<String> = HashSet::new();
                variants.extend(phonetic_variants(&right));
                variants.extend(accent_variants(&right));
                for f in family_permutations(&right) {
                    variants.extend(accent_variants(&f));
                    variants.insert(f);
                }
                for v in variants {
                    if !valid(&v, &mut valid_cache) {
                        continue;
                    }
                    let c = weighted_distance(&right, &v);
                    if c <= 1.0 && best_right.as_ref().map_or(true, |(_, bc)| c < *bc) {
                        best_right = Some((v, c));
                    }
                }
            }
            if let Some((r, c)) = best_right {
                let mut cost = if fn_left { 0.3 } else { 0.9 } + c * 0.6;
                if !fn_left && best_single <= 0.5 {
                    cost = cost.max(best_single + 0.6);
                }
                scored.push((format!("{left} {r}"), cost));
            }
        }
    }

    if scored.is_empty() {
        return vec![];
    }
    scored.sort_by(|a, b| {
        a.1.partial_cmp(&b.1)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then(a.0.chars().count().cmp(&b.0.chars().count()))
            .then(a.0.cmp(&b.0))
    });
    let limit = scored[0].1 + 1.4;
    let mut out: Vec<String> = Vec::new();
    for (w, c) in scored {
        if c > limit || out.len() >= opts.max {
            break;
        }
        let shown = match_case(word, &w);
        if shown != word && !out.contains(&shown) {
            out.push(shown);
        }
    }
    out
}
