# Privacidad en Looma Docs

Looma Docs no incluye telemetría ni analítica y no envía tus documentos a Looma. Estas son las ocasiones en que el
código de Looma Docs usa internet. El componente web del sistema que dibuja la app (WebView2 en Windows, WebKit en
macOS y Linux) y su instalación se rigen por las políticas de su fabricante.

## Sin que tengas que pedirlo

| Cuándo | A dónde | Qué se envía | Cómo evitarlo |
| --- | --- | --- | --- |
| Al abrir la app y periódicamente, para avisar de versiones nuevas | GitHub | Una consulta anónima; GitHub ve tu dirección IP | Archivo → Cuenta → desmarca «Avisarme cuando haya una versión nueva» |
| Si iniciaste sesión, para mantenerla | Supabase (cuentas Looma) | Tu sesión | Cierra sesión |
| Al abrir los modelos de IA local, para actualizar el catálogo (no en la portable) | GitHub | Una consulta anónima | No abras esa sección sin querer consultarlo |

## Solo cuando usas la función

| Función | A dónde | Qué se envía |
| --- | --- | --- |
| Cuenta Looma (opcional) | Supabase y, si lo eliges, Google | Correo, nombre y foto de tu cuenta |
| Asistente con IA en la nube | El proveedor que configures (Google, Anthropic, OpenAI, xAI u otro) | Tu petición, el texto del documento necesario y la memoria de ese documento |
| Sugerencias en gris (desactivadas en instalaciones nuevas) | El proveedor de IA activo | El texto cercano al cursor, cada vez que haces una pausa |
| Sugerencias ortográficas en línea (desactivadas) | El servidor LanguageTool que indiques | La palabra marcada y la anterior |
| Sinónimos | Wikcionario o FreeDictionaryAPI.com | La palabra buscada |
| Servidores MCP | Los que tú añadas | Lo que la IA les pida al usar sus herramientas |
| Instalar IA local | GitHub y Hugging Face | La descarga del motor y del modelo |
| Buscar una tipografía que falta, abrir enlaces | Google, Google Fonts o la web enlazada, en tu navegador | El nombre de la tipografía o la visita |

Cada servicio aplica su propia política de privacidad.

La edición **portable** no tiene IA, MCP, sinónimos ni sugerencias en línea. Sí conserva el aviso de versiones y la
cuenta opcional.

## Con IA local

Si usas un modelo local (el integrado, Looma One u Ollama en tu equipo), el modelo procesa tu texto en tu equipo. La
excepción son los servidores MCP que añadas: si alguno está en internet, puede recibir lo que la IA le pida. Cuando
Looma One no puede responder, Docs **nunca** pasa tu texto a un proveedor en la nube por su cuenta.

## Qué se guarda en tu equipo

Borradores de recuperación, diccionario personal, preferencias, memoria de edición e historial del asistente, y
documentos recientes (que se comparten con Looma One en el mismo equipo). Las claves API, las cabeceras y las
variables de entorno de MCP se guardan **cifradas** (AES-256-GCM) en `ai_config.json`; la clave para descifrarlas está en
el llavero del sistema. Si tu sistema no tiene llavero (algunas instalaciones de Linux), quedan sin cifrar y el panel
de modelos lo avisa. El cifrado protege el archivo si se copia; no protege frente a programas que se ejecuten con tu
usuario. La sesión de la cuenta Looma y el historial del asistente se guardan sin cifrar.
