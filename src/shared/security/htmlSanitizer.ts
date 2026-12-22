/**
 * Saneado de HTML procedente de documentos no confiables (.docx renderizado) antes de
 * escribirlo en un iframe de impresión. Elimina todo lo que pueda ejecutar código o cargar
 * recursos remotos: <script>, <iframe>, <object>, <embed>, <link>, <meta>, <base>, <form>,
 * atributos on*, URLs javascript:/vbscript:/data:text/html y @import/url() remotos en estilos.
 */

const FORBIDDEN_TAGS = new Set([
  'script', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'link', 'meta', 'base',
  'form', 'input', 'button', 'textarea', 'select', 'audio', 'video', 'source', 'track', 'portal',
]);

const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction', 'poster', 'background', 'data', 'srcset']);

export function isSafeUrl(value: string): boolean {
  // Elimina caracteres de control y espacios que los navegadores ignoran dentro del esquema.
  // eslint-disable-next-line no-control-regex
  const v = value.replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, '').toLowerCase();
  if (v === '') return true;
  if (v.startsWith('#')) return true;
  if (v.startsWith('data:image/') && !v.startsWith('data:image/svg')) return true;
  if (v.startsWith('data:image/svg')) return true; // dentro de <img>/<image> el SVG no ejecuta scripts
  if (v.startsWith('blob:')) return true;
  if (v.startsWith('https://') || v.startsWith('http://') || v.startsWith('mailto:') || v.startsWith('tel:')) return true;
  // Rutas relativas sin esquema ("a/b.png", "/x"), pero nunca "javascript:" ni cualquier otro esquema.
  return !/^[a-z][a-z0-9+.-]*:/.test(v);
}

/** Quita @import, expression() y url() con esquemas peligrosos o remotos de un bloque CSS. */
export function sanitizeCss(css: string): string {
  return css
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/behavior\s*:[^;}]*/gi, '')
    .replace(/-moz-binding\s*:[^;}]*/gi, '')
    .replace(/url\(\s*(['"]?)\s*(?!data:image\/|#)([^)'"]*)\1\s*\)/gi, (m, _q, target: string) => {
      const t = target.trim().toLowerCase();
      return t === '' ? m : 'none';
    });
}

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    // Sin DOM no se puede garantizar el saneado: se devuelve texto escapado.
    return html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  const doc = new DOMParser().parseFromString(`<!DOCTYPE html><body>${html}`, 'text/html');
  const all = Array.from(doc.body.querySelectorAll('*'));
  for (const el of all) {
    const tag = el.tagName.toLowerCase();
    if (FORBIDDEN_TAGS.has(tag)) {
      el.remove();
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      } else if (URL_ATTRS.has(name) && !isSafeUrl(attr.value)) {
        el.removeAttribute(attr.name);
      } else if (name === 'style') {
        el.setAttribute(attr.name, sanitizeCss(attr.value));
      } else if (name === 'srcdoc') {
        el.removeAttribute(attr.name);
      }
    }
    if (tag === 'style') el.textContent = sanitizeCss(el.textContent ?? '');
  }
  return doc.body.innerHTML;
}
