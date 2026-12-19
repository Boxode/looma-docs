# Cómo contribuir a Looma Docs

Gracias por tu interés en mejorar Looma Docs. Esta guía explica cómo informar de errores, proponer cambios y enviar
código. Al participar aceptas el [Código de conducta](CODE_OF_CONDUCT.md).

> Las incidencias y los pull requests pueden estar en **español o inglés**.

## Antes de empezar

- **Vulnerabilidades de seguridad:** no abras un issue público. Sigue [SECURITY.md](SECURITY.md).
- **Licencia:** Looma Docs se publica bajo la [Licencia Apache 2.0](LICENSE). Lee la sección
  [Licencia de las contribuciones](#licencia-de-las-contribuciones) antes de enviar código.
- **Cambios grandes:** si vas a hacer algo que toque el motor de documentos, la interfaz principal o la IA, abre
  primero un issue para comentarlo. Evita trabajo que luego no podamos integrar.

## Informar de un error

Abre un [issue](https://github.com/Boxode/looma-docs/issues/new) con:

- Qué esperabas que pasara y qué pasó.
- Los pasos para reproducirlo. Si lo provoca un archivo, adjunta uno de prueba **sin datos personales**.
- Versión de Looma Docs (también la puedes ver en el nombre del instalador), sistema operativo y edición (instalada o
  portable).
- Capturas o mensajes de error, si los hay.

Antes de abrir uno, busca si ya existe un issue igual.

## Proponer una mejora

Abre un issue que explique el problema que quieres resolver, no solo la solución. Ten en cuenta que Looma Docs
procesa documentos de forma local por diseño: las propuestas que envíen contenido a servicios externos sin que la
persona lo configure no se aceptarán.

## Preparar el entorno

Necesitas [Node.js](https://nodejs.org) 22, [pnpm](https://pnpm.io), la [toolchain de Rust](https://rustup.rs) y los
[requisitos de Tauri](https://v2.tauri.app/start/prerequisites/) de tu sistema.

```bash
git clone https://github.com/Boxode/looma-docs.git
cd looma-docs
pnpm install
pnpm desktop        # aplicación de escritorio en modo desarrollo
pnpm dev            # solo la interfaz, en el navegador
```

Para probar el inicio de sesión necesitas las variables de la cuenta de Looma. Está explicado en el
[README](README.md#cuenta-de-looma-en-desarrollo). Sin ellas la app funciona en modo local.

## Flujo de trabajo

1. Haz un *fork* y crea una rama desde `main` con un nombre descriptivo, por ejemplo `fix/tabla-pierde-bordes` o
   `feat/atajo-de-teclado`.
2. Haz cambios pequeños y enfocados. Un pull request, un propósito.
3. Añade o actualiza **tests** para lo que cambies.
4. Ejecuta todo antes de enviar:

   ```bash
   pnpm test:all     # tipos + Vitest + Rust
   ```

5. Haz *commit* con mensajes en el formato de [Conventional Commits](https://www.conventionalcommits.org/), como en el
   historial del proyecto:

   ```text
   feat(editor): añade el atajo para insertar saltos de sección
   fix(engine): evita que las tablas anidadas pierdan los bordes
   docs(readme): aclara los requisitos de macOS
   ```

   Tipos habituales: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`.
6. Abre el pull request contra `main`, explica **qué** cambia y **por qué**, y enlaza el issue si existe.
   Incluye capturas si cambia la interfaz.

El CI ejecuta los tests y las auditorías de seguridad en cada pull request. **Un pull request con tests en rojo no se
puede integrar.**

## Criterios del proyecto

- **Texto de la interfaz en los dos idiomas.** Todo texto visible se añade en español **e** inglés en
  `src/i18n/translations.ts`. No se escriben textos fijos en los componentes.
- **Seguridad primero.** Los cambios en el lector `.docx`, las rutas de archivo, el sanitizador de HTML, la validación
  de comandos MCP o la configuración de Tauri (capacidades y CSP) necesitan tests y se revisan con más cuidado. No
  amplíes permisos o capacidades sin justificarlo en el pull request.
- **La edición portable no contiene IA.** El código de IA y MCP se sustituye por un módulo inerte al compilar la edición
  portable (`vite.config.ts`, módulos `useAiMcpStore`, `AiMcpPanel` y `CopilotGhostText`). Si añades código de IA,
  mantenlo dentro de esos módulos o, en Rust, detrás de la característica `ai`. El CI comprueba que el paquete
  portable no lo contenga.
- **Sin telemetría ni envío oculto de datos.** Nada sale del equipo sin que la persona lo configure.
- **Sin secretos en el repositorio.** Las claves de API y los tokens nunca van en el código, en los tests ni en los
  commits. Los valores de Supabase del cliente son públicos; la clave `service_role` jamás debe usarse aquí.
- **Dependencias:** añade solo las necesarias y justifícalas en el pull request. Se auditan con `pnpm audit` y
  `cargo audit`.
- **Archivos de prueba:** los documentos de ejemplo no deben contener información personal ni material con derechos
  de terceros.

## Licencia de las contribuciones

Looma Docs se publica bajo la [Licencia Apache 2.0](LICENSE). Como establece la sección 5 de esa licencia, **toda
contribución que envíes para incluirla en el proyecto se licencia bajo los mismos términos de Apache 2.0**, sin
condiciones adicionales, salvo que indiques lo contrario por escrito.

Al contribuir declaras que eres autor o autora de la contribución, o que tienes derecho a enviarla bajo esa licencia.
Conservas la titularidad de lo que escribes. No envíes código de terceros ni con otra licencia incompatible sin
avisarlo en el pull request.

La licencia no concede permiso para usar las marcas Looma, Looma One y Looma Docs (ver [NOTICE](NOTICE)).

## Revisión

Quienes mantienen el proyecto revisan los pull requests en cuanto pueden. Pueden pedir cambios, proponer otro
enfoque o rechazar una contribución que no encaje con la dirección del proyecto. Esa decisión no es personal: nos
interesa mantener Looma Docs pequeño, rápido y seguro.

## ¿Dudas?

Abre un issue con tu pregunta o escribe desde [getlooma.one/contact](https://getlooma.one/contact).
