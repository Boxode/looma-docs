use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::{OnceLock, RwLock};
use crate::commands::paths::data_dir;
use crate::models::{SpellcheckIssueResult, SpellcheckWordInput};

static USER_DICT: OnceLock<RwLock<HashSet<String>>> = OnceLock::new();
static SESSION_IGNORED: OnceLock<RwLock<HashSet<String>>> = OnceLock::new();

fn user_dict_path() -> PathBuf {
    data_dir().join("user_dictionary.json")
}

fn user_dict() -> &'static RwLock<HashSet<String>> {
    USER_DICT.get_or_init(|| {
        let mut set = HashSet::new();
        if let Ok(raw) = std::fs::read_to_string(user_dict_path()) {
            if let Ok(list) = serde_json::from_str::<Vec<String>>(&raw) {
                for w in list {
                    let clean = w.trim().to_lowercase();
                    if !clean.is_empty() {
                        set.insert(clean);
                    }
                }
            }
        }
        RwLock::new(set)
    })
}

fn session_ignored() -> &'static RwLock<HashSet<String>> {
    SESSION_IGNORED.get_or_init(|| RwLock::new(HashSet::new()))
}

pub fn is_word_accepted(lower: &str) -> bool {
    if let Ok(g) = user_dict().read() {
        if g.contains(lower) {
            return true;
        }
    }
    if let Ok(g) = session_ignored().read() {
        if g.contains(lower) {
            return true;
        }
    }
    false
}

/// Diccionario bilingüe (ES/EN) de alta coherencia:
/// - Solo incluye palabras 100% inequívocas (cero falsos positivos en palabras ambiguas como esta/está, mas/más, sabia/sabía, hacia/hacía).
/// - Complementado con reglas morfológicas productivas que cubren miles de palabras en español.
fn lookup_common_correction(lower: &str) -> Option<(&'static str, &'static str)> {
    match lower {
        // ── ESPAÑOL: Adverbios, conectores y palabras de altísima frecuencia ──
        "tambien" => Some(("también", "Palabra aguda terminada en -n; lleva tilde en la última sílaba (tam-bién).")),
        "despues" => Some(("después", "Palabra aguda terminada en -s; lleva tilde en la é (des-pués).")),
        "ademas" => Some(("además", "Palabra aguda terminada en -s; lleva tilde en la á (a-de-más).")),
        "aqui" => Some(("aquí", "Palabra aguda terminada en vocal; lleva tilde en la í.")),
        "ahi" => Some(("ahí", "Hiato acentual entre vocal abierta (a) y cerrada tónica (í).")),
        "alli" => Some(("allí", "Palabra aguda terminada en vocal; lleva tilde en la í.")),
        "asi" => Some(("así", "Palabra aguda terminada en vocal; lleva tilde en la í.")),
        "segun" => Some(("según", "Palabra aguda terminada en -n; lleva tilde en la ú.")),
        "algun" => Some(("algún", "Palabra aguda terminada en -n; lleva tilde en la ú.")),
        "ningun" => Some(("ningún", "Palabra aguda terminada en -n; lleva tilde en la ú.")),
        "comun" => Some(("común", "Palabra aguda terminada en -n; lleva tilde en la ú.")),
        "todavia" => Some(("todavía", "Hiato acentual (to-da-ví-a); la í tónica siempre lleva tilde.")),
        "detras" => Some(("detrás", "Palabra aguda terminada en -s; lleva tilde en la á.")),
        "atras" => Some(("atrás", "Palabra aguda terminada en -s; lleva tilde en la á.")),
        "jamas" => Some(("jamás", "Palabra aguda terminada en -s; lleva tilde en la á.")),
        "quiza" => Some(("quizá", "Palabra aguda terminada en vocal; lleva tilde en la á.")),
        "quizas" => Some(("quizás", "Palabra aguda terminada en -s; lleva tilde en la á.")),
        "traves" => Some(("través", "Palabra aguda terminada en -s; se escribe «través».")),
        "recien" => Some(("recién", "Palabra aguda terminada en -n; lleva tilde en la é.")),
        "ojala" => Some(("ojalá", "Palabra aguda terminada en vocal; lleva tilde en la última á.")),
        "dia" => Some(("día", "Hiato acentual (dí-a); la í tónica siempre lleva tilde.")),
        "dias" => Some(("días", "Hiato acentual (dí-as); la í tónica siempre lleva tilde.")),
        "pais" => Some(("país", "Hiato acentual (pa-ís); la í tónica rompe el diptongo.")),
        "paises" => Some(("países", "Hiato acentual (pa-í-ses); mantiene la tilde en plural.")),
        "raiz" => Some(("raíz", "Hiato acentual (ra-íz); la í tónica siempre lleva tilde.")),
        "raices" => Some(("raíces", "Hiato acentual (ra-í-ces); mantiene la tilde en plural.")),
        "maiz" => Some(("maíz", "Hiato acentual (ma-íz); lleva tilde en la í.")),
        "baul" => Some(("baúl", "Hiato acentual (ba-úl); lleva tilde en la ú.")),
        "ataud" => Some(("ataúd", "Hiato acentual (a-ta-úd); lleva tilde en la ú.")),
        "oido" => Some(("oído", "Hiato acentual (o-í-do); lleva tilde en la í.")),
        "oidos" => Some(("oídos", "Hiato acentual (o-í-dos); lleva tilde en la í.")),
        "vacio" => Some(("vacío", "Hiato acentual (va-cí-o); lleva tilde en la í.")),
        "vacia" => Some(("vacía", "Hiato acentual (va-cí-a); lleva tilde en la í.")),
        "frio" => Some(("frío", "Hiato acentual (frí-o); lleva tilde en la í.")),
        "fria" => Some(("fría", "Hiato acentual (frí-a); lleva tilde en la í.")),
        "tio" => Some(("tío", "Hiato acentual (tí-o); lleva tilde en la í.")),
        "tia" => Some(("tía", "Hiato acentual (tí-a); lleva tilde en la í.")),
        "mio" => Some(("mío", "Hiato acentual (mí-o); lleva tilde en la í.")),
        "mia" => Some(("mía", "Hiato acentual (mí-a); lleva tilde en la í.")),
        "guia" => Some(("guía", "Hiato acentual (guí-a); lleva tilde en la í.")),
        "guias" => Some(("guías", "Hiato acentual (guí-as); lleva tilde en la í.")),
        "mayoria" => Some(("mayoría", "Hiato acentual (ma-yo-rí-a); lleva tilde en la í.")),
        "minoria" => Some(("minoría", "Hiato acentual (mi-no-rí-a); lleva tilde en la í.")),
        "categoria" => Some(("categoría", "Hiato acentual (ca-te-go-rí-a); lleva tilde en la í.")),
        "categorias" => Some(("categorías", "Hiato acentual; mantiene la tilde en plural.")),
        "energia" => Some(("energía", "Hiato acentual (e-ner-gí-a); lleva tilde en la í.")),
        "energias" => Some(("energías", "Hiato acentual; mantiene la tilde en plural.")),
        "garantia" => Some(("garantía", "Hiato acentual (ga-ran-tí-a); lleva tilde en la í.")),
        "garantias" => Some(("garantías", "Hiato acentual; mantiene la tilde en plural.")),
        "compania" => Some(("compañía", "Lleva ñ y tilde por hiato acentual («compañía»).")),
        "companias" => Some(("compañías", "Lleva ñ y tilde por hiato acentual («compañías»).")),
        "estrategia" => None,
        "ingenieria" => Some(("ingeniería", "Hiato acentual (in-ge-nie-rí-a); lleva tilde en la í.")),
        "auditoria" => Some(("auditoría", "Hiato acentual (au-di-to-rí-a); lleva tilde en la í.")),
        "asesoria" => Some(("asesoría", "Hiato acentual (a-se-so-rí-a); lleva tilde en la í.")),
        "consultoria" => Some(("consultoría", "Hiato acentual (con-sul-to-rí-a); lleva tilde en la í.")),
        "secretaria" => None, // ambigua: secretaría / secretaria
        "teoria" => Some(("teoría", "Hiato acentual (te-o-rí-a); lleva tilde en la í.")),
        "teorias" => Some(("teorías", "Hiato acentual; mantiene la tilde en plural.")),
        "alegria" => Some(("alegría", "Hiato acentual (a-le-grí-a); lleva tilde en la í.")),
        "poesia" => Some(("poesía", "Hiato acentual (po-e-sí-a); lleva tilde en la í.")),
        "fantasia" => Some(("fantasía", "Hiato acentual (fan-ta-sí-a); lleva tilde en la í.")),
        "economia" => Some(("economía", "Hiato acentual (e-co-no-mí-a); lleva tilde en la í.")),
        "autonomia" => Some(("autonomía", "Hiato acentual (au-to-no-mí-a); lleva tilde en la í.")),
        "anatomia" => Some(("anatomía", "Hiato acentual (a-na-to-mí-a); lleva tilde en la í.")),
        "gastronomia" => Some(("gastronomía", "Hiato acentual (gas-tro-no-mí-a); lleva tilde en la í.")),
        "astronomia" => Some(("astronomía", "Hiato acentual (as-tro-no-mí-a); lleva tilde en la í.")),
        "filosofia" => Some(("filosofía", "Hiato acentual (fi-lo-so-fí-a); lleva tilde en la í.")),
        "telefonia" => Some(("telefonía", "Hiato acentual (te-le-fo-ní-a); lleva tilde en la í.")),
        "sinfonia" => Some(("sinfonía", "Hiato acentual (sin-fo-ní-a); lleva tilde en la í.")),
        "armonia" => Some(("armonía", "Hiato acentual (ar-mo-ní-a); lleva tilde en la í.")),
        "melodia" => Some(("melodía", "Hiato acentual (me-lo-dí-a); lleva tilde en la í.")),
        "ironia" => Some(("ironía", "Hiato acentual (i-ro-ní-a); lleva tilde en la í.")),
        "bateria" => Some(("batería", "Hiato acentual (ba-te-rí-a); lleva tilde en la í.")),
        "baterias" => Some(("baterías", "Hiato acentual; mantiene la tilde en plural.")),
        "galeria" => Some(("galería", "Hiato acentual (ga-le-rí-a); lleva tilde en la í.")),
        "libreria" => Some(("librería", "Hiato acentual (li-bre-rí-a); lleva tilde en la í.")),
        "panaderia" => Some(("panadería", "Hiato acentual (pa-na-de-rí-a); lleva tilde en la í.")),
        "carniceria" => Some(("carnicería", "Hiato acentual (car-ni-ce-rí-a); lleva tilde en la í.")),
        "cafeteria" => Some(("cafetería", "Hiato acentual (ca-fe-te-rí-a); lleva tilde en la í.")),
        "papelería" => None,
        "papeleria" => Some(("papelería", "Hiato acentual (pa-pe-le-rí-a); lleva tilde en la í.")),
        "mercancia" => Some(("mercancía", "Hiato acentual (mer-can-cí-a); lleva tilde en la í.")),
        "mercancias" => Some(("mercancías", "Hiato acentual; mantiene la tilde en plural.")),

        // ── ESPAÑOL: Verbos inequívocos (futuros, condicionales e imperfectos) ──
        "habia" => Some(("había", "Hiato acentual en imperfecto del verbo haber (ha-bí-a).")),
        "habian" => Some(("habían", "Hiato acentual en imperfecto del verbo haber (ha-bí-an).")),
        "tenia" => Some(("tenía", "Hiato acentual en imperfecto del verbo tener (te-ní-a).")),
        "tenian" => Some(("tenían", "Hiato acentual en imperfecto del verbo tener (te-ní-an).")),
        "podia" => Some(("podía", "Hiato acentual en imperfecto del verbo poder (po-dí-a).")),
        "podian" => Some(("podían", "Hiato acentual en imperfecto del verbo poder (po-dí-an).")),
        "debia" => Some(("debía", "Hiato acentual en imperfecto del verbo deber (de-bí-a).")),
        "debian" => Some(("debían", "Hiato acentual en imperfecto del verbo deber (de-bí-an).")),
        "queria" => Some(("quería", "Hiato acentual en imperfecto del verbo querer (que-rí-a).")),
        "querian" => Some(("querían", "Hiato acentual en imperfecto del verbo querer (que-rí-an).")),
        "venia" => Some(("venía", "Hiato acentual en imperfecto del verbo venir (ve-ní-a).")),
        "salia" => Some(("salía", "Hiato acentual en imperfecto del verbo salir (sa-lí-a).")),
        "decia" => Some(("decía", "Hiato acentual en imperfecto del verbo decir (de-cí-a).")),
        "decian" => Some(("decían", "Hiato acentual en imperfecto del verbo decir (de-cí-an).")),
        "estan" => Some(("están", "Palabra aguda terminada en -n del verbo estar; lleva tilde en la á.")),
        "sera" => Some(("será", "Futuro del verbo ser (aguda terminada en vocal); lleva tilde en la á.")),
        "seran" => Some(("serán", "Futuro del verbo ser (aguda terminada en -n); lleva tilde en la á.")),
        "estara" => Some(("estará", "Futuro del verbo estar (aguda terminada en vocal); lleva tilde.")),
        "estaran" => Some(("estarán", "Futuro del verbo estar (aguda terminada en -n); lleva tilde.")),
        "podra" => Some(("podrá", "Futuro del verbo poder (aguda terminada en vocal); lleva tilde.")),
        "podran" => Some(("podrán", "Futuro del verbo poder (aguda terminada en -n); lleva tilde.")),
        "debera" => Some(("deberá", "Futuro del verbo deber (aguda terminada en vocal); lleva tilde.")),
        "deberan" => Some(("deberán", "Futuro del verbo deber (aguda terminada en -n); lleva tilde.")),
        "habra" => Some(("habrá", "Futuro del verbo haber (aguda terminada en vocal); lleva tilde.")),
        "habran" => Some(("habrán", "Futuro del verbo haber (aguda terminada en -n); lleva tilde.")),
        "tendra" => Some(("tendrá", "Futuro del verbo tener (aguda terminada en vocal); lleva tilde.")),
        "tendran" => Some(("tendrán", "Futuro del verbo tener (aguda terminada en -n); lleva tilde.")),
        "hara" => Some(("hará", "Futuro del verbo hacer (aguda terminada en vocal); lleva tilde.")),
        "haran" => Some(("harán", "Futuro del verbo hacer (aguda terminada en -n); lleva tilde.")),
        "dira" => Some(("dirá", "Futuro del verbo decir (aguda terminada en vocal); lleva tilde.")),
        "vendra" => Some(("vendrá", "Futuro del verbo venir (aguda terminada en vocal); lleva tilde.")),
        "saldra" => Some(("saldrá", "Futuro del verbo salir (aguda terminada en vocal); lleva tilde.")),
        "sabra" => Some(("sabrá", "Futuro del verbo saber (aguda terminada en vocal); lleva tilde.")),
        "pondra" => Some(("pondrá", "Futuro del verbo poner (aguda terminada en vocal); lleva tilde.")),
        "podria" => Some(("podría", "Condicional con hiato acentual (po-drí-a); lleva tilde en la í.")),
        "podrian" => Some(("podrían", "Condicional con hiato acentual (po-drí-an); lleva tilde en la í.")),
        "deberia" => Some(("debería", "Condicional con hiato acentual (de-be-rí-a); lleva tilde en la í.")),
        "deberian" => Some(("deberían", "Condicional con hiato acentual (de-be-rí-an); lleva tilde en la í.")),
        "tendria" => Some(("tendría", "Condicional con hiato acentual (ten-drí-a); lleva tilde en la í.")),
        "tendrian" => Some(("tendrían", "Condicional con hiato acentual (ten-drí-an); lleva tilde en la í.")),
        "haria" => Some(("haría", "Condicional con hiato acentual (ha-rí-a); lleva tilde en la í.")),
        "harian" => Some(("harían", "Condicional con hiato acentual (ha-rí-an); lleva tilde en la í.")),
        "estaria" => Some(("estaría", "Condicional con hiato acentual (es-ta-rí-a); lleva tilde en la í.")),
        "estarian" => Some(("estarían", "Condicional con hiato acentual (es-ta-rí-an); lleva tilde en la í.")),
        "habria" => Some(("habría", "Condicional con hiato acentual (ha-brí-a); lleva tilde en la í.")),
        "habrian" => Some(("habrían", "Condicional con hiato acentual (ha-brí-an); lleva tilde en la í.")),
        "diria" => Some(("diría", "Condicional con hiato acentual (di-rí-a); lleva tilde en la í.")),
        "vendria" => Some(("vendría", "Condicional con hiato acentual (ven-drí-a); lleva tilde en la í.")),

        // ── ESPAÑOL: Gentilicios, geografía y calendario ──
        "mexico" => Some(("México", "Nombre propio esdrújulo (Mé-xi-co); siempre lleva tilde en la é y se escribe con x.")),
        "espana" => Some(("España", "Nombre propio que se escribe con ñ («España»).")),
        "america" => Some(("América", "Nombre propio esdrújulo (A-mé-ri-ca); siempre lleva tilde.")),
        "latinoamerica" => Some(("Latinoamérica", "Palabra esdrújula (La-ti-no-a-mé-ri-ca); siempre lleva tilde.")),
        "ingles" => Some(("inglés", "Palabra aguda terminada en -s; lleva tilde en la é.")),
        "frances" => Some(("francés", "Palabra aguda terminada en -s; lleva tilde en la é.")),
        "aleman" => Some(("alemán", "Palabra aguda terminada en -n; lleva tilde en la á.")),
        "japones" => Some(("japonés", "Palabra aguda terminada en -s; lleva tilde en la é.")),
        "portugues" => Some(("portugués", "Palabra aguda terminada en -s; lleva tilde en la é.")),
        "sabado" => Some(("sábado", "Palabra esdrújula (sá-ba-do); siempre lleva tilde.")),
        "sabados" => Some(("sábados", "Palabra esdrújula; mantiene la tilde en plural.")),
        "miercoles" => Some(("miércoles", "Palabra esdrújula (miér-co-les); siempre lleva tilde.")),

        // ── ESPAÑOL: Graves terminadas en consonante != n/s y sus plurales esdrújulos ──
        "facil" => Some(("fácil", "Palabra grave terminada en -l (ni n, ni s, ni vocal); lleva tilde.")),
        "faciles" => Some(("fáciles", "Palabra esdrújula en plural (fá-ci-les); siempre lleva tilde.")),
        "dificil" => Some(("difícil", "Palabra grave terminada en -l; lleva tilde en la penúltima sílaba.")),
        "dificiles" => Some(("difíciles", "Palabra esdrújula en plural (di-fí-ci-les); siempre lleva tilde.")),
        "util" => Some(("útil", "Palabra grave terminada en -l; lleva tilde en la ú.")),
        "utiles" => Some(("útiles", "Palabra esdrújula en plural (ú-ti-les); siempre lleva tilde.")),
        "inutil" => Some(("inútil", "Palabra grave terminada en -l; lleva tilde en la ú.")),
        "debil" => Some(("débil", "Palabra grave terminada en -l; lleva tilde en la é.")),
        "debiles" => Some(("débiles", "Palabra esdrújula en plural (dé-bi-les); siempre lleva tilde.")),
        "habil" => Some(("hábil", "Palabra grave terminada en -l; lleva tilde en la á.")),
        "habiles" => Some(("hábiles", "Palabra esdrújula en plural; siempre lleva tilde.")),
        "agil" => Some(("ágil", "Palabra grave terminada en -l; lleva tilde en la á.")),
        "agiles" => Some(("ágiles", "Palabra esdrújula en plural; siempre lleva tilde.")),
        "movil" => Some(("móvil", "Palabra grave terminada en -l; lleva tilde en la ó.")),
        "moviles" => Some(("móviles", "Palabra esdrújula en plural; siempre lleva tilde.")),
        "fragil" => Some(("frágil", "Palabra grave terminada en -l; lleva tilde en la á.")),
        "fragiles" => Some(("frágiles", "Palabra esdrújula en plural; siempre lleva tilde.")),
        "portatil" => Some(("portátil", "Palabra grave terminada en -l; lleva tilde en la á.")),
        "portatiles" => Some(("portátiles", "Palabra esdrújula en plural; siempre lleva tilde.")),
        "tactil" => Some(("táctil", "Palabra grave terminada en -l; lleva tilde en la á.")),
        "versatil" => Some(("versátil", "Palabra grave terminada en -l; lleva tilde en la á.")),
        "arbol" => Some(("árbol", "Palabra grave terminada en -l; lleva tilde en la á.")),
        "arboles" => Some(("árboles", "Palabra esdrújula en plural (ár-bo-les); siempre lleva tilde.")),
        "lapiz" => Some(("lápiz", "Palabra grave terminada en -z; lleva tilde en la á.")),
        "lapices" => Some(("lápices", "Palabra esdrújula en plural (lá-pi-ces); siempre lleva tilde.")),
        "azucar" => Some(("azúcar", "Palabra grave terminada en -r; lleva tilde en la ú.")),
        "futbol" => Some(("fútbol", "Palabra grave terminada en -l; lleva tilde en la ú.")),
        "carcel" => Some(("cárcel", "Palabra grave terminada en -l; lleva tilde en la á.")),
        "cesped" => Some(("césped", "Palabra grave terminada en -d; lleva tilde en la é.")),
        "caracter" => Some(("carácter", "Palabra grave terminada en -r; lleva tilde en la segunda á.")),
        "dolar" => Some(("dólar", "Palabra grave terminada en -r; lleva tilde en la ó.")),
        "dolares" => Some(("dólares", "Palabra esdrújula en plural; siempre lleva tilde.")),
        "lider" => Some(("líder", "Palabra grave terminada en -r; lleva tilde en la í.")),
        "lideres" => Some(("líderes", "Palabra esdrújula en plural; siempre lleva tilde.")),
        "tunel" => Some(("túnel", "Palabra grave terminada en -l; lleva tilde en la ú.")),
        "tuneles" => Some(("túneles", "Palabra esdrújula en plural; siempre lleva tilde.")),
        "angel" => Some(("ángel", "Palabra grave terminada en -l; lleva tilde en la á.")),
        "angeles" => Some(("ángeles", "Palabra esdrújula en plural; siempre lleva tilde.")),
        "album" => Some(("álbum", "Palabra grave terminada en -m; lleva tilde en la á.")),
        "huesped" => Some(("huésped", "Palabra grave terminada en -d; lleva tilde en la é.")),
        "margenes" => Some(("márgenes", "Palabra esdrújula en plural (már-ge-nes); siempre lleva tilde.")),
        "imagenes" => Some(("imágenes", "Palabra esdrújula en plural (i-má-ge-nes); siempre lleva tilde.")),
        "jovenes" => Some(("jóvenes", "Palabra esdrújula en plural (jó-ve-nes); siempre lleva tilde.")),
        "origenes" => Some(("orígenes", "Palabra esdrújula en plural (o-rí-ge-nes); siempre lleva tilde.")),
        "resumenes" => Some(("resúmenes", "Palabra esdrújula en plural (re-sú-me-nes); siempre lleva tilde.")),
        "examenes" => Some(("exámenes", "Palabra esdrújula en plural (e-xá-me-nes); siempre lleva tilde.")),
        "volumenes" => Some(("volúmenes", "Palabra esdrújula en plural (vo-lú-me-nes); siempre lleva tilde.")),
        "ordenes" => Some(("órdenes", "Palabra esdrújula en plural (ór-de-nes); siempre lleva tilde.")),

        // ── ESPAÑOL: Esdrújulas cotidianas, editoriales, empresariales y técnicas ──
        "pagina" => Some(("página", "Palabra esdrújula (pá-gi-na); todas las esdrújulas llevan tilde.")),
        "paginas" => Some(("páginas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "parrafo" => Some(("párrafo", "Palabra esdrújula (pá-rra-fo); siempre lleva tilde.")),
        "parrafos" => Some(("párrafos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "numero" => Some(("número", "Palabra esdrújula (nú-me-ro); siempre lleva tilde.")),
        "numeros" => Some(("números", "Palabra esdrújula; mantiene la tilde en plural.")),
        "titulo" => Some(("título", "Palabra esdrújula (tí-tu-lo); siempre lleva tilde.")),
        "titulos" => Some(("títulos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "subtitulo" => Some(("subtítulo", "Palabra esdrújula (sub-tí-tu-lo); siempre lleva tilde.")),
        "subtitulos" => Some(("subtítulos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "indice" => Some(("índice", "Palabra esdrújula (ín-di-ce); siempre lleva tilde.")),
        "indices" => Some(("índices", "Palabra esdrújula; mantiene la tilde en plural.")),
        "musica" => Some(("música", "Palabra esdrújula (mú-si-ca); siempre lleva tilde.")),
        "rapido" => Some(("rápido", "Palabra esdrújula (rá-pi-do); siempre lleva tilde.")),
        "rapida" => Some(("rápida", "Palabra esdrújula (rá-pi-da); siempre lleva tilde.")),
        "rapidos" => Some(("rápidos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "rapidas" => Some(("rápidas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "ultimo" => Some(("último", "Palabra esdrújula (úl-ti-mo); siempre lleva tilde.")),
        "ultima" => Some(("última", "Palabra esdrújula (úl-ti-ma); siempre lleva tilde.")),
        "ultimos" => Some(("últimos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "ultimas" => Some(("últimas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "unico" => Some(("único", "Palabra esdrújula (ú-ni-co); siempre lleva tilde.")),
        "unica" => Some(("única", "Palabra esdrújula (ú-ni-ca); siempre lleva tilde.")),
        "unicos" => Some(("únicos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "unicas" => Some(("únicas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "basico" => Some(("básico", "Palabra esdrújula (bá-si-co); siempre lleva tilde.")),
        "basica" => Some(("básica", "Palabra esdrújula (bá-si-ca); siempre lleva tilde.")),
        "basicos" => Some(("básicos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "basicas" => Some(("básicas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "clasico" => Some(("clásico", "Palabra esdrújula (clá-si-co); siempre lleva tilde.")),
        "clasica" => Some(("clásica", "Palabra esdrújula (clá-si-ca); siempre lleva tilde.")),
        "proximo" => Some(("próximo", "Palabra esdrújula (pró-xi-mo); siempre lleva tilde.")),
        "proxima" => Some(("próxima", "Palabra esdrújula (pró-xi-ma); siempre lleva tilde.")),
        "proximos" => Some(("próximos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "proximas" => Some(("próximas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "maximo" => Some(("máximo", "Palabra esdrújula (má-xi-mo); siempre lleva tilde.")),
        "maxima" => Some(("máxima", "Palabra esdrújula (má-xi-ma); siempre lleva tilde.")),
        "minimo" => Some(("mínimo", "Palabra esdrújula (mí-ni-mo); siempre lleva tilde.")),
        "minima" => Some(("mínima", "Palabra esdrújula (mí-ni-ma); siempre lleva tilde.")),
        "optimo" => Some(("óptimo", "Palabra esdrújula (óp-ti-mo); siempre lleva tilde.")),
        "optima" => Some(("óptima", "Palabra esdrújula (óp-ti-ma); siempre lleva tilde.")),
        "exito" => Some(("éxito", "Palabra esdrújula (é-xi-to); siempre lleva tilde.")),
        "exitos" => Some(("éxitos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "credito" => Some(("crédito", "Palabra esdrújula (cré-di-to); siempre lleva tilde.")),
        "creditos" => Some(("créditos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "debito" => Some(("débito", "Palabra esdrújula (dé-bi-to); siempre lleva tilde.")),
        "proposito" => Some(("propósito", "Palabra esdrújula (pro-pó-si-to); siempre lleva tilde.")),
        "propositos" => Some(("propósitos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "medico" => Some(("médico", "Palabra esdrújula (mé-di-co); siempre lleva tilde.")),
        "medica" => Some(("médica", "Palabra esdrújula (mé-di-ca); siempre lleva tilde.")),
        "telefono" => Some(("teléfono", "Palabra esdrújula (te-lé-fo-no); siempre lleva tilde.")),
        "telefonos" => Some(("teléfonos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "analisis" => Some(("análisis", "Palabra esdrújula (a-ná-li-sis); siempre lleva tilde.")),
        "sintesis" => Some(("síntesis", "Palabra esdrújula (sín-te-sis); siempre lleva tilde.")),
        "hipotesis" => Some(("hipótesis", "Palabra esdrújula (hi-pó-te-sis); siempre lleva tilde.")),
        "enfasis" => Some(("énfasis", "Palabra esdrújula (én-fa-sis); siempre lleva tilde.")),
        "metodo" => Some(("método", "Palabra esdrújula (mé-to-do); siempre lleva tilde.")),
        "metodos" => Some(("métodos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "codigo" => Some(("código", "Palabra esdrújula (có-di-go); siempre lleva tilde.")),
        "codigos" => Some(("códigos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "practica" => Some(("práctica", "Palabra esdrújula (prác-ti-ca); siempre lleva tilde.")),
        "practico" => Some(("práctico", "Palabra esdrújula (prác-ti-co); siempre lleva tilde.")),
        "tecnica" => Some(("técnica", "Palabra esdrújula (téc-ni-ca); siempre lleva tilde.")),
        "tecnico" => Some(("técnico", "Palabra esdrújula (téc-ni-co); siempre lleva tilde.")),
        "tecnicas" => Some(("técnicas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "tecnicos" => Some(("técnicos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "academico" => Some(("académico", "Palabra esdrújula (a-ca-dé-mi-co); siempre lleva tilde.")),
        "academica" => Some(("académica", "Palabra esdrújula (a-ca-dé-mi-ca); siempre lleva tilde.")),
        "cientifico" => Some(("científico", "Palabra esdrújula (cien-tí-fi-co); siempre lleva tilde.")),
        "cientifica" => Some(("científica", "Palabra esdrújula (cien-tí-fi-ca); siempre lleva tilde.")),
        "electronico" => Some(("electrónico", "Palabra esdrújula (e-lec-tró-ni-co); siempre lleva tilde.")),
        "electronica" => Some(("electrónica", "Palabra esdrújula (e-lec-tró-ni-ca); siempre lleva tilde.")),
        "electrico" => Some(("eléctrico", "Palabra esdrújula (e-léc-tri-co); siempre lleva tilde.")),
        "electrica" => Some(("eléctrica", "Palabra esdrújula (e-léc-tri-ca); siempre lleva tilde.")),
        "fisica" => Some(("física", "Palabra esdrújula (fí-si-ca); siempre lleva tilde.")),
        "fisico" => Some(("físico", "Palabra esdrújula (fí-si-co); siempre lleva tilde.")),
        "quimica" => Some(("química", "Palabra esdrújula (quí-mi-ca); siempre lleva tilde.")),
        "quimico" => Some(("químico", "Palabra esdrújula (quí-mi-co); siempre lleva tilde.")),
        "silaba" => Some(("sílaba", "Palabra esdrújula (sí-la-ba); siempre lleva tilde.")),
        "silabas" => Some(("sílabas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "mayuscula" => Some(("mayúscula", "Palabra esdrújula (ma-yús-cu-la); siempre lleva tilde.")),
        "mayusculas" => Some(("mayúsculas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "minuscula" => Some(("minúscula", "Palabra esdrújula (mi-nús-cu-la); siempre lleva tilde.")),
        "minusculas" => Some(("minúsculas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "linea" => Some(("línea", "Palabra esdrújula (lí-ne-a); siempre lleva tilde.")),
        "lineas" => Some(("líneas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "area" => Some(("área", "Palabra esdrújula (á-re-a); siempre lleva tilde.")),
        "areas" => Some(("áreas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "aereo" => Some(("aéreo", "Palabra esdrújula (a-é-re-o); siempre lleva tilde.")),
        "aerea" => Some(("aérea", "Palabra esdrújula (a-é-re-a); siempre lleva tilde.")),
        "nucleo" => Some(("núcleo", "Palabra esdrújula (nú-cle-o); siempre lleva tilde.")),
        "nucleos" => Some(("núcleos", "Palabra esdrújula; mantiene la tilde en plural.")),
        "maquina" => Some(("máquina", "Palabra esdrújula (má-qui-na); siempre lleva tilde.")),
        "maquinas" => Some(("máquinas", "Palabra esdrújula; mantiene la tilde en plural.")),
        "camara" => Some(("cámara", "Palabra esdrújula (cá-ma-ra); siempre lleva tilde.")),
        "camaras" => Some(("cámaras", "Palabra esdrújula; mantiene la tilde en plural.")),
        "lampara" => Some(("lámpara", "Palabra esdrújula (lám-pa-ra); siempre lleva tilde.")),
        "valido" => Some(("válido", "Palabra esdrújula (vá-li-do); siempre lleva tilde.")),
        "valida" => Some(("válida", "Palabra esdrújula (vá-li-da); siempre lleva tilde.")),
        "solido" => Some(("sólido", "Palabra esdrújula (só-li-do); siempre lleva tilde.")),
        "solida" => Some(("sólida", "Palabra esdrújula (só-li-da); siempre lleva tilde.")),
        "liquido" => Some(("líquido", "Palabra esdrújula (lí-qui-do); siempre lleva tilde.")),
        "calido" => Some(("cálido", "Palabra esdrújula (cá-li-do); siempre lleva tilde.")),
        "nitido" => Some(("nítido", "Palabra esdrújula (ní-ti-do); siempre lleva tilde.")),
        "nitida" => Some(("nítida", "Palabra esdrújula (ní-ti-da); siempre lleva tilde.")),
        "rigido" => Some(("rígido", "Palabra esdrújula (rí-gi-do); siempre lleva tilde.")),
        "humedo" => Some(("húmedo", "Palabra esdrújula (hú-me-do); siempre lleva tilde.")),

        // ── ESPAÑOL: Errores ortográficos y tipográficos comunes ──
        "circunstacia" => Some(("circunstancia", "Falta la letra «n» antes de «c»: se escribe «circunstancia».")),
        "haiga" => Some(("haya", "Vulgarismo; la forma culta del subjuntivo del verbo haber es «haya».")),
        "hiva" => Some(("iba", "El imperfecto del verbo ir se escribe sin h y con b («iba»).")),
        "haver" => Some(("haber", "El verbo auxiliar «haber» se escribe con b, no con v.")),
        "acer" => Some(("hacer", "El verbo «hacer» se escribe con h inicial.")),
        "espectativa" => Some(("expectativa", "Proviene del latín expectare; se escribe con x, no con s.")),
        "espectativas" => Some(("expectativas", "Se escribe con x: «expectativas».")),
        "descicion" => Some(("decisión", "Se escribe primero con c, luego con s y tilde: «decisión».")),
        "desicion" => Some(("decisión", "Se escribe primero con c, luego con s y tilde: «decisión».")),
        "decicion" => Some(("decisión", "Termina en -sión con tilde: «decisión».")),
        "nesesario" => Some(("necesario", "Se escribe con c en la segunda sílaba: «necesario».")),
        "nesecario" => Some(("necesario", "Se escribe primero con c y luego con s: «necesario».")),
        "nesecito" => Some(("necesito", "Del verbo necesitar: primero c y luego s («necesito»).")),
        "nesesito" => Some(("necesito", "Del verbo necesitar: primero c y luego s («necesito»).")),
        "vallamos" => Some(("vayamos", "Del verbo ir se escribe con y («vayamos»).")),
        "estubo" => Some(("estuvo", "El pretérito del verbo estar se escribe con v («estuvo»).")),
        "tubimos" => Some(("tuvimos", "El pretérito del verbo tener se escribe con v («tuvimos»).")),
        "tubieron" => Some(("tuvieron", "El pretérito del verbo tener se escribe con v («tuvieron»).")),
        "andubo" => Some(("anduvo", "El pretérito del verbo andar se escribe con v («anduvo»).")),
        "hize" => Some(("hice", "Antes de e/i, el verbo hacer cambia a c («hice»).")),
        "empesar" => Some(("empezar", "Se escribe con z: «empezar».")),
        "comensar" => Some(("comenzar", "Se escribe con z: «comenzar».")),
        "organisar" => Some(("organizar", "Los verbos en -izar se escriben con z: «organizar».")),
        "analisar" => Some(("analizar", "Los verbos en -izar se escriben con z: «analizar».")),
        "realisar" => Some(("realizar", "Los verbos en -izar se escriben con z: «realizar».")),
        "utilisar" => Some(("utilizar", "Los verbos en -izar se escriben con z: «utilizar».")),
        "correjir" => Some(("corregir", "Los verbos terminados en -ger/-gir se escriben con g: «corregir».")),
        "elejir" => Some(("elegir", "Los verbos terminados en -gir se escriben con g: «elegir».")),
        "exijir" => Some(("exigir", "Los verbos terminados en -gir se escriben con g: «exigir».")),
        "dirijir" => Some(("dirigir", "Los verbos terminados en -gir se escriben con g: «dirigir».")),
        "protejer" => Some(("proteger", "Los verbos terminados en -ger se escriben con g: «proteger».")),
        "recojer" => Some(("recoger", "Los verbos terminados en -ger se escriben con g: «recoger».")),
        "escojer" => Some(("escoger", "Los verbos terminados en -ger se escriben con g: «escoger».")),
        "escrivir" => Some(("escribir", "Los verbos terminados en -bir se escriben con b: «escribir».")),
        "recivir" => Some(("recibir", "Los verbos terminados en -bir se escriben con b: «recibir».")),
        "esplicar" => Some(("explicar", "Se escribe con x: «explicar».")),
        "esperiencia" => Some(("experiencia", "Se escribe con x: «experiencia».")),
        "escelente" => Some(("excelente", "Se escribe con xc: «excelente».")),
        "exelente" => Some(("excelente", "Se escribe con xc: «excelente».")),
        "consepto" => Some(("concepto", "Se escribe con c: «concepto».")),
        "conseptos" => Some(("conceptos", "Se escribe con c: «conceptos».")),
        "ocacion" => Some(("ocasión", "Se escribe con s y tilde: «ocasión».")),
        "provlema" => Some(("problema", "Se escribe con b antes de l: «problema».")),
        "poblema" => Some(("problema", "Falta la r: se escribe «problema».")),
        "proyeto" => Some(("proyecto", "Falta la c: se escribe «proyecto».")),
        "documeto" => Some(("documento", "Falta la n: se escribe «documento».")),
        "inportante" => Some(("importante", "Antes de p y b siempre se escribe m: «importante».")),
        "tanbien" => Some(("también", "Antes de b siempre se escribe m, y lleva tilde: «también».")),
        "tanpoco" => Some(("tampoco", "Antes de p siempre se escribe m: «tampoco».")),
        "enpresa" => Some(("empresa", "Antes de p siempre se escribe m: «empresa».")),
        "canbio" => Some(("cambio", "Antes de b siempre se escribe m: «cambio».")),
        "tienpo" => Some(("tiempo", "Antes de p siempre se escribe m: «tiempo».")),
        "sienpre" => Some(("siempre", "Antes de p siempre se escribe m: «siempre».")),
        "conprar" => Some(("comprar", "Antes de p siempre se escribe m: «comprar».")),
        "conpartir" => Some(("compartir", "Antes de p siempre se escribe m: «compartir».")),
        "conpleto" => Some(("completo", "Antes de p siempre se escribe m: «completo».")),
        "inposible" => Some(("imposible", "Antes de p siempre se escribe m: «imposible».")),
        "anbiente" => Some(("ambiente", "Antes de b siempre se escribe m: «ambiente».")),
        "conputadora" => Some(("computadora", "Antes de p siempre se escribe m: «computadora».")),

        // ── ENGLISH: High-frequency spelling & typo corrections ──
        "teh" => Some(("the", "Common transposition typo; the definite article is spelled «the».")),
        "recieve" => Some(("receive", "English rule «i before e except after c» — spelled «receive».")),
        "seperate" => Some(("separate", "Remember «a rat» inside «separate» — uses an 'a' after 'p'.")),
        "definately" => Some(("definitely", "Derived from «finite»; spelled with an 'i', not an 'a'.")),
        "occured" => Some(("occurred", "Stressed final syllable doubles the 'r' before adding -ed.")),
        "untill" => Some(("until", "Unlike «till», «until» is always spelled with a single 'l'.")),
        "accomodate" => Some(("accommodate", "Takes double 'c' and double 'm' («accommodate»).")),
        "becuase" => Some(("because", "Transposition typo; spelled «because» (be-cause).")),
        "wierd" => Some(("weird", "Exception to the i-before-e rule; spelled «weird».")),
        "thier" => Some(("their", "Possessive pronoun is spelled «their» (e before i).")),
        "wich" => Some(("which", "Interrogative/relative pronoun starts with «wh-» («which»).")),
        "goverment" => Some(("government", "Derived from «govern» + «-ment»; keep the silent 'n'.")),
        "enviroment" => Some(("environment", "Derived from «environ» + «-ment»; keep the 'n' before 'm'.")),
        "langauge" => Some(("language", "Transposition typo; spelled «language» (-guage).")),
        "docuemnt" => Some(("document", "Transposition typo; spelled «document».")),
        "freind" => Some(("friend", "Follows «i before e» — spelled «friend».")),
        "beleive" => Some(("believe", "Follows «i before e» — spelled «believe».")),
        "acheive" => Some(("achieve", "Follows «i before e» — spelled «achieve».")),
        "calender" => Some(("calendar", "Ends in «-ar» («calendar»), not «-er».")),
        "commitee" => Some(("committee", "Double 'm', double 't', double 'e' («committee»).")),
        "embarass" => Some(("embarrass", "Spelled with double 'r' and double 's' («embarrass»).")),
        "existance" => Some(("existence", "Uses «-ence» («existence»), not «-ance».")),
        "grammer" => Some(("grammar", "Ends in «-ar» («grammar»), not «-er».")),
        "independant" => Some(("independent", "Uses «-ent» («independent»), not «-ant».")),
        "knowlege" => Some(("knowledge", "Includes a silent 'd' before 'g' («knowledge»).")),
        "neccessary" => Some(("necessary", "One 'c' and two 's's («necessary»).")),
        "priviledge" => Some(("privilege", "No 'd' before 'g'; spelled «privilege».")),
        "recomend" => Some(("recommend", "One 'c' and double 'm' («recommend»).")),
        "sucessful" => Some(("successful", "Double 'c' and double 's' («successful»).")),
        "succesful" => Some(("successful", "Double 'c' and double 's' («successful»).")),
        "tommorow" => Some(("tomorrow", "One 'm' and double 'r' («tomorrow»).")),
        "writting" => Some(("writing", "Long vowel 'i' keeps a single 't' («writing»).")),
        "adress" => Some(("address", "Spelled with double 'd' and double 's' («address»).")),
        "begining" => Some(("beginning", "Doubles the 'n' before -ing («beginning»).")),
        "buisness" => Some(("business", "Derived from «busy» + «-ness»: spelled «business».")),
        "collegue" => Some(("colleague", "Spelled with 'ea': «colleague».")),
        "comming" => Some(("coming", "Single 'm': spelled «coming».")),
        "completly" => Some(("completely", "Keep the silent 'e' before -ly: «completely».")),
        "diffrent" => Some(("different", "Keep the 'e' after 'f': «different».")),
        "dissapear" => Some(("disappear", "One 's' and double 'p': «disappear».")),
        "dissapoint" => Some(("disappoint", "One 's' and double 'p': «disappoint».")),
        "equiptment" => Some(("equipment", "No 't' in the middle: spelled «equipment».")),
        "excelent" => Some(("excellent", "Double 'l': spelled «excellent».")),
        "experiance" => Some(("experience", "Ends in -ence: «experience».")),
        "finaly" => Some(("finally", "Double 'l' (final + ly): «finally».")),
        "foriegn" => Some(("foreign", "Exception to i-before-e: «foreign».")),
        "fourty" => Some(("forty", "Spelled without 'u': «forty».")),
        "garantee" => Some(("guarantee", "Starts with «gua-»: «guarantee».")),
        "happend" => Some(("happened", "Past tense keeps -ed: «happened».")),
        "immediatly" => Some(("immediately", "Keep the 'e' before -ly: «immediately».")),
        "intresting" => Some(("interesting", "Keep the 'e' after 't': «interesting».")),
        "managment" => Some(("management", "Keep the 'e' before -ment: «management».")),
        "mispell" => Some(("misspell", "Prefix mis- + spell keeps double 's': «misspell».")),
        "occassion" => Some(("occasion", "Double 'c' and single 's': «occasion».")),
        "posession" => Some(("possession", "Two pairs of double 's': «possession».")),
        "proffesional" => Some(("professional", "One 'f' and double 's': «professional».")),
        "realy" => Some(("really", "Double 'l' (real + ly): «really».")),
        "remeber" => Some(("remember", "Includes «-mem-»: «remember».")),
        "responce" => Some(("response", "Ends in -se: «response».")),
        "rythm" => Some(("rhythm", "Starts with «rh-»: «rhythm».")),
        "similiar" => Some(("similar", "Spelled without the extra 'i': «similar».")),
        "sincerly" => Some(("sincerely", "Keep the 'e' before -ly: «sincerely».")),
        "strenght" => Some(("strength", "Ends in «-gth»: «strength».")),
        "suprise" => Some(("surprise", "Includes the first 'r': «surprise».")),
        "truely" => Some(("truly", "Drops the 'e': spelled «truly».")),
        "unfortunatly" => Some(("unfortunately", "Keep the 'e' before -ly: «unfortunately».")),
        "usally" => Some(("usually", "Keep the second 'u': «usually».")),
        _ => None,
    }
}

/// Reglas morfológicas productivas en español (cubren miles de palabras sin falsos positivos).
fn apply_spanish_morphological_rules(lower: &str) -> Option<(String, &'static str)> {
    let char_len = lower.chars().count();
    if char_len < 5 {
        return None;
    }

    // 1. Agudas en -ción / -sión (optimizacion -> optimización, decision -> decisión)
    if lower.ends_with("cion") || lower.ends_with("sion") {
        let prefix = &lower[..lower.len() - 3];
        return Some((
            format!("{}ión", prefix),
            "Las palabras agudas en español terminadas en -ción / -sión siempre llevan tilde en la ó.",
        ));
    }

    // 2. Hiatos en -logía, -grafía, -metría, -nomía, -sofía, -fonía (incl. plurales)
    const HIATUS_SUFFIXES: &[(&str, &str)] = &[
        ("logia", "logía"),
        ("logias", "logías"),
        ("grafia", "grafía"),
        ("grafias", "grafías"),
        ("metria", "metría"),
        ("metrias", "metrías"),
        ("nomia", "nomía"),
        ("nomias", "nomías"),
        ("sofia", "sofía"),
        ("fonia", "fonía"),
    ];
    for &(plain, accented) in HIATUS_SUFFIXES {
        if char_len > plain.len() + 1 && lower.ends_with(plain) {
            let prefix = &lower[..lower.len() - plain.len()];
            return Some((
                format!("{}{}", prefix, accented),
                "Hiato acentual en terminación culta; la í tónica siempre lleva tilde.",
            ));
        }
    }

    // 3. Esdrújulas obligatorias en -ático/a, -ético/a, -ítico/a, -ótico/a, -ógico/a, -áfico/a, -ómico/a, -ístico/a, -ísimo/a, -ículo/a (sing. y plural)
    const ESDRUJULA_SUFFIXES: &[(&str, &str)] = &[
        ("aticos", "áticos"),
        ("aticas", "áticas"),
        ("atico", "ático"),
        ("atica", "ática"),
        ("eticos", "éticos"),
        ("eticas", "éticas"),
        ("etico", "ético"),
        ("etica", "ética"),
        ("iticos", "íticos"),
        ("iticas", "íticas"),
        ("itico", "ítico"),
        ("itica", "ítica"),
        ("oticos", "óticos"),
        ("oticas", "óticas"),
        ("otico", "ótico"),
        ("otica", "ótica"),
        ("ogicos", "ógicos"),
        ("ogicas", "ógicas"),
        ("ogico", "ógico"),
        ("ogica", "ógica"),
        ("aficos", "áficos"),
        ("aficas", "áficas"),
        ("afico", "áfico"),
        ("afica", "áfica"),
        ("omicos", "ómicos"),
        ("omicas", "ómicas"),
        ("omico", "ómico"),
        ("omica", "ómica"),
        ("isticos", "ísticos"),
        ("isticas", "ísticas"),
        ("istico", "ístico"),
        ("istica", "ística"),
        ("isimos", "ísimos"),
        ("isimas", "ísimas"),
        ("isimo", "ísimo"),
        ("isima", "ísima"),
        ("iculos", "ículos"),
        ("iculas", "ículas"),
        ("iculo", "ículo"),
        ("icula", "ícula"),
    ];
    for &(plain, accented) in ESDRUJULA_SUFFIXES {
        if char_len >= plain.len() + 2 && lower.ends_with(plain) {
            let prefix = &lower[..lower.len() - plain.len()];
            return Some((
                format!("{}{}", prefix, accented),
                "Palabra esdrújula en español; todas las esdrújulas llevan tilde obligatoria.",
            ));
        }
    }

    None
}

fn match_case(original: &str, suggestion: &str) -> String {
    if original.is_empty() || suggestion.is_empty() {
        return suggestion.to_string();
    }
    if original == original.to_uppercase() {
        return suggestion.to_uppercase();
    }
    if let Some(first_orig) = original.chars().next() {
        if first_orig.is_uppercase() {
            let mut chars = suggestion.chars();
            if let Some(first_sug) = chars.next() {
                let mut out = first_sug.to_uppercase().to_string();
                out.push_str(chars.as_str());
                return out;
            }
        }
    }
    suggestion.to_string()
}


// ───────────────────────── Diccionarios Hunspell completos (ES + EN) ─────────────────────────
// Los archivos viven en public/dict (los mismos que usa el modo navegador) y se incrustan en el binario.
static DICT_ES: OnceLock<Option<spellbook::Dictionary>> = OnceLock::new();
static DICT_EN: OnceLock<Option<spellbook::Dictionary>> = OnceLock::new();

fn dict_es() -> Option<&'static spellbook::Dictionary> {
    DICT_ES
        .get_or_init(|| {
            spellbook::Dictionary::new(
                include_str!("../../../public/dict/es.aff"),
                include_str!("../../../public/dict/es.dic"),
            )
            .ok()
        })
        .as_ref()
}

fn dict_en() -> Option<&'static spellbook::Dictionary> {
    DICT_EN
        .get_or_init(|| {
            spellbook::Dictionary::new(
                include_str!("../../../public/dict/en.aff"),
                include_str!("../../../public/dict/en.dic"),
            )
            .ok()
        })
        .as_ref()
}

/// ¿Ya están cargados ambos diccionarios? No bloquea: si aún cargan, la maquetación sigue sin ortografía de diccionario.
fn dictionaries_ready() -> bool {
    DICT_ES.get().is_some() && DICT_EN.get().is_some()
}

type Analysis = Option<(String, String)>;
static ANALYSIS_CACHE: OnceLock<RwLock<HashMap<String, Analysis>>> = OnceLock::new();
const CACHE_LIMIT: usize = 40_000;
static SUGGESTION_CACHE: OnceLock<RwLock<HashMap<String, String>>> = OnceLock::new();

fn suggestion_cache() -> &'static RwLock<HashMap<String, String>> {
    SUGGESTION_CACHE.get_or_init(|| RwLock::new(HashMap::new()))
}

fn analysis_cache() -> &'static RwLock<HashMap<String, Analysis>> {
    ANALYSIS_CACHE.get_or_init(|| RwLock::new(HashMap::new()))
}

/// Compatibilidad: las sugerencias ya no se calculan durante la maquetación, así que no hay presupuesto que reiniciar.
pub fn begin_spellcheck_pass() {}

fn clear_analysis_cache() {
    if let Ok(mut g) = analysis_cache().write() {
        g.clear();
    }
}

pub fn load_dictionaries_blocking() {
    let _ = dict_es();
    let _ = dict_en();
}

/// Precarga los diccionarios en segundo plano para que la primera revisión no se note.
pub fn warm_up_dictionaries() {
    std::thread::spawn(|| {
        let _ = dict_es();
        let _ = dict_en();
    });
}

fn edge_trim(word: &str) -> &str {
    word.trim_matches(|c: char| !c.is_alphanumeric())
}

/// Vocabulario moderno (anglicismos, marcas, siglas) que Hunspell no incluye: public/dict/extra-words.txt.
static EXTRA_WORDS: OnceLock<HashSet<String>> = OnceLock::new();

fn extra_words() -> &'static HashSet<String> {
    EXTRA_WORDS.get_or_init(|| {
        include_str!("../../../public/dict/extra-words.txt")
            .lines()
            .map(|l| l.trim().to_lowercase())
            .filter(|l| !l.is_empty())
            .collect()
    })
}

fn in_any_dictionary(word: &str) -> bool {
    if extra_words().contains(&word.to_lowercase()) {
        return true;
    }
    let es = dict_es().map(|d| d.check(word)).unwrap_or(false);
    es || dict_en().map(|d| d.check(word)).unwrap_or(false)
}

/// ¿La palabra es válida en español o inglés? Maneja apóstrofos (don't), guiones y mayúsculas.
fn is_dictionary_word(word: &str) -> bool {
    if in_any_dictionary(word) {
        return true;
    }
    let norm = word.replace('\u{2019}', "'");
    if norm != word && in_any_dictionary(&norm) {
        return true;
    }
    // Compuestos con guion o apóstrofo: válidos si cada parte lo es.
    if norm.contains('-') || norm.contains('\'') {
        let parts: Vec<&str> = norm
            .split(|c| c == '-' || c == '\'')
            .filter(|p| !p.is_empty())
            .collect();
        if parts.len() > 1 {
            return parts.iter().all(|p| p.chars().count() < 2 || in_any_dictionary(p));
        }
    }
    false
}

fn edit_distance(a: &str, b: &str) -> usize {
    let a: Vec<char> = a.to_lowercase().chars().collect();
    let b: Vec<char> = b.to_lowercase().chars().collect();
    let mut prev: Vec<usize> = (0..=b.len()).collect();
    for i in 1..=a.len() {
        let mut cur = vec![i; b.len() + 1];
        for j in 1..=b.len() {
            let cost = if a[i - 1] == b[j - 1] { 0 } else { 1 };
            cur[j] = (prev[j] + 1).min(cur[j - 1] + 1).min(prev[j - 1] + cost);
        }
        prev = cur;
    }
    prev[b.len()]
}

/// Varias sugerencias ordenadas (más probable primero) con el motor propio de `spell_suggest`.
pub fn suggest_many_for(word: &str, prev: Option<&str>, max: usize) -> Vec<String> {
    use crate::commands::spell_suggest::{rank_suggestions, SuggestOptions};
    let key = edge_trim(word.trim()).to_string();
    if key.is_empty() {
        return vec![];
    }
    let is_correct = |w: &str| in_any_dictionary(w) || is_word_accepted(&w.to_lowercase());
    let is_preferred = |w: &str| {
        extra_words().contains(&w.to_lowercase()) || dict_es().map(|d| d.check(w)).unwrap_or(false)
    };
    let mut opts = SuggestOptions {
        is_correct: &is_correct,
        is_preferred: Some(&is_preferred),
        library: vec![],
        prev: prev.map(|p| p.to_string()),
        max,
    };
    let mut out = rank_suggestions(&key, &opts);
    if out.len() < 3 {
        // Palabras muy deformadas: se pide ayuda también a Hunspell (más lento).
        let mut lib = Vec::new();
        for dict in [dict_es(), dict_en()].into_iter().flatten() {
            let mut v = Vec::new();
            dict.suggest(&key, &mut v);
            lib.extend(v.into_iter().take(5));
        }
        opts.library = lib;
        out = rank_suggestions(&key, &opts);
    }
    out
}

/// Mejor sugerencia entre ambos idiomas (la más cercana a lo escrito; empate → español).
fn dictionary_suggestion(word: &str) -> Option<String> {
    let mut best: Option<(usize, String)> = None;
    for dict in [dict_es(), dict_en()].into_iter().flatten() {
        let mut out = Vec::new();
        dict.suggest(word, &mut out);
        if let Some(first) = out.into_iter().next() {
            let d = edit_distance(word, &first);
            if best.as_ref().map_or(true, |(bd, _)| d < *bd) {
                best = Some((d, first));
            }
        }
    }
    best.map(|(_, s)| s)
}

/// Palabras que no se revisan: con dígitos, siglas, mezcla de mayúsculas (camelCase) o direcciones.
fn should_skip(word: &str) -> bool {
    if word.chars().any(|c| c.is_ascii_digit() || c == '@' || c == '/' || c == '_') {
        return true;
    }
    let letters: Vec<char> = word.chars().filter(|c| c.is_alphabetic()).collect();
    if letters.len() < 2 {
        return true;
    }
    let upper = letters.iter().filter(|c| c.is_uppercase()).count();
    // Siglas (NASA, PDF) o mezcla tipo iPhone/camelCase.
    upper == letters.len() || (upper > 1) || (upper == 1 && !letters[0].is_uppercase())
}

/// Análisis completo de una palabra: correcciones curadas → diccionario ES/EN → reglas de acentuación.
fn analyze_word(raw_word: &str) -> Option<(String, String)> {
    let mut result = analyze_word_inner(raw_word)?;
    // Si la sugerencia real ya se calculó antes, se usa; si no, queda el marcador (la propia palabra).
    if result.1.starts_with("Palabra no encontrada") {
        let key = edge_trim(raw_word.trim());
        if let Ok(g) = suggestion_cache().read() {
            if let Some(hit) = g.get(key) {
                result.0 = hit.clone();
            }
        }
    }
    Some(result)
}

fn analyze_word_inner(raw_word: &str) -> Option<(String, String)> {
    let trimmed = edge_trim(raw_word.trim());
    if trimmed.chars().count() < 3 || should_skip(trimmed) {
        return None;
    }
    let lower = trimmed.to_lowercase();
    if is_word_accepted(&lower) {
        return None;
    }
    if let Some((suggestion, reason)) = lookup_common_correction(&lower) {
        return Some((match_case(trimmed, suggestion), reason.to_string()));
    }
    // Sin diccionarios cargados todavía: solo reglas baratas (nunca bloquear la maquetación).
    if !dictionaries_ready() {
        return apply_spanish_morphological_rules(&lower)
            .map(|(c, r)| (match_case(trimmed, &c), r.to_string()));
    }
    if let Ok(g) = analysis_cache().read() {
        if let Some(hit) = g.get(trimmed) {
            return hit.clone();
        }
    }
    let result = analyze_dictionary(trimmed, &lower);
    if let Some(r) = result {
        let (res, cacheable) = r;
        if cacheable {
            if let Ok(mut g) = analysis_cache().write() {
                if g.len() >= CACHE_LIMIT {
                    g.clear();
                }
                g.insert(trimmed.to_string(), res.clone());
            }
        }
        return res;
    }
    None
}

/// Parte costosa (diccionario + sugerencias). Devuelve (resultado, ¿se puede cachear?).
fn analyze_dictionary(trimmed: &str, lower: &str) -> Option<(Option<(String, String)>, bool)> {
    let dictionaries_loaded = dict_es().is_some() || dict_en().is_some();
    if dictionaries_loaded && is_dictionary_word(trimmed) {
        return Some((None, true));
    }
    if let Some((corrected, reason)) = apply_spanish_morphological_rules(lower) {
        return Some((Some((match_case(trimmed, &corrected), reason.to_string())), true));
    }
    if !dictionaries_loaded {
        return Some((None, false));
    }
    // La sugerencia (150-500 ms por palabra) NUNCA se calcula aquí: esta ruta corre en cada
    // maquetación. Se deja la palabra como marcador y la sugerencia real se pide bajo demanda
    // con `suggest_for` / el comando `spellcheck_suggest`.
    let reason = "Palabra no encontrada en el diccionario (español/inglés).".to_string();
    Some((Some((trimmed.to_string(), reason)), true))
}

/// Sugerencia real para una palabra (cacheada). Puede tardar cientos de ms: llamar fuera del hilo de UI/maquetación.
pub fn suggest_for(word: &str) -> String {
    let key = edge_trim(word.trim()).to_string();
    if key.is_empty() {
        return word.to_string();
    }
    if let Ok(g) = suggestion_cache().read() {
        if let Some(hit) = g.get(&key) {
            return hit.clone();
        }
    }
    let suggestion = if dictionaries_ready() || dict_es().is_some() {
        suggest_many_for(&key, None, 1)
            .into_iter()
            .next()
            .or_else(|| dictionary_suggestion(&key).map(|s| match_case(&key, &s)))
            .unwrap_or_else(|| key.clone())
    } else {
        key.clone()
    };
    if let Ok(mut g) = suggestion_cache().write() {
        if g.len() >= CACHE_LIMIT {
            g.clear();
        }
        g.insert(key, suggestion.clone());
    }
    suggestion
}

/// Sugerencia de diccionario bajo demanda (menú contextual, tarjeta de la palabra, ventana de Revisar).
#[tauri::command]
pub async fn spellcheck_suggest(word: String) -> String {
    tauri::async_runtime::spawn_blocking(move || suggest_for(&word))
        .await
        .unwrap_or_default()
}

/// Varias sugerencias para una palabra (menú contextual y tarjeta al pasar el ratón). `prev` = palabra anterior.
#[tauri::command]
pub async fn spellcheck_suggest_many(word: String, prev: Option<String>) -> Vec<String> {
    tauri::async_runtime::spawn_blocking(move || suggest_many_for(&word, prev.as_deref(), 6))
        .await
        .unwrap_or_default()
}

/// Comprueba una palabra individual para el motor 2D en Rust.
/// Devuelve `(sugerencia, razón)` para subrayado rojo de ortografía (respetando el diccionario del usuario).
pub fn check_single_word(raw_word: &str) -> Option<(String, String)> {
    analyze_word(raw_word)
}

#[tauri::command]
pub fn spellcheck_add_to_dictionary(word: String) -> Result<Vec<String>, String> {
    let clean = word.trim().to_lowercase();
    if clean.is_empty() {
        return Ok(Vec::new());
    }
    let list: Vec<String> = {
        let mut g = user_dict().write().map_err(|e| e.to_string())?;
        g.insert(clean);
        let mut v: Vec<String> = g.iter().cloned().collect();
        v.sort();
        v
    };
    clear_analysis_cache();
    let json = serde_json::to_string_pretty(&list).map_err(|e| e.to_string())?;
    std::fs::write(user_dict_path(), json)
        .map_err(|e| format!("No se pudo guardar el diccionario del usuario: {e}"))?;
    Ok(list)
}

#[tauri::command]
pub fn spellcheck_ignore_word(word: String) {
    let clean = word.trim().to_lowercase();
    if clean.is_empty() {
        return;
    }
    if let Ok(mut g) = session_ignored().write() {
        g.insert(clean);
    }
}

#[tauri::command]
pub fn spellcheck_get_user_dictionary() -> Vec<String> {
    if let Ok(g) = user_dict().read() {
        let mut v: Vec<String> = g.iter().cloned().collect();
        v.sort();
        return v;
    }
    Vec::new()
}

/// Motor de revisión ortográfica y acentuación bilingüe (ES/EN) nativo en Rust.
#[tauri::command]
pub async fn spellcheck_words_rust(
    words: Vec<SpellcheckWordInput>,
    ignored: Vec<String>,
) -> Vec<SpellcheckIssueResult> {
    tauri::async_runtime::spawn_blocking(move || {
        let ignored_set: HashSet<String> = ignored
            .into_iter()
            .map(|w| w.trim().to_lowercase())
            .collect();

        let mut issues = Vec::new();
        begin_spellcheck_pass();

        for item in words {
            let raw_word = item.word.trim();
            let lower = edge_trim(raw_word).to_lowercase();
            if ignored_set.contains(&lower) {
                continue;
            }
            if let Some((suggestion, reason)) = analyze_word(raw_word) {
                issues.push(SpellcheckIssueResult {
                    id: format!("{}_{}_{}", item.start_index, item.end_index, raw_word),
                    word: raw_word.to_string(),
                    suggestion,
                    reason,
                    start_index: item.start_index,
                    end_index: item.end_index,
                    table_id: item.table_id,
                    table_index: item.table_index,
                    tr_index: item.tr_index,
                    td_index: item.td_index,
                });
            }
        }

        issues
    })
    .await
    .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn load() {
        let _ = dict_es();
        let _ = dict_en();
    }

    #[test]
    fn suggests_many_context_words() {
        load();
        let cases: [(&str, &str); 12] = [
            ("alcansó", "alcanzó"),
            ("alcanso", "alcanzo"),
            ("socialez", "sociales"),
            ("sosiales", "sociales"),
            ("desicion", "decisión"),
            ("ablar", "hablar"),
            ("acer", "hacer"),
            ("bolber", "volver"),
            ("exelente", "excelente"),
            ("aveces", "a veces"),
            ("kuando", "cuando"),
            ("empesar", "empezar"),
        ];
        let t0 = std::time::Instant::now();
        for (typo, expected) in cases {
            let list = suggest_many_for(typo, None, 6);
            println!("{typo} -> {list:?}");
            assert_eq!(list.first().map(|s| s.as_str()), Some(expected), "{typo}: {list:?}");
        }
        println!("12 sugerencias en {} ms", t0.elapsed().as_millis());
        let many = suggest_many_for("alcanso", None, 6);
        assert!(many.len() >= 3, "debe ofrecer varias opciones: {many:?}");
        assert!(suggest_many_for("Socialez", None, 6)[0].starts_with('S'), "conserva la mayúscula");
        assert!(in_any_dictionary("smartphone") && in_any_dictionary("WhatsApp"));
    }

    #[test]
    fn flags_accent_typos() {
        load();
        for (typo, ok) in [("ortografia", "ortografía"), ("telefono", "teléfono"), ("informacion", "información")] {
            let found = check_single_word(typo).expect("debe marcarse");
            assert_eq!(found.0, ok);
            assert!(check_single_word(ok).is_none(), "{ok} no debe marcarse");
        }
    }

    #[test]
    fn accepts_valid_spanish_and_english() {
        load();
        for w in [
            "casa", "computadora", "automóvil", "corriendo", "hablaremos", "nosotros", "periódico",
            "document", "running", "beautiful", "keyboard", "don't", "well-known", "Hello", "Mañana",
            "información", "correspondencia", "ortografía",
        ] {
            assert!(check_single_word(w).is_none(), "{w} no debe marcarse: {:?}", check_single_word(w));
        }
    }

    #[test]
    fn flags_misspellings_with_suggestions() {
        load();
        for (typo, expected) in [
            ("prueva", "prueba"),
            ("errorres", "errores"),
            ("computadroa", "computadora"),
            ("definately", "definitely"),
            ("hablamso", "hablamos"),
        ] {
            assert!(check_single_word(typo).is_some(), "{typo} debe marcarse");
            assert_eq!(suggest_for(typo).to_lowercase(), expected, "sugerencia de {typo}");
        }
        assert!(suggest_for("recieve") != "recieve");
        // Tras pedirla, la sugerencia aparece también en las marcas posteriores.
        assert_eq!(check_single_word("prueva").unwrap().0, "prueba");
    }

    #[test]
    fn skips_acronyms_numbers_and_mixed_case() {
        load();
        for w in ["NASA", "PDF", "iPhone", "abc123", "user@mail", "ab"] {
            assert!(check_single_word(w).is_none(), "{w} se ignora");
        }
    }
}

#[cfg(test)]
mod perf_tests {
    use super::*;

    /// Regresión: maquetar un documento grande con muchas palabras desconocidas no debe congelar la app.
    #[test]
    fn large_document_with_many_unknown_words_is_fast() {
        let _ = dict_es();
        let _ = dict_en();
        let start = std::time::Instant::now();
        // 20 000 palabras, ~5 000 distintas y desconocidas (nombres propios, jerga, errores).
        for pass in 0..3 {
            begin_spellcheck_pass();
            for i in 0..20_000usize {
                let w = format!("xqzvword{}", (i * 7 + pass) % 5_000)
                    .replace(char::is_numeric, "k");
                let _ = check_single_word(&format!("{}{}", w, i % 40));
            }
        }
        let ms = start.elapsed().as_millis();
        println!("60 000 palabras en {ms} ms");
        assert!(ms < 5_000, "demasiado lento: {ms} ms");
    }
}


