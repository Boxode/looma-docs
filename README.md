<div align="center">

<img src="public/logo.svg" alt="Looma Docs" width="96" height="96" />

# Looma Docs

**El procesador de textos de escritorio para quienes escriben en serio.**<br />
Motor nativo en Rust, fidelidad `.docx`, corrector bilingüe y un asistente de IA que tú controlas.

[![Última versión](https://img.shields.io/github/v/release/Boxode/looma-docs?display_name=tag&sort=semver&label=versi%C3%B3n&color=2F6BFF)](https://github.com/Boxode/looma-docs/releases/latest)
[![Compilación](https://img.shields.io/github/actions/workflow/status/Boxode/looma-docs/release.yml?label=compilaci%C3%B3n)](https://github.com/Boxode/looma-docs/actions/workflows/release.yml)
[![Tests y seguridad](https://img.shields.io/github/actions/workflow/status/Boxode/looma-docs/ci.yml?label=tests%20y%20seguridad)](https://github.com/Boxode/looma-docs/actions/workflows/ci.yml)
[![Licencia](https://img.shields.io/badge/licencia-Apache%202.0-D22128)](LICENSE)
![Plataformas](https://img.shields.io/badge/plataformas-Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-1f2937)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-motor%20nativo-000000?logo=rust&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)

[Descargar](https://github.com/Boxode/looma-docs/releases/latest) ·
[Sitio web](https://getlooma.one/apps/docs) ·
[Reportar un problema](https://github.com/Boxode/looma-docs/issues)

</div>

---

> **Estado del proyecto:** versión **0.1.0**. Es una versión temprana: la base funciona y se prueba de forma
> automática, pero todavía no es una versión estable. Úsala sabiendo que habrá cambios y errores por corregir.

## Resumen ejecutivo

Looma Docs es el procesador de textos de código abierto de la suite **Looma One**. Está construido sobre un motor de documentos
propio escrito en **Rust** y una interfaz en **React**, empaquetados con **Tauri v2** en una aplicación de escritorio
ligera, sin Electron.

Se diseñó alrededor de tres ideas:

1. **Tus documentos son tuyos.** Todo se procesa en tu equipo. Los archivos solo salen de él si tú configuras un
   proveedor de IA externo o un servidor MCP.
2. **Compatibilidad real con Word.** Abre y guarda `.docx` con un motor propio de OpenXML y maquetación, no con una
   conversión a medias.
3. **IA opcional y bajo tu control.** Usa tu propia clave de API, un modelo local o ninguna. Hay una edición
   portable que ni siquiera contiene el código de IA.

## Qué incluye

### Edición de documentos

- Editor con **cinta de opciones** completa (Inicio, Insertar, Diseño, Disposición, Referencias, Correspondencia,
  Revisar, Vista, Dibujar y Ayuda), más pestañas contextuales para tablas.
- **Formatos:** abre y guarda `.docx` (compatible con Microsoft Word), el formato nativo `.looma` y texto plano `.txt`.
  Exporta e imprime a **PDF**.
- **Motor de documentos en Rust:** lectura y escritura OpenXML, maquetación y tablas, con métricas tipográficas del
  sistema.
- **Plantillas** en español e inglés.
- Interfaz en **español e inglés**.

### Revisión ortográfica

- Corrector **bilingüe (español e inglés)** con sugerencias, basado en diccionarios Hunspell.
- Diccionario personal, guardado en tu equipo.

### Inteligencia artificial y MCP (opcional)

| Capacidad | Detalle |
| --- | --- |
| **Tu propia clave (BYOK)** | Google Gemini, Anthropic Claude, OpenAI, xAI Grok, o cualquier servicio compatible con la API de OpenAI (incluido Ollama). Las claves se configuran en tu equipo. |
| **IA local** | Motor local con modelos descargables, para trabajar sin enviar texto a ningún servicio. Los requisitos de memoria dependen del modelo elegido. **Por ahora solo está disponible en Windows**; en macOS y Linux usa tu propia clave o un servicio local compatible, como Ollama. |
| **MCP** | Conecta servidores del Model Context Protocol por **HTTP** o **stdio** para dar herramientas al asistente. Los comandos se validan antes de ejecutarse. |
| **Sin IA** | La **edición portable** se compila sin la característica `ai`: ese código no existe en el ejecutable. |

La IA, los servidores MCP y las claves de terceros necesitan conexión a internet, salvo que uses un modelo local.
Escribir, editar, revisar la ortografía y guardar funcionan sin conexión.

### Cuenta de Looma (opcional)

Inicia sesión con la misma cuenta que la web (correo y contraseña, Google, GitHub o Microsoft) para firmar los
documentos con tu nombre. Sin cuenta, la app funciona igual en modo local.

## Descargas

Los instaladores se publican en [**Releases**](https://github.com/Boxode/looma-docs/releases/latest).

| Sistema | Archivo | Requisito |
| --- | --- | --- |
| **Windows** | `*-setup.exe` (recomendado) o `*.msi` | Windows 10 u 11 (64 bits) |
| **macOS** | `*_universal.dmg` (Apple Silicon e Intel) | macOS 13.3 o superior |
| **Linux** | `*.AppImage`, `*.deb` o `*.rpm` | Linux de 64 bits |
| **Portable** (sin instalar, sin IA) | `Looma-Docs-portable-*` | Windows `.zip`, Linux AppImage, macOS `.zip` |

**Aviso sobre la firma.** Esta versión aún no está firmada con certificados comerciales:

- **Windows:** SmartScreen puede mostrar una advertencia. Elige *Más información → Ejecutar de todas formas*.
- **macOS:** si indica que la app está dañada o de un desarrollador no identificado, haz clic derecho → *Abrir*, o ejecuta
  `xattr -cr "/Applications/Looma Docs.app"`.
- **Linux (AppImage):** `chmod +x Looma*.AppImage && ./Looma*.AppImage`.

Hay más información, requisitos y comparativas en [getlooma.one/apps/docs](https://getlooma.one/apps/docs).

## Seguridad y privacidad

La seguridad se prueba en cada cambio, y los tests son una condición para publicar:

- **Lector `.docx` hostil:** pruebas contra bombas ZIP, XML anidado, archivos truncados y *fuzzing*.
- **Rutas de archivo y límites de tamaño** validados en el motor.
- **Sanitizador de HTML:** bloquea XSS, enlaces `javascript:` y estilos remotos.
- **Validación de comandos MCP** frente a inyección.
- **Auditoría estática:** política de contenido (CSP), capacidades de Tauri, secretos, `eval` y workflows.
- **Dependencias:** `pnpm audit` y `cargo audit` en cada pull request.
- **Edición portable verificada:** el paquete se comprueba para confirmar que no contiene código de IA ni MCP.

Looma Docs procesa tus documentos de forma local. Para informar de una vulnerabilidad, escribe a través de la sección
de [Security Advisories](https://github.com/Boxode/looma-docs/security/advisories/new) del repositorio, sin abrir un
issue público.

## Arquitectura

```text
┌────────────────────────────── Aplicación de escritorio (Tauri v2) ──────────────────────────────┐
│                                                                                                 │
│  Interfaz · React 19 + TypeScript + Tailwind CSS 4        Núcleo · Rust                         │
│  ───────────────────────────────────────────────          ─────────────────────────────         │
│  Cinta de opciones, lienzo del editor, vistas              Motor de documentos (OpenXML)         │
│  Estado con Zustand                                        Maquetación, tablas, fuentes          │
│  Exportación .docx y PDF                          ◄──►     Ortografía y sugerencias              │
│  Panel de IA y MCP                                         Sistema de archivos e impresión       │
│                                                            Cliente IA · MCP · IA local (opcional)│
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

| Capa | Tecnología |
| --- | --- |
| Shell de escritorio | Tauri v2 |
| Núcleo y motor de documentos | Rust |
| Interfaz | React 19, TypeScript, Tailwind CSS 4, Vite 8 |
| Estado | Zustand |
| Editor de lienzo | `@hufe921/canvas-editor` |
| Tests | Vitest (interfaz), `cargo test` (Rust) |

## Desarrollo

**Requisitos:** [Node.js](https://nodejs.org) 22, [pnpm](https://pnpm.io), la [toolchain de Rust](https://rustup.rs) y los
[requisitos de Tauri](https://v2.tauri.app/start/prerequisites/) de tu sistema.

```bash
pnpm install
pnpm desktop          # aplicación de escritorio en modo desarrollo
pnpm dev              # solo la interfaz, en el navegador
pnpm desktop:build    # instaladores de tu sistema operativo
```

### Pruebas

```bash
pnpm test             # Vitest: sanitizador HTML, ortografía, plantillas, ayuda y atajos, IA/MCP, auditoría estática
pnpm test:rust        # Rust: lector .docx hostil, rutas de archivo, comandos MCP, IA, ortografía
pnpm test:all         # tipos + Vitest + Rust
```

`.github/workflows/ci.yml` ejecuta todo esto en cada pull request. `release.yml` lo exige antes de compilar: si
algún test falla, no se compila ni se publica nada.

### Cuenta de Looma en desarrollo

Looma Docs usa la misma cuenta que la web (Supabase Auth). Los valores son **públicos**, los mismos de la web;
nunca uses la clave `service_role`.

1. Local: copia `.env.example` a `.env.local` y rellena `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. GitHub: *Settings → Secrets and variables → Actions → **Variables***: crea esas dos variables para que las
   compilaciones las incluyan.
3. Supabase → *Authentication → URL Configuration → Redirect URLs*: añade `http://127.0.0.1:*/callback`
   (el inicio con Google, GitHub o Microsoft vuelve a un puerto local temporal de la app).
4. Sin esas variables la app funciona igual, solo en modo local.

## Publicación de versiones

El flujo [`release.yml`](.github/workflows/release.yml) compila Windows, macOS (universal) y Linux, y las ediciones portables,
con GitHub Actions:

- **Cada push a `main`** publica un pre-release `build-N` (se conservan los 10 últimos). La web no se entera.
- **Una versión estable:** sube la versión en `src-tauri/tauri.conf.json`, `package.json` y `src-tauri/Cargo.toml`, y crea una
  etiqueta que sea exactamente `v` más esa versión:

  ```bash
  git tag v0.1.0
  git push origin v0.1.0
  ```

  Si la etiqueta no coincide con la versión de `tauri.conf.json`, el flujo se detiene antes de compilar.
- Al terminar una versión estable, el trabajo `notify-site` avisa al sitio web ([`Boxode/LoomaOne`](https://github.com/Boxode/LoomaOne)),
  que actualiza solo sus botones de descarga, tamaños, hashes y versión. Requiere el secreto `SITE_DISPATCH_TOKEN`.
- También se puede lanzar a mano desde *Actions → Compilar y publicar → Run workflow*.

Requisito único: en *Settings → Actions → General → Workflow permissions*, elige **Read and write permissions**.

### Firma de código (opcional)

Para firmar y notarizar, añade los secretos de Tauri (`APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`,
`APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`) y expónlos como variables de entorno en el paso
`tauri-action`.

## Licencia y marca

Looma Docs es software libre, publicado bajo la [**Licencia Apache 2.0**](LICENSE). Puedes usarlo, modificarlo y
distribuirlo, también con fines comerciales, conforme a sus términos. Consulta también [NOTICE](NOTICE).

Las marcas Looma, Looma One y Looma Docs, sus logotipos y su diseño visual son propiedad de Looma, y la licencia no concede
permiso para usarlas. Los diccionarios de ortografía incluyen sus propias licencias en [`public/dict`](public/dict).

---

<div align="center">

**Looma Docs** forma parte de [**Looma One**](https://getlooma.one), la suite de oficina con una memoria compartida.

<sub>© 2026 Looma · Licencia Apache 2.0 · Las marcas Looma son propiedad de Looma.</sub>

</div>

<details>
<summary><strong>English summary</strong></summary>

**Looma Docs** is a desktop word processor built with a native **Rust** document engine, a **React** interface and
**Tauri v2** (no Electron). It opens and saves Word-compatible `.docx` files, ships a bilingual (Spanish/English)
spell checker, and offers an optional AI assistant: bring your own API key (Gemini, Claude, OpenAI, Grok or any
OpenAI-compatible service such as Ollama), run a local model, or connect MCP servers. A **portable edition** is built
without any AI code.

- **License:** Apache 2.0 (open source).
- **Privacy:** documents are processed locally. They leave your device only if you configure an external AI provider or MCP server.
- **Platforms:** Windows 10/11, macOS 13.3+ (Apple Silicon and Intel), and 64-bit Linux.
- **Status:** version 0.1.0, an early release.
- **Download:** [Releases](https://github.com/Boxode/looma-docs/releases/latest) · [getlooma.one/apps/docs](https://getlooma.one/apps/docs)

</details>
