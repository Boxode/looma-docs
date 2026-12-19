import { describe, it, expect } from 'vitest';
import { sanitizeHtml, sanitizeCss, isSafeUrl } from '@/services/security/htmlSanitizer';

describe('isSafeUrl', () => {
  it.each(['https://a.com', 'http://a.com/x?y=1', 'mailto:a@b.c', '#ancla', 'img/a.png', '/ruta', 'data:image/png;base64,AAAA', ''])('permite %s', (u) => {
    expect(isSafeUrl(u)).toBe(true);
  });
  it.each([
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'java\tscript:alert(1)', 'java\nscript:alert(1)',
    '\u0001javascript:alert(1)', 'vbscript:msgbox(1)', 'data:text/html,<script>alert(1)</script>', 'file:///etc/passwd', 'jav&#x61;script:x'.replace('&#x61;', '\u200ba'),
  ])('bloquea %j', (u) => {
    expect(isSafeUrl(u)).toBe(false);
  });
});

describe('sanitizeHtml', () => {
  const payloads = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<a href="javascript:alert(1)">x</a>',
    '<svg onload=alert(1)>',
    '<iframe src="https://evil.example"></iframe>',
    '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
    '<object data="x.swf"></object><embed src="x.swf">',
    '<form action="https://evil.example"><input name=x></form>',
    '<meta http-equiv="refresh" content="0;url=https://evil.example">',
    '<link rel="stylesheet" href="https://evil.example/x.css">',
    '<base href="https://evil.example/">',
    '<div style="background:url(https://evil.example/track.png)">x</div>',
    '<style>@import url(https://evil.example/x.css); p{color:red}</style>',
    '<div onclick="alert(1)" onmouseover="alert(2)">x</div>',
    '<a href="  jAvAsCrIpT:alert(1)">x</a>',
    '<video src=x onerror=alert(1)></video>',
    '<math><mtext></form><form><mglyph><style></math><img src onerror=alert(1)>',
  ];
  it.each(payloads)('neutraliza %s', (p) => {
    const out = sanitizeHtml(p).toLowerCase();
    expect(out).not.toMatch(/<script|onerror|onload|onclick|onmouseover|javascript:|<iframe|<object|<embed|<form|<meta|<link|<base|srcdoc|evil\.example/);
  });
  it('conserva el contenido legítimo', () => {
    const html = '<section class="looma-docx"><p style="color:red;font-size:12pt">Hola <b>mundo</b></p><img src="data:image/png;base64,AAAA"><a href="https://ok.com">enlace</a><table><tr><td>1</td></tr></table></section>';
    const out = sanitizeHtml(html);
    expect(out).toContain('Hola <b>mundo</b>');
    expect(out).toContain('https://ok.com');
    expect(out).toContain('data:image/png;base64,AAAA');
    expect(out).toContain('<table>');
    expect(out).toContain('color:red');
  });
  it('maneja vacío y entradas enormes sin colgarse', () => {
    expect(sanitizeHtml('')).toBe('');
    const big = '<p>x</p>'.repeat(20000);
    const t = Date.now();
    sanitizeHtml(big);
    expect(Date.now() - t).toBeLessThan(5000);
  });
});

describe('sanitizeCss', () => {
  it('quita @import, expression y url remotas', () => {
    const css = '@import url(https://evil.example/a.css); a{width:expression(alert(1));background:url(https://evil.example/x.png);behavior:url(x.htc);-moz-binding:url(x)}';
    const out = sanitizeCss(css);
    expect(out).not.toMatch(/@import|expression|evil\.example|behavior|binding/i);
  });
  it('conserva url de imágenes embebidas', () => {
    expect(sanitizeCss('a{background:url(data:image/png;base64,AAAA)}')).toContain('data:image/png');
  });
});
