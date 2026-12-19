import { describe, it, expect, beforeEach, vi } from 'vitest';
import { deriveDisplayName } from '@/services/account/displayName';

describe('deriveDisplayName', () => {
  it('prefiere el nombre completo de la cuenta (el mismo que se pide en la web)', () => {
    expect(deriveDisplayName({ email: 'a@b.com', user_metadata: { full_name: '  Ana  María  López ' } })).toBe('Ana María López');
  });
  it('usa los nombres que entregan Google/GitHub/Microsoft', () => {
    expect(deriveDisplayName({ user_metadata: { name: 'Luis Pérez' } })).toBe('Luis Pérez');
    expect(deriveDisplayName({ user_metadata: { user_name: 'octocat' } })).toBe('octocat');
    expect(deriveDisplayName({ user_metadata: { preferred_username: 'lperez' } })).toBe('lperez');
  });
  it('si no hay nombre usa la parte local del correo', () => {
    expect(deriveDisplayName({ email: 'maria.gomez@dominio.com', user_metadata: {} })).toBe('maria.gomez');
    expect(deriveDisplayName({ email: 'x@y.z' })).toBe('x');
  });
  it('limpia caracteres de control, direccionales y limita la longitud', () => {
    expect(deriveDisplayName({ user_metadata: { full_name: 'Ana\u202e\u0000 Ruiz\n' } })).toBe('Ana Ruiz');
    expect(deriveDisplayName({ user_metadata: { full_name: 'a'.repeat(500) } }).length).toBe(60);
  });
  it('entradas raras no lanzan', () => {
    for (const u of [null, undefined, {}, { user_metadata: null }, { user_metadata: { full_name: 123 } }, { email: null }]) {
      expect(() => deriveDisplayName(u as never)).not.toThrow();
    }
    expect(deriveDisplayName(null)).toBe('');
    expect(deriveDisplayName({ user_metadata: { full_name: 123 } })).toBe('');
  });
});

describe('vinculación del nombre de usuario con la cuenta', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  async function load() {
    const [{ useDocumentStore }, acc] = await Promise.all([import('@/store/useDocumentStore'), import('@/store/useAccountStore')]);
    return { doc: useDocumentStore, acc };
  }
  const user = (name: string) => ({ id: 'u1', email: 'ana@looma.one', name, provider: 'email' });

  it('empieza como «Usuario Local Looma» y se puede cambiar a mano', async () => {
    const { doc } = await load();
    expect(doc.getState().authorName).toBe('Usuario Local Looma');
    doc.getState().setAuthorName('Pedro');
    expect(doc.getState().authorName).toBe('Pedro');
  });

  it('al iniciar sesión el nombre pasa a ser el de la cuenta', async () => {
    const { doc, acc } = await load();
    acc.syncAuthorWithAccount(user('Ana López'));
    expect(doc.getState().authorName).toBe('Ana López');
    expect(localStorage.getItem('looma_author_name')).toBe('Ana López');
  });

  it('al cerrar sesión vuelve el nombre local anterior (el que el usuario eligió)', async () => {
    const { doc, acc } = await load();
    doc.getState().setAuthorName('Pedro (local)');
    acc.syncAuthorWithAccount(user('Ana López'));
    expect(doc.getState().authorName).toBe('Ana López');
    acc.syncAuthorWithAccount(null);
    expect(doc.getState().authorName).toBe('Pedro (local)');
    expect(localStorage.getItem('looma_account_linked')).toBeNull();
  });

  it('volver a sincronizar la misma sesión no pisa el nombre local guardado', async () => {
    const { doc, acc } = await load();
    doc.getState().setAuthorName('Pedro (local)');
    acc.syncAuthorWithAccount(user('Ana López'));
    acc.syncAuthorWithAccount(user('Ana López')); // p. ej. al refrescarse el token
    acc.syncAuthorWithAccount(user('Ana L. López')); // la cuenta cambió de nombre
    expect(doc.getState().authorName).toBe('Ana L. López');
    acc.syncAuthorWithAccount(null);
    expect(doc.getState().authorName).toBe('Pedro (local)');
  });

  it('sin sesión previa, «cerrar sesión» no altera el nombre local', async () => {
    const { doc, acc } = await load();
    doc.getState().setAuthorName('Pedro');
    acc.syncAuthorWithAccount(null);
    expect(doc.getState().authorName).toBe('Pedro');
  });

  it('la compilación sin configuración de Supabase deja la app en modo local', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    const { acc } = await load();
    expect(acc.useAccountStore.getState().configured).toBe(false);
    await acc.useAccountStore.getState().init(); // no debe lanzar ni crear cliente
    expect(acc.useAccountStore.getState().user).toBeNull();
  });
});
