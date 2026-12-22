import { describe, it, expect, beforeEach, vi } from 'vitest';
import { deriveDisplayName } from '@/modules/account/services/displayName';

describe('deriveDisplayName', () => {
  it('prefers the full account name (the same one requested on the web)', () => {
    expect(deriveDisplayName({ email: 'a@b.com', user_metadata: { full_name: '  Ana  María  López ' } })).toBe('Ana María López');
  });
  it('uses the names provided by Google/GitHub/Microsoft', () => {
    expect(deriveDisplayName({ user_metadata: { name: 'Luis Pérez' } })).toBe('Luis Pérez');
    expect(deriveDisplayName({ user_metadata: { user_name: 'octocat' } })).toBe('octocat');
    expect(deriveDisplayName({ user_metadata: { preferred_username: 'lperez' } })).toBe('lperez');
  });
  it('falls back to the local part of the email when there is no name', () => {
    expect(deriveDisplayName({ email: 'maria.gomez@dominio.com', user_metadata: {} })).toBe('maria.gomez');
    expect(deriveDisplayName({ email: 'x@y.z' })).toBe('x');
  });
  it('strips control and directional characters and limits the length', () => {
    expect(deriveDisplayName({ user_metadata: { full_name: 'Ana\u202e\u0000 Ruiz\n' } })).toBe('Ana Ruiz');
    expect(deriveDisplayName({ user_metadata: { full_name: 'a'.repeat(500) } }).length).toBe(60);
  });
  it('odd inputs do not throw', () => {
    for (const u of [null, undefined, {}, { user_metadata: null }, { user_metadata: { full_name: 123 } }, { email: null }]) {
      expect(() => deriveDisplayName(u as never)).not.toThrow();
    }
    expect(deriveDisplayName(null)).toBe('');
    expect(deriveDisplayName({ user_metadata: { full_name: 123 } })).toBe('');
  });
});

describe('linking the user name to the account', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  async function load() {
    const [{ useDocumentStore }, acc] = await Promise.all([import('@/modules/document/store/useDocumentStore'), import('@/modules/account/store/useAccountStore')]);
    return { doc: useDocumentStore, acc };
  }
  const user = (name: string) => ({ id: 'u1', email: 'ana@looma.one', name, provider: 'email' });

  it('starts as «Usuario Local Looma» and can be changed by hand', async () => {
    const { doc } = await load();
    expect(doc.getState().authorName).toBe('Usuario Local Looma');
    doc.getState().setAuthorName('Pedro');
    expect(doc.getState().authorName).toBe('Pedro');
  });

  it('on sign-in the name becomes the account name', async () => {
    const { doc, acc } = await load();
    acc.syncAuthorWithAccount(user('Ana López'));
    expect(doc.getState().authorName).toBe('Ana López');
    expect(localStorage.getItem('looma_author_name')).toBe('Ana López');
  });

  it('on sign-out the previous local name comes back (the one the user chose)', async () => {
    const { doc, acc } = await load();
    doc.getState().setAuthorName('Pedro (local)');
    acc.syncAuthorWithAccount(user('Ana López'));
    expect(doc.getState().authorName).toBe('Ana López');
    acc.syncAuthorWithAccount(null);
    expect(doc.getState().authorName).toBe('Pedro (local)');
    expect(localStorage.getItem('looma_account_linked')).toBeNull();
  });

  it('re-syncing the same session does not overwrite the saved local name', async () => {
    const { doc, acc } = await load();
    doc.getState().setAuthorName('Pedro (local)');
    acc.syncAuthorWithAccount(user('Ana López'));
    acc.syncAuthorWithAccount(user('Ana López')); // e.g. when the token is refreshed
    acc.syncAuthorWithAccount(user('Ana L. López')); // the account changed its name
    expect(doc.getState().authorName).toBe('Ana L. López');
    acc.syncAuthorWithAccount(null);
    expect(doc.getState().authorName).toBe('Pedro (local)');
  });

  it('without a previous session, signing out does not change the local name', async () => {
    const { doc, acc } = await load();
    doc.getState().setAuthorName('Pedro');
    acc.syncAuthorWithAccount(null);
    expect(doc.getState().authorName).toBe('Pedro');
  });

  it('a build without Supabase configuration leaves the app in local mode', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    const { acc } = await load();
    expect(acc.useAccountStore.getState().configured).toBe(false);
    await acc.useAccountStore.getState().init(); // must neither throw nor create a client
    expect(acc.useAccountStore.getState().user).toBeNull();
  });
});
