<div align="center">

<img src="public/brand/apps/looma-docs.svg" alt="Looma Docs" width="96" height="96" />

# Looma Docs

**The open-source desktop word processor for people who write seriously.**<br />
Native Rust engine, `.docx` fidelity, bilingual spell checking, and an AI assistant that only does what you tell it to.

[![Latest release](https://img.shields.io/github/v/release/Boxode/looma-docs?display_name=tag&sort=semver&label=release&color=2F6BFF)](https://github.com/Boxode/looma-docs/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/Boxode/looma-docs/release.yml?label=build)](https://github.com/Boxode/looma-docs/actions/workflows/release.yml)
[![Tests and security](https://img.shields.io/github/actions/workflow/status/Boxode/looma-docs/ci.yml?label=tests%20and%20security)](https://github.com/Boxode/looma-docs/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache%202.0-D22128)](LICENSE)
![Platforms](https://img.shields.io/badge/platforms-Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-1f2937)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-native%20engine-000000?logo=rust&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)

[Download](https://github.com/Boxode/looma-docs/releases/latest) ·
[Website](https://getlooma.one/apps/docs) ·
[Report an issue](https://github.com/Boxode/looma-docs/issues)

<p align="center">
  <img src="docs/images/editor-dark.png" alt="Looma Docs editing an executive report: ribbon with Home tab, ruler, a letter-size page with a title block, a table and a callout, and the status bar showing page, word count and spelling." width="100%" />
  <br />
  <sub><b>A familiar ribbon, a real page.</b> The Executive Report template, in the default dark theme. Screenshots show the Spanish interface.</sub>
</p>

</div>

---

> **Project status:** version **0.1.2**. This is an early release: the foundation works and is tested
> automatically, but it is not a stable version yet. Use it knowing that things will change and bugs remain to be fixed.

## A tour

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/home.png" alt="Start screen with a greeting, a row of document templates (blank document, welcome tour, executive report, letterhead, meeting minutes, résumé) and an empty recent-documents list." width="100%" />
      <p align="center"><sub><b>Start.</b> Templates, recent and pinned documents, and one click to open a file from your computer.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/editor-light.png" alt="The same executive report on the Constellation theme, with a white page on a blue workspace." width="100%" />
      <p align="center"><sub><b>Themes.</b> Four interface themes. Shown here: Constellation, with a white page.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/insert.png" alt="Insert tab of the ribbon with cover page, blank page, page break, tables, images, shapes, icons, SmartArt, charts, links, bookmarks, cross references, comments, headers and footers, page numbers, text box, equations and symbols." width="100%" />
      <p align="center"><sub><b>Everything in its usual place.</b> If you know a classic word processor, you already know where things are.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/review.png" alt="Review tab of the ribbon with spelling, word count, read aloud, comments, track changes and language." width="100%" />
      <p align="center"><sub><b>Review.</b> Bilingual spell checking, comments, track changes, read aloud and word count.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/ai-models.png" alt="AI panel, Models tab, with Copilot-style suggestions toggle and provider cards for Google Gemini, Anthropic Claude, OpenAI, xAI Grok and a custom Ollama endpoint, each with an API key field and a test-connection button." width="100%" />
      <p align="center"><sub><b>Your keys, your provider.</b> Gemini, Claude, OpenAI, Grok, or any OpenAI-compatible endpoint such as Ollama.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/ai-mcp.png" alt="AI panel, MCPs tab, with a form to connect a Model Context Protocol server over remote HTTP/SSE or local stdio." width="100%" />
      <p align="center"><sub><b>MCP built in.</b> Connect Model Context Protocol servers over HTTP or stdio and let the assistant use their tools.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/ai-assistant.png" alt="AI panel, Assistant tab, showing per-document memory with a goal and tone field, and buttons to suggest, improve coherence, continue the text and summarize the document." width="100%" />
      <p align="center"><sub><b>Per-document memory.</b> Give the assistant a goal and a tone once; it remembers them for that document only.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/command-palette.png" alt="Command palette opened with Ctrl+K, listing commands such as save as .docx, export a precision PDF, spelling and style checker, hide the ruler and switch the theme." width="100%" />
      <p align="center"><sub><b>Command palette.</b> <kbd>Ctrl</kbd>+<kbd>K</kbd> finds any command by name, with its shortcut.</sub></p>
    </td>
  </tr>
</table>

## Why Looma Docs

- **Familiar.** A full ribbon (Home, Insert, Draw, Design, Layout, References, Mailings, Review, View, Help), styles
  gallery, ruler, and the shortcuts you already know.
- **Your files.** Opens and saves `.docx` through its own OpenXML engine, keeps a native `.looma` format, reads `.txt`,
  and exports or prints to PDF.
- **Private by default.** Documents are processed on your machine. They only leave it if you configure an external AI
  provider or an MCP server.
- **AI you control.** Bring your own key, run a local model, or use none. The **portable edition does not even
  contain the AI code**.
- **Light.** A Rust core inside a Tauri v2 shell. No bundled Chromium, no Electron.
- **Open.** Apache License 2.0, with security tests that gate every release.
- **Cross-platform.** Windows, macOS (Apple Silicon and Intel) and Linux.

### How it compares

| | Looma Docs | Microsoft Word | LibreOffice Writer | Google Docs |
| --- | :-: | :-: | :-: | :-: |
| Free to use | ✅ | ⚠️ paid desktop app, free web version | ✅ | ✅ with a Google account |
| Open source | ✅ Apache 2.0 | ❌ | ✅ | ❌ |
| Runs as a desktop app on Windows, macOS **and** Linux | ✅ | ❌ no Linux | ✅ | ❌ browser |
| Works fully offline | ✅ | ✅ | ✅ | ⚠️ needs setup |
| Opens and saves `.docx` | ✅ | ✅ | ✅ | ✅ import and export |
| AI assistant with **your own API key** | ✅ | ❌ | ❌ | ❌ |
| Local AI models, no cloud | ✅ Windows for now | ❌ | ❌ | ❌ |
| MCP servers as assistant tools | ✅ | ❌ | ❌ | ❌ |
| Edition with **no AI code at all** | ✅ portable | ❌ | n/a | ❌ |
| Per-document AI memory | ✅ | ❌ | ❌ | ❌ |

<sub>This is a high-level comparison of default installations, written in good faith. Products change, so check each
one for current details. "Not built in" is not a criticism: those products simply make different choices.</sub>

## What's included

### Document editing

- Editor with a full **ribbon**, plus contextual tabs for tables.
- **Formats:** opens and saves `.docx` (compatible with Microsoft Word), the native `.looma` format and plain `.txt`.
  Exports and prints to **PDF**.
- **Rust document engine:** OpenXML reading and writing, layout and tables, using the system's font metrics.
- **15 templates** in Spanish and English.
- **Command palette** (<kbd>Ctrl</kbd>+<kbd>K</kbd>), focus mode and a built-in Help Center with tutorials and shortcuts.
- Interface in **Spanish and English**.

### Spell checking

- **Bilingual (Spanish and English)** checker with suggestions, based on Hunspell dictionaries.
- **Synonyms** from Wiktionary (CC BY-SA 4.0; English through [FreeDictionaryAPI.com](https://freedictionaryapi.com)).
  Needs internet; not in the portable edition.
- **Optional online suggestions** from a LanguageTool-compatible server (not in the portable edition). The internal
  dictionary is the fallback.
- Personal dictionary, stored on your machine.

### Artificial intelligence and MCP (optional)

| Capability | Details |
| --- | --- |
| **Bring your own key (BYOK)** | Google Gemini, Anthropic Claude, OpenAI, xAI Grok, or any service compatible with the OpenAI API (including Ollama). Keys are configured on your machine. |
| **Copilot-style suggestions** | Gray ghost text as you type: <kbd>Tab</kbd> accepts, <kbd>Esc</kbd> dismisses. Off on new installs; you turn it on. |
| **Local AI** | Local engine with downloadable models, to work without sending text to any service. Memory requirements depend on the chosen model. **For now it is only available on Windows**; on macOS and Linux use your own key or a compatible local service such as Ollama. |
| **MCP** | Connect Model Context Protocol servers over **HTTP** or **stdio** to give the assistant tools. Commands are validated before they run. See the [MCP guide](docs/MCP.md). |
| **No AI** | The **portable edition** is built without the `ai` feature: that code does not exist in the executable. |

AI, MCP servers and third-party keys need an internet connection unless you use a local model. Writing, editing,
spell checking and saving work offline. Online spelling suggestions are optional and off by default.

### Looma account (optional)

Sign in with the same account as the website (email and password, Google, GitHub or Microsoft) to sign your documents
with your name. Without an account the app works the same in local mode.

## Downloads

Installers are published under [**Releases**](https://github.com/Boxode/looma-docs/releases/latest).

| System | File | Requirement |
| --- | --- | --- |
| **Windows** | `*-setup.exe` (recommended) or `*.msi` | Windows 10 or 11 (64-bit) |
| **macOS** | `*_universal.dmg` (Apple Silicon and Intel) | macOS 13.3 or later |
| **Linux** | `*.AppImage`, `*.deb` or `*.rpm` | 64-bit Linux |
| **Portable** (no install, no AI) | `Looma-Docs-portable-*` | Windows `.zip`, Linux AppImage, macOS `.zip` |

**About code signing.** This version is not signed with commercial certificates yet:

- **Windows:** SmartScreen may show a warning. Choose *More info → Run anyway*.
- **macOS:** if it says the app is damaged or from an unidentified developer, right-click → *Open*, or run
  `xattr -cr "/Applications/Looma Docs.app"`.
- **Linux (AppImage):** `chmod +x Looma*.AppImage && ./Looma*.AppImage`.

More information, requirements and comparisons at [getlooma.one/apps/docs](https://getlooma.one/apps/docs).

## Security and privacy

Security is tested on every change, and the tests are a condition for publishing:

- **Hostile `.docx` reader:** tests against ZIP bombs, nested XML, truncated files and fuzzing.
- **File paths and size limits** validated in the engine.
- **HTML sanitizer:** blocks XSS, `javascript:` links and remote styles.
- **MCP command validation** against injection.
- **Static audit:** content security policy (CSP), Tauri capabilities, secrets, `eval` and workflows.
- **Dependencies:** `pnpm audit` and `cargo audit` on every pull request.
- **Verified portable edition:** the bundle is checked to confirm it contains no AI or MCP code.

Looma Docs processes your documents locally. To report a vulnerability, use the repository's
[Security Advisories](https://github.com/Boxode/looma-docs/security/advisories/new) instead of opening a public issue.
See [SECURITY.md](SECURITY.md).

## Architecture

```text
┌────────────────────────────── Desktop application (Tauri v2) ───────────────────────────────────┐
│                                                                                                 │
│  Interface · React 19 + TypeScript + Tailwind CSS 4       Core · Rust                           │
│  ───────────────────────────────────────────────          ─────────────────────────────         │
│  Ribbon, canvas editor, views                              Document engine (OpenXML)             │
│  State with Zustand                                        Layout, tables, fonts                 │
│  .docx and PDF export                             ◄──►     Spell checking and suggestions        │
│  AI and MCP panel                                          File system and printing              │
│                                                            AI client · MCP · local AI (optional) │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

| Layer | Technology |
| --- | --- |
| Desktop shell | Tauri v2 |
| Core and document engine | Rust |
| Interface | React 19, TypeScript, Tailwind CSS 4, Vite 8 |
| State | Zustand |
| Canvas editor | `@hufe921/canvas-editor` |
| Tests | Vitest (interface), `cargo test` (Rust) |

## Status and known gaps

Looma Docs is in **early release (0.1.2)**. Being upfront about what is not done yet:

- The English interface is **not fully translated yet**: some ribbon commands and the AI panel still appear in Spanish.
- The **local AI engine is Windows-only**. macOS and Linux can use their own key or Ollama.
- **Installers are not code-signed yet** (see the signing notes above).
- It has not reached 1.0, so file-format details and settings may still change.

Bug reports and contributions on any of these are very welcome.

## Development

**Requirements:** [Node.js](https://nodejs.org) 22, [pnpm](https://pnpm.io), the [Rust toolchain](https://rustup.rs) and
the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your operating system.

```bash
pnpm install
pnpm desktop          # desktop app in development mode
pnpm dev              # interface only, in the browser
pnpm desktop:build    # installers for your operating system
```

The screenshots in this README were captured from the app's own interface (`pnpm dev`, in a browser), with a sample
author name and no personal data.

### Project structure

The code is organized by domain (`src/modules/spelling`, `src/modules/tables`, `src-tauri/src/documents`…). See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the modules and the rules between them.

### Tests

```bash
pnpm test             # Vitest: HTML sanitizer, spell checking, templates, help and shortcuts, AI/MCP, static audit
pnpm test:rust        # Rust: hostile .docx reader, file paths, MCP commands, AI, spell checking
pnpm test:all         # types + Vitest + Rust
```

`.github/workflows/ci.yml` runs all of this on every pull request. `release.yml` requires it before building: if any
test fails, nothing is built or published.

### Looma account in development

Looma Docs uses the same account as the website (Supabase Auth). The values are **public**, the same ones the website
uses; never use the `service_role` key.

1. Locally: copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. GitHub: *Settings → Secrets and variables → Actions → **Variables***: create those two variables so builds include
   them.
3. Supabase → *Authentication → URL Configuration → Redirect URLs*: add `http://127.0.0.1:*/callback`
   (signing in with Google, GitHub or Microsoft returns to a temporary local port of the app).
4. Without those variables the app works the same, only in local mode.

## Publishing releases

The [`release.yml`](.github/workflows/release.yml) workflow builds Windows, macOS (universal) and Linux, plus the
portable editions, with GitHub Actions:

- **Releasing is just bumping the version.** Set the same new version in `src-tauri/tauri.conf.json`, `package.json`
  and `src-tauri/Cargo.toml`, and push to `main`. If no `v<version>` tag exists yet, that build is a **stable release**:
  the tag is created automatically, the release is published and the website is notified. If the three files do not
  agree on the version, the workflow stops before building.
- **Every other push to `main`** publishes a `build-N` pre-release (the latest 10 are kept). The website is not notified.
- **Do not create version tags by hand**: the workflow creates them. A local tag with the same name as the one it
  creates makes Git stop with `would clobber existing tag`. To let GitHub's tags always win in your clone, run once:
  `git config --add remote.origin.fetch '+refs/tags/*:refs/tags/*'`. Pushing a `v*` tag yourself still works, but it
  must be exactly `v` plus the version in `tauri.conf.json`.
- When a stable release finishes, the `notify-site` job notifies the website ([`Boxode/looma-website`](https://github.com/Boxode/looma-website)),
  which updates its download buttons, sizes, hashes and version on its own. It requires the `SITE_DISPATCH_TOKEN` secret.
- It can also be launched manually from *Actions → Build and release → Run workflow*.

Pushes that only change Markdown files, `docs/` or `.gitignore` do not trigger a build.

### Release notes

The notes of every release are written automatically from your commits by
[`scripts/release-notes.mjs`](scripts/release-notes.mjs). They group the changes into *New features*, *Bug fixes*,
*Security*, *Performance* and *Documentation* (build, CI, tests and refactors are folded into a collapsed *Maintenance*
block), link every commit and pull request, credit the people who contributed (including `Co-authored-by` trailers,
with a welcome to first-time contributors), and add the download table and a full-changelog link. Pre-release builds
list everything since the last stable release.

- **Write good commit messages: they are the changelog.** Use
  [Conventional Commits](https://www.conventionalcommits.org/), for example `feat(editor): add section breaks` or
  `fix(engine): keep table borders`. Add `!` (`feat!: …`) or a `BREAKING CHANGE:` footer to announce a breaking change.
- **Add a hand-written introduction** to a release by creating `.github/release-notes/<tag>.md` (for example
  `v0.2.0.md`) before releasing. Its text goes at the top. See [`v0.1.0.md`](.github/release-notes/v0.1.0.md).

One-time requirement: in *Settings → Actions → General → Workflow permissions*, choose **Read and write permissions**.

### Code signing (optional)

To sign and notarize, add the Tauri secrets (`APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`,
`APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`) and expose them as environment variables in
the `tauri-action` step.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first.

## Privacy

No telemetry, no analytics, and your documents are never sent to Looma. By itself the app only checks GitHub for new
versions (you can turn that off) and keeps your session if you signed in. Cloud AI, online spelling suggestions,
synonyms, MCP servers and model downloads use the network only when you use them. A local model keeps your text on
your computer. Every connection is listed in [PRIVACY.md](PRIVACY.md).

## Mission, vision and values

Looma builds completely transparent tools that run on your computer, with local AI and no data collection. Read
[ABOUT.md](ABOUT.md).

## License and credits

Looma Docs is open source, released under the [**Apache License 2.0**](LICENSE). You may use, modify and distribute it,
including for commercial purposes, under its terms.

Copyright 2026 Looma and the Looma Docs contributors. Required notices are in [NOTICE](NOTICE).

- **Third-party work.** Bundled fonts, spell-checking dictionaries and main libraries keep their own licenses. Each one
  is listed with its author and license in [ATTRIBUTION.md](ATTRIBUTION.md).
- **Trademarks.** The names Looma, Looma One and Looma Docs and their logos are trademarks of Looma and are **not**
  covered by the license. They may be used unmodified as part of this repository and Looma Docs. Forks and modified
  versions must remove them. See [TRADEMARKS.md](TRADEMARKS.md).

---

<div align="center">

**Looma Docs** is part of [**Looma One**](https://getlooma.one), the office suite with a shared memory.

<sub>© 2026 Looma and the Looma Docs contributors · Apache License 2.0 · The Looma trademarks are the property of Looma.</sub>

</div>
