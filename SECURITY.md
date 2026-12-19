# Security policy

The security of Looma Docs is a priority. It processes personal and professional documents, so we take any
vulnerability seriously, whether it is in the file reader, the document engine, the AI and MCP integration, or the
account system.

## Supported versions

Looma Docs is at an early stage (0.x). Only vulnerabilities in the **latest stable release** published under
[Releases](https://github.com/Boxode/looma-docs/releases/latest) are fixed.

| Version | Security support |
| --- | --- |
| Latest stable release | Yes |
| Previous versions | No: update to the latest |
| `build-N` pre-releases | No: they are test builds |

## How to report a vulnerability

**Do not open a public issue.** Use GitHub's private reporting:

1. Go to the repository's **Security** tab.
2. Choose **Report a vulnerability**
   ([direct link](https://github.com/Boxode/looma-docs/security/advisories/new)).
3. Describe the problem with the details below.

If you cannot use GitHub, write through [getlooma.one/contact](https://getlooma.one/contact) saying only that you want
to report a security problem, **without including technical details**, and we will give you a private channel.

### What to include

- A clear description of the problem and its impact.
- The Looma Docs version, the operating system and the edition (installed or portable).
- The steps to reproduce it. If a file triggers it, attach a test file **without personal information**.
- Any suggested fix, if you have one.

## What you can expect

These are working targets, not contractual guarantees:

- **Acknowledgment** within about 7 days.
- **Initial assessment**, and an answer on whether we consider it a vulnerability, within about 14 days.
- **Fix and release** as soon as possible depending on severity. We will tell you before making it public.
- **Credit** in the release notes, if you wish.

We ask for **coordinated disclosure**: give us a reasonable amount of time to fix the issue before publishing the
details.

## Scope

**In scope** (examples):

- Code execution or memory corruption when opening a manipulated file (`.docx`, `.looma`, `.txt`).
- ZIP or XML bombs, or resource exhaustion when reading documents.
- Access to files outside what is allowed, or writing to unauthorized paths.
- Command injection through MCP server configuration.
- Leaks of API keys, session tokens or document content.
- Script execution (XSS) in the interface, or unwanted loading of remote resources.
- Flaws in the Looma account sign-in flow.
- Problems in the build and release workflows that would allow the installers to be tampered with.

**Out of scope:**

- Vulnerabilities in third-party services (AI providers, Supabase, GitHub) and in their own applications.
- Attacks that require physical access to the machine or an already compromised system.
- Operating system warnings for unsigned installers (SmartScreen, Gatekeeper). We know about them.
- Large-scale denial-of-service tests, social engineering or spam.
- Automated reports without a proof of concept or demonstrable impact.

## Good-faith research

If you research in good faith, within this scope and without accessing data that is not yours, we will not take legal
action against you for it. Use only your own accounts and files, and do not damage or expose other people's data.

## What we do

Every change runs a battery of security tests before it can be published: hostile `.docx` reader (ZIP bombs, nested
XML, fuzzing), path and MCP command validation, HTML sanitizer, static audit and dependency audit (`pnpm audit`,
`cargo audit`). Details are in the [README](README.md#security-and-privacy).
