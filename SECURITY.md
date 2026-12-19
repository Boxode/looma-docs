# Política de seguridad

La seguridad de Looma Docs es una prioridad. Procesa documentos personales y profesionales, así que tomamos en serio
cualquier vulnerabilidad en el lector de archivos, el motor de documentos, la integración con IA y MCP, o el
sistema de cuentas.

## Versiones con soporte

Looma Docs está en una fase temprana (0.x). Solo se corrigen las vulnerabilidades de la **versión estable más
reciente** publicada en [Releases](https://github.com/Boxode/looma-docs/releases/latest).

| Versión | Soporte de seguridad |
| --- | --- |
| Última versión estable | Sí |
| Versiones anteriores | No: actualiza a la última |
| Pre-releases `build-N` | No: son compilaciones de prueba |

## Cómo informar de una vulnerabilidad

**No abras un issue público.** Usa el reporte privado de GitHub:

1. Entra a la pestaña **Security** del repositorio.
2. Elige **Report a vulnerability**
   ([enlace directo](https://github.com/Boxode/looma-docs/security/advisories/new)).
3. Describe el problema con los detalles de abajo.

Si no puedes usar GitHub, escribe a través de [getlooma.one/contact](https://getlooma.one/contact) indicando solo que
quieres informar de un problema de seguridad, **sin incluir los detalles técnicos**, y te indicaremos un canal privado.

### Qué incluir

- Una descripción clara del problema y su impacto.
- La versión de Looma Docs, el sistema operativo y la edición (instalada o portable).
- Los pasos para reproducirlo. Si lo provoca un archivo, adjunta uno de prueba **sin información personal**.
- Cualquier propuesta de corrección, si la tienes.

## Qué puedes esperar

Estos son objetivos de trabajo, no garantías contractuales:

- **Acuse de recibo** en unos 7 días.
- **Evaluación inicial** y respuesta sobre si lo consideramos una vulnerabilidad, en unos 14 días.
- **Corrección y publicación** lo antes posible según la gravedad. Te avisamos antes de hacerla pública.
- **Reconocimiento** en las notas de la versión, si lo deseas.

Pedimos una **divulgación coordinada**: danos un plazo razonable para corregir antes de publicar los detalles.

## Alcance

**Dentro del alcance** (ejemplos):

- Ejecución de código o corrupción de memoria al abrir un archivo (`.docx`, `.looma`, `.txt`) manipulado.
- Bombas ZIP o de XML, o agotamiento de recursos al leer documentos.
- Acceso a archivos fuera de lo permitido, o escritura en rutas no autorizadas.
- Inyección de comandos mediante la configuración de servidores MCP.
- Fuga de claves de API, tokens de sesión o contenido de documentos.
- Ejecución de scripts (XSS) en la interfaz, o carga de recursos remotos no deseados.
- Fallos en el flujo de inicio de sesión de la cuenta de Looma.
- Problemas en los flujos de compilación y publicación que permitan alterar los instaladores.

**Fuera del alcance:**

- Vulnerabilidades de servicios de terceros (proveedores de IA, Supabase, GitHub) y de sus propias aplicaciones.
- Ataques que requieren acceso físico al equipo o un sistema ya comprometido.
- Las advertencias del sistema operativo por instaladores sin firmar (SmartScreen, Gatekeeper). Las conocemos.
- Pruebas de denegación de servicio masivas, ingeniería social o *spam*.
- Informes automáticos sin una prueba de concepto ni impacto demostrable.

## Pruebas de buena fe

Si investigas con buena fe, dentro de este alcance y sin acceder a datos que no sean tuyos, no emprenderemos
acciones legales por ello. Usa solo tus propias cuentas y archivos, y no dañes ni expongas datos de otras personas.

## Qué hacemos nosotros

Cada cambio ejecuta una batería de pruebas de seguridad antes de poder publicarse: lector `.docx` hostil (bombas ZIP,
XML anidado, *fuzzing*), validación de rutas y de comandos MCP, sanitizador de HTML, auditoría estática y auditoría de
dependencias (`pnpm audit`, `cargo audit`). Los detalles están en el [README](README.md#seguridad-y-privacidad).
