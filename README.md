# Looma Docs

Procesador de textos de escritorio (Tauri v2 + React + Rust) con corrector bilingüe, fidelidad .docx e IA/MCP.

## Descargar

Los instaladores están en la pestaña **Releases** del repositorio (Windows, macOS Apple Silicon/Intel y Linux).

## Cómo se publican las versiones

El flujo `.github/workflows/release.yml` compila las 4 plataformas con GitHub Actions:

- **Cada push a `main`/`master`** publica una pre-release `build-N` (se conservan las 10 últimas).
- **Una versión estable:** sube la versión en `src-tauri/tauri.conf.json` (y `package.json`/`Cargo.toml`) y crea una etiqueta:

  ```bash
  git tag v1.0.0
  git push origin v1.0.0
  ```

- También se puede lanzar a mano desde **Actions → Compilar y publicar → Run workflow**.

Requisito único: en *Settings → Actions → General → Workflow permissions* elige **Read and write permissions**.

### Firma (opcional)

Sin certificados, Windows muestra SmartScreen y macOS pide «clic derecho → Abrir» (o `xattr -cr "/Applications/Looma Docs.app"`).
Para firmar, añade los secretos de Tauri (`APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_ID`,
`APPLE_PASSWORD`, `APPLE_TEAM_ID`) y expónlos en el paso `tauri-action` como variables de entorno.

## Tests y seguridad

```powershell
pnpm test          # Vitest: sanitizador HTML, sugerencias ortográficas, plantillas, ayuda/atajos, IA/MCP, auditoría estática
pnpm test:rust     # Rust: lector .docx hostil (bombas ZIP, XML anidado, fuzz), rutas de archivo, validación de comandos MCP, IA, ortografía
pnpm test:all      # tipos + Vitest + Rust
```

`.github/workflows/ci.yml` ejecuta todo esto (más `pnpm audit` y `cargo audit`) en cada pull request, y
`release.yml` lo exige antes de compilar: si algún test falla, no se compila ni se publica nada.

## Cuenta de Looma (inicio de sesión)

Looma Docs usa la misma cuenta que la web (getlooma.one, Supabase Auth). Al instalar, el usuario es **«Usuario Local Looma»**
y puede cambiarlo a mano. Si inicia sesión (correo/contraseña, Google, GitHub o Microsoft), su nombre de usuario pasa a ser el de la
cuenta y se usa como autor de los documentos; al cerrar sesión vuelve su nombre local.

Configuración (valores **públicos**, los mismos de la web; nunca la clave `service_role`):

1. Local: copia `.env.example` a `.env.local` y rellena `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. GitHub: Settings → Secrets and variables → Actions → **Variables**: crea esas dos variables para que las compilaciones las incluyan.
3. Supabase → Authentication → URL Configuration → *Redirect URLs*: añade `http://127.0.0.1:*/callback`
   (el inicio con Google/GitHub/Microsoft vuelve a un puerto local temporal de la app).
4. Sin esas variables la app funciona igual, solo en modo local.
