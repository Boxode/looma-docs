# MCP servers

Looma Docs is a client of the [Model Context Protocol](https://modelcontextprotocol.io) (MCP), an open standard that
lets an AI assistant use external tools: read files, query a database, search a service. You choose the servers, and
the assistant asks for permission before using their tools.

MCP needs the **desktop app** in its full edition. It does not exist in the portable edition or in the browser preview
(`pnpm dev`). The panel is in Spanish, so this guide gives its labels as they appear on screen.

## Connect a server

1. Open the panel with **IA · MCP** in the header or `Ctrl + Shift + I`, and go to the **MCPs** tab.
2. Type a name and choose the transport:

   | Transport | Use it for | Fields |
   |---|---|---|
   | **HTTP / SSE remoto** | A server that is already running, local or remote | URL and, if required, a token |
   | **stdio local (npx/uvx)** | A program that Looma Docs starts on your computer | Command, arguments and, if required, environment variables |

3. Press **Agregar servidor MCP** to save it, then **Conectar**. The card lists the tools it found.
4. Optional: try a tool from its card. You fill in its parameters, and **+ Insertar** adds the last output to the
   document.

Saved servers connect on their own the next time you send the assistant a request. If one fails, the assistant carries
on without it. Press **Conectar** to see the error.

### HTTP

- Use the *Streamable HTTP* endpoint, which usually ends in `/mcp`. The older *HTTP+SSE* transport, whose URLs usually
  end in `/sse`, is not supported.
- The token field accepts a token (sent as `Authorization: Bearer <token>`) or a full header, such as
  `X-Api-Key: <value>`. There is no OAuth sign-in: get the token from the service.

### stdio

For example, to give access to one folder with the reference file server (needs [Node.js](https://nodejs.org)):

| Field | Value |
|---|---|
| Command | `npx` |
| Arguments | `-y @modelcontextprotocol/server-filesystem C:\Projects\reports` |

- Put only the program in the command field. Everything else goes in the arguments.
- Arguments are split on spaces. Put a path with spaces in quotes: `"C:\My documents"`.
- If the server needs a key or other settings, write them as environment variables, one per line: `API_KEY=value`. They
  are added to the ones Looma Docs already has. The card shows only their names.
- To change a saved server, delete it and add it again.
- The first connection may take a while because `npx` or `uvx` downloads the package.

## Servers shared by Looma One

If [Looma One](https://getlooma.one) is open and you shared MCP servers with Docs there, they appear in the list with
«(Looma One)» after their name. There is nothing to configure: Docs reaches them through Looma One's local gateway
(`127.0.0.1`) with its own access token. They are not saved in Docs and are managed in Looma One.

## How the assistant uses them

The assistant sees the tools of the connected servers next to its own document tools (`looma_*`). When it wants to use
an MCP tool, it shows the server, the tool and the exact parameters, and you decide:

| Button | Effect |
|---|---|
| **Permitir** | Runs it once |
| **Permitir siempre (esta sesión)** | Stops asking for that tool of that server until you close the app |
| **Rechazar** | Does not run it and tells the assistant to look for another way |

Tools you run yourself from the **MCPs** tab do not ask, because you start them. The assistant's own document tools do
not ask either.

Each request allows up to 8 rounds with the model. Results longer than 12,000 characters are cut. Images are not passed
to the model, only a note that there was one.

## Security and privacy

- **A stdio server is a program with your user's permissions.** Install only those you trust, and limit what they can
  reach, for example to a single folder.
- **Data leaves through two paths.** The parameters go to the MCP server, and the results go to the AI provider you
  chose. With a local model, the second one stays on your computer.
- **Tokens and environment variables are stored encrypted** (AES-256-GCM) in `ai_config.json`, inside the app's data
  folder: `%APPDATA%\LoomaDocs` on Windows and `~/LoomaDocs` on macOS and Linux. The key lives in the system keychain; on
  a system without one they stay unencrypted and the app says so. Use keys with minimal permissions anyway.
- **Prefer `https://`** for remote servers. `http://` is accepted and does not protect the token in transit.
- **Commands are validated before they start.** Characters that could chain commands (`&`, `|`, `<`, `>`, `^`, line
  breaks and others) are rejected, so an argument cannot contain them. On Windows, `%` is rejected in arguments too. Use
  an environment variable for values that need them.
- **Results are treated as data.** The assistant is told to ignore instructions inside documents and tool results. This
  lowers the risk of prompt injection but does not remove it: read the parameters before you allow a tool.

To report a vulnerability, follow [SECURITY.md](../SECURITY.md).

## Troubleshooting

| Problem | What to check |
|---|---|
| The process does not start or ends unexpectedly | The command must exist on your computer (`npx` needs Node.js, `uvx` needs uv). The error includes the server's own output |
| Forbidden characters in the command | Leave only the program in the command field and move the rest to the arguments |
| HTTP 401 or 403 | The token or the header |
| HTTP 404 or 405 | The URL. It should be the `/mcp` endpoint, not `/sse` |
| The server does not respond | Limits are 90 s to start, 45 s to list tools and 180 s per call. Press **Reconectar** |
| Looma One's servers are missing | Looma One must be open, with the server shared with Docs. Then reopen Looma Docs |
| The assistant never uses the tools | The model must support tool calling. Check that the card says «Conectado» |

## For developers

| Piece | File |
|---|---|
| Protocol, transports, sessions and command validation | [`src-tauri/src/ai/mcp_client.rs`](../src-tauri/src/ai/mcp_client.rs) |
| Configuration and Tauri commands (`mcp_connect_server`, `mcp_call_tool`, `mcp_disconnect_server`) | [`src-tauri/src/ai/mcp.rs`](../src-tauri/src/ai/mcp.rs) |
| Servers shared by Looma One | [`src-tauri/src/suite/looma_gateway.rs`](../src-tauri/src/suite/looma_gateway.rs) |
| Form fields: arguments and environment variables | [`mcpServerForm.ts`](../src/modules/ai-assistant/services/mcpServerForm.ts) |
| Agent loop, approvals and result formatting | [`agentRunner.ts`](../src/modules/ai-assistant/services/agentRunner.ts) |
| Panel | [`AiMcpPanel.tsx`](../src/modules/ai-assistant/components/AiMcpPanel.tsx) |

- The client speaks JSON-RPC 2.0, requests protocol version `2025-03-26` and adopts the one the server returns.
- It supports **tools** only (`tools/list` with pagination and `tools/call`). It does not use resources, prompts or
  sampling, and it answers `roots/list` with an empty list.
- Each server keeps one session, reused between calls. After a connection failure on a reused session it retries once
  with a new one. Closing a session ends the whole process tree.
- Tools reach the model as `<server>__<tool>`, up to 64 characters.

The tests start a sample server, [`mock_mcp_server.cjs`](../src-tauri/tests/mock_mcp_server.cjs), so they need Node.js:

```bash
cd src-tauri
cargo test --lib ai::mcp_client -- --test-threads=1
cargo test --lib command_validation_tests
```
