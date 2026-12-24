# Attribution

Looma Docs is released under the [Apache License 2.0](LICENSE). It bundles and depends on third-party work that keeps
its own license. This file lists the main pieces, with their authors and licenses. It does not replace the license
files that ship with each package.

## Spell-checking dictionaries (`public/dict`)

| Data | Source | License |
| --- | --- | --- |
| English (`en.aff`, `en.dic`) | Hunspell dictionary derived from [SCOWL](http://wordlist.sourceforge.net) by Kevin Atkinson | SCOWL license (permissive, includes BSD-style and public-domain parts). Full text in [`public/dict/LICENSE-en.txt`](public/dict/LICENSE-en.txt) |
| Spanish (`es.aff`, `es.dic`) | Spanish dictionary for LibreOffice/Apache OpenOffice (`es_ES`) | Triple license, at your choice: GPL 3 or later, LGPL 3 or later, or MPL 1.1 or later. Full text in [`public/dict/LICENSE-es.txt`](public/dict/LICENSE-es.txt) |
| `extra-words.txt` | Word list maintained in this repository | Apache License 2.0 |

The dictionaries are data files that the application reads at run time. They are not linked into the code.

## Online services (only on request, not in the portable edition)

| Service | Used for | Terms |
| --- | --- | --- |
| [Wikcionario](https://es.wiktionary.org) | Spanish synonyms | CC BY-SA 4.0; the source page is linked next to the results |
| [FreeDictionaryAPI.com](https://freedictionaryapi.com) (Wiktionary) | English synonyms | CC BY-SA 4.0; 1,000 requests per hour per IP; asks to be credited |
| A [LanguageTool](https://languagetool.org) server you configure | Spelling suggestions (off by default) | Depends on the server |

No Wiktionary text is stored in the repository or shipped with the application. The public LanguageTool API is blocked
because its terms do not allow automated requests. Wiktionary, Wikcionario, LanguageTool and FreeDictionaryAPI.com
belong to their owners; Looma is not affiliated with or endorsed by them.

## Fonts

| Font | Package | License |
| --- | --- | --- |
| Geist (variable) | `@fontsource-variable/geist` | SIL Open Font License 1.1 |
| JetBrains Mono (variable) | `@fontsource-variable/jetbrains-mono` | SIL Open Font License 1.1 |
| Instrument Serif | `@fontsource/instrument-serif` | SIL Open Font License 1.1 |

Fonts are served locally with the application. No third-party font CDN is used.

## Main libraries

| Library | License |
| --- | --- |
| [Tauri](https://tauri.app) (`@tauri-apps/api` and plugins) | Apache-2.0 OR MIT |
| [`@hufe921/canvas-editor`](https://github.com/Hufe921/canvas-editor) (canvas editor) | MIT |
| [`docx`](https://github.com/dolanmiu/docx) | MIT |
| [`docx-preview`](https://github.com/VolodymyrBaydalka/docxjs) | Apache-2.0 |
| [`jszip`](https://github.com/Stuk/jszip) | MIT OR GPL-3.0-or-later (used under the MIT option) |
| [`nspell`](https://github.com/wooorm/nspell) | MIT |
| [`@supabase/supabase-js`](https://github.com/supabase/supabase-js) | MIT |
| [React](https://react.dev) and React DOM | MIT |
| [Zustand](https://github.com/pmndrs/zustand) | MIT |
| `clsx`, `tailwind-merge`, `file-saver` | MIT |

Rust dependencies are declared in [`src-tauri/Cargo.toml`](src-tauri/Cargo.toml) and locked in `Cargo.lock`. Each crate
carries its own license. You can list them with `cargo install cargo-license && cargo license` from `src-tauri/`, and the
npm ones with `pnpm licenses list`.

## Sample content

The document templates and sample texts live in this repository and are covered by the Apache License 2.0, like the
rest of the code.

## Trademarks

The Looma, Looma One and Looma Docs names and logos are not covered by any of the licenses above. See
[TRADEMARKS.md](TRADEMARKS.md).
