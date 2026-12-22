# Contributing to Looma Docs

Thank you for your interest in improving Looma Docs. This guide explains how to report bugs, propose changes and submit
code. By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

> Issues and pull requests are written in **English**.

## Before you start

- **Security vulnerabilities:** do not open a public issue. Follow [SECURITY.md](SECURITY.md).
- **License:** Looma Docs is released under the [Apache License 2.0](LICENSE). Read
  [License of contributions](#license-of-contributions) before submitting code.
- **Large changes:** if you plan to touch the document engine, the main interface or the AI features, open an issue
  first to discuss it. This avoids work that we could not merge later.

## Reporting a bug

Open an [issue](https://github.com/Boxode/looma-docs/issues/new) with:

- What you expected to happen and what happened instead.
- The steps to reproduce it. If a file triggers it, attach a test file **without personal data**.
- The Looma Docs version (you can also see it in the installer's file name), operating system and edition (installed or
  portable).
- Screenshots or error messages, if any.

Search for an existing issue before opening a new one.

## Proposing an improvement

Open an issue that explains the problem you want to solve, not only the solution. Keep in mind that Looma Docs
processes documents locally by design: proposals that send content to external services without the user configuring
it will not be accepted.

## Setting up your environment

You need [Node.js](https://nodejs.org) 22, [pnpm](https://pnpm.io), the [Rust toolchain](https://rustup.rs) and the
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your operating system.

```bash
git clone https://github.com/Boxode/looma-docs.git
cd looma-docs
pnpm install
pnpm desktop        # desktop app in development mode
pnpm dev            # interface only, in the browser
```

To try signing in you need the Looma account variables. They are explained in the
[README](README.md#looma-account-in-development). Without them the app works in local mode.

## Workflow

1. Fork the repository and create a branch from `main` with a descriptive name, for example `fix/table-loses-borders`
   or `feat/keyboard-shortcut`.
2. Keep changes small and focused. One pull request, one purpose.
3. Add or update **tests** for what you change.
4. Run everything before submitting:

   ```bash
   pnpm test:all     # types + Vitest + Rust
   ```

5. Commit using [Conventional Commits](https://www.conventionalcommits.org/), as in the project history:

   ```text
   feat(editor): add the shortcut to insert section breaks
   fix(engine): stop nested tables from losing their borders
   docs(readme): clarify the macOS requirements
   ```

   Common types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`.

   Your commit messages become the release notes. `feat` and `fix` appear as *New features* and *Bug fixes*, `perf`,
   `docs` and security fixes (`fix(security): …`) get their own sections, and the rest is listed under *Maintenance*.
   Mark breaking changes with `!` or a `BREAKING CHANGE:` footer. Contributors, including `Co-authored-by` trailers,
   are credited automatically.
6. Open the pull request against `main`, explain **what** changes and **why**, and link the issue if there is one.
   Include screenshots if the interface changes.

CI runs the tests and the security audits on every pull request. **A pull request with failing tests cannot be merged.**

## Project guidelines

- **Code lives in its domain.** Follow the modules and import rules in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
  `tests/architecture.test.ts` checks them.
- **Interface text in both languages.** Every visible string is added in Spanish **and** English in
  `src/shared/i18n/translations.ts`. Do not hard-code text in components. Code, comments, tests, commit messages and
  documentation are written in English.
- **Security first.** Changes to the `.docx` reader, file paths, the HTML sanitizer, MCP command validation or the Tauri
  configuration (capabilities and CSP) need tests and are reviewed more carefully. Do not widen permissions or
  capabilities without justifying it in the pull request.
- **The portable edition contains no AI.** AI and MCP code is replaced by an inert module when building the portable
  edition (`vite.config.ts`, the `useAiMcpStore`, `AiMcpPanel` and `CopilotGhostText` modules). If you add AI code, keep
  it inside those modules or, in Rust, behind the `ai` feature. CI checks that the portable bundle does not contain it.
- **No telemetry or hidden data sending.** Nothing leaves the machine unless the user configures it.
- **No secrets in the repository.** API keys and tokens never go in code, tests or commits. The client's Supabase
  values are public; the `service_role` key must never be used here.
- **Dependencies:** add only what is needed and justify it in the pull request. They are audited with `pnpm audit` and
  `cargo audit`.
- **Test files:** sample documents must not contain personal information or third-party copyrighted material.

## License of contributions

Looma Docs is released under the [Apache License 2.0](LICENSE). As section 5 of that license states, **any contribution
you intentionally submit for inclusion in the project is licensed under the same Apache 2.0 terms**, with no additional
conditions, unless you explicitly state otherwise in writing.

By contributing you declare that you are the author of the contribution, or that you have the right to submit it under
that license. You keep the copyright of what you write. Do not submit third-party code, or code under an incompatible
license, without flagging it in the pull request.

The license does not grant permission to use the Looma, Looma One and Looma Docs trademarks (see [NOTICE](NOTICE)).

## Review

The maintainers review pull requests as soon as they can. They may ask for changes, suggest another approach or decline
a contribution that does not fit the direction of the project. That decision is not personal: we want to keep Looma Docs
small, fast and secure.

## Questions?

Open an issue with your question or write from [getlooma.one/contact](https://getlooma.one/contact).
