import { describe, expect, it } from 'vitest';
import { parseSharedIdentity } from '@/modules/account/services/loomaOneAccount';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('identidad compartida por Looma One', () => {
  it('lee nombre, correo y foto', () => {
    const r = parseSharedIdentity(JSON.stringify({ signedIn: true, id: 'u1', email: 'ana@looma.one', name: 'Ana Pérez', provider: 'google', avatar: PNG }));
    expect(r).toEqual({ status: 'signed-in', user: { id: 'u1', email: 'ana@looma.one', name: 'Ana Pérez', provider: 'google', avatarUrl: PNG } });
  });

  it('distingue «sin sesión en Looma One» de «Looma One no está»', () => {
    expect(parseSharedIdentity('{"signedIn":false}')).toEqual({ status: 'signed-out' });
    expect(parseSharedIdentity(null)).toEqual({ status: 'unreachable' });
    expect(parseSharedIdentity('no es json')).toEqual({ status: 'unreachable' });
    expect(parseSharedIdentity('{"foo":1}')).toEqual({ status: 'unreachable' });
    expect(parseSharedIdentity('{"signedIn":true}')).toEqual({ status: 'unreachable' });
  });

  it('sólo acepta fotos incrustadas de imagen raster (nunca URLs ni SVG)', () => {
    const base = { signedIn: true, id: 'u1', email: 'a@b.c', name: 'A' };
    for (const avatar of ['https://evil.example/a.png', 'data:image/svg+xml;base64,PHN2Zz4=', 'javascript:alert(1)', 'data:text/html;base64,AA==']) {
      const r = parseSharedIdentity(JSON.stringify({ ...base, avatar }));
      expect(r.status === 'signed-in' && r.user.avatarUrl).toBeNull();
    }
  });

  it('usa el correo si no hay nombre y no admite ids vacíos', () => {
    const r = parseSharedIdentity('{"signedIn":true,"id":"u1","email":"ana@looma.one","name":""}');
    expect(r.status === 'signed-in' && r.user.name).toBe('ana');
    expect(parseSharedIdentity('{"signedIn":true,"id":"  ","email":"a@b.c"}')).toEqual({ status: 'unreachable' });
  });
});
