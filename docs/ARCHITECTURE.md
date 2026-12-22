# Architecture

Looma Docs follows a **Screaming Architecture**: folders are named after what the product does (spelling, tables,
templates, printing…), not after technical roles (components, services, stores). To change a feature, open its folder.

## Frontend (`src/`)

| Layer | Contains | May import |
|---|---|---|
| `app/` | Entry point, `App.tsx`, window shell (header, status bar, splash, close guard) and global styles | `modules`, `shared` |
| `modules/` | One folder per domain | `shared`, other modules |
| `shared/` | Domain-free pieces: icons, brand, base UI, notifications, texts, native bridge, sanitizer | only `shared` |

### Modules

| Module | Responsibility |
|---|---|
| `account` | Looma account: sign-in, shared identity from Looma One, display name |
| `ai-assistant` | AI panel, agent, MCP, local models, inline suggestions, and the inert stub for the portable edition |
| `backstage` | Start screen and *File* view (new, open, save as, print, info, options) |
| `document` | Document state (`useDocumentStore`), its types and the language hook |
| `drawing` | Ink, shapes, WordArt, ink to math and the *Draw* tab |
| `editor` | Editing canvases, ruler, context menu, outline, commands and shortcuts |
| `files` | Open, save, autosave, recovery, recent documents and `.docx` import/export |
| `fonts` | Font catalog, available fonts and the missing-fonts notice |
| `help` | Help center, interactive tour and the *Help* tab |
| `mail-merge` | Recipients and the *Mailings* tab |
| `page-setup` | Page setup dialog and the *Layout* tab |
| `printing` | PDF export/printing and printer properties |
| `ribbon` | Ribbon container and the tabs that do not belong to a single domain |
| `spelling` | Checker, dictionaries, suggestions and review panel |
| `tables` | Table design and layout tabs |
| `templates` | Template catalog, builders and thumbnails |
| `updates` | App version, update check and notice |

Inside a module, use only the folders it needs: `components/`, `services/`, `store/`, `hooks/`, plus `config.ts` or
`types.ts`.

### Rules

1. `shared` never imports from `modules` or `app`. If it needs to, the piece belongs to a module.
2. `modules` never import from `app`.
3. Use relative imports inside a module and `@/modules/<name>/…` between modules. Import the file itself: there are no
   global barrels (`@/store`, `@/ui`), which hid dependencies between domains.
4. A ribbon tab lives with its domain if it has one (tables, drawing, mail merge…). Otherwise it lives in `ribbon/tabs`.
5. The portable build replaces `useAiMcpStore`, `AiMcpPanel` and `CopilotGhostText` by path (`vite.config.ts`). If you
   move them, update the aliases; `scripts/check-portable-bundle.mjs` fails if AI code leaks into the bundle.

`tests/architecture.test.ts` checks rules 1 to 3 and the folder layout, also in CI.

## Native core (`src-tauri/src/`)

| Module | Responsibility |
|---|---|
| `account.rs` | OAuth return and allowed external URLs |
| `ai/` | Agent, providers and memory, MCP client, local models (`ai` feature only) |
| `documents/` | Files, editing session, rendering command, statistics |
| `engine/` | `.docx` engine: reader, model, layout, fonts, writer |
| `fonts.rs` | System fonts |
| `platform/` | Data folders (normal and portable) and the app window |
| `printing.rs` | System printers |
| `spelling/` | Checker, dictionaries and suggestions |
| `suite/` | Looma One: `looma://` links, shared files and local gateway |

`lib.rs` registers every command with its full path, so the list shows which domain owns each one.

## Assets

| Folder | Contents |
|---|---|
| `public/brand/apps/` | Logos of the Looma apps (`looma-docs.svg`, `looma-one.svg`…). Code takes them from `shared/brand/logos.ts` |
| `public/favicon/` | Page icons used by `index.html` |
| `public/dict/` | Spelling dictionaries, also embedded in the Rust binary |
| `docs/images/brand/` | Raster versions of the logo that the app does not use, so they are not shipped |
| `src-tauri/icons/` | Installer and operating system icons |
