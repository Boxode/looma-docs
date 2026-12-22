import React, { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAccountStore } from '../store/useAccountStore';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { openWeb } from '../services/accountService';
import { WEB_FORGOT_PASSWORD_URL, WEB_SIGNUP_URL } from '../config';
import type { AccountProvider } from '../services/displayName';
import { ArrowSquareOut, Eye } from '@/shared/icons';

const PROVIDERS: Array<{ id: AccountProvider; label: string }> = [
  { id: 'google', label: 'Google' },
  { id: 'github', label: 'GitHub' },
  { id: 'microsoft', label: 'Microsoft' },
];

const inputCls =
  'w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2F6BFF] focus:ring-1 focus:ring-[#2F6BFF]/40';
const btnCls =
  'h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#2F6BFF] text-xs font-semibold text-slate-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors';

/** Inicio de sesión con la cuenta de Looma (la misma de la web). El nombre de usuario pasa a ser el de la cuenta. */
export const LoomaAccountCard: React.FC<{ onSignedIn?: () => void }> = ({ onSignedIn }) => {
  const { configured, ready, user, loomaOne, busy, error, signInWithPassword, signInWithProvider, signOut, clearError } = useAccountStore();
  const en = useDocumentStore((s) => s.uiLanguage) === 'en';
  const t = (es: string, enText: string) => (en ? enText : es);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  if (!configured && !user && !loomaOne) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 leading-relaxed">
        <div className="font-semibold text-slate-800 mb-1">{t('Cuenta de Looma', 'Looma account')}</div>
        {t(
          'El inicio de sesión no está activado en esta compilación. Puedes usar Looma Docs normalmente con tu nombre de usuario local.',
          'Sign-in is not enabled in this build. You can use Looma Docs normally with your local user name.'
        )}
      </div>
    );
  }

  if (user) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          {user.avatarUrl && <img src={user.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />}
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              {user.shared ? t('Vinculada con Looma One', 'Linked with Looma One') : t('Sesión iniciada · Cuenta de Looma', 'Signed in · Looma account')}
            </div>
            <div className="text-sm font-bold text-slate-900 truncate mt-0.5">{user.name}</div>
            <div className="text-xs text-slate-600 truncate">{user.email}</div>
          </div>
          {!user.shared && (
            <button type="button" onClick={() => void signOut()} className={btnCls}>
              {t('Cerrar sesión', 'Sign out')}
            </button>
          )}
        </div>
        {user.shared && (
          <p className="text-[11px] text-slate-600 leading-relaxed">
            {t('Iniciaste sesión en Looma One y aquí ya estás vinculado: no hace falta iniciar sesión otra vez. Para cerrar sesión, hazlo en Looma One.', 'You signed in on Looma One and you are already linked here: no need to sign in again. To sign out, do it in Looma One.')}
          </p>
        )}
        <p className="text-[11px] text-slate-600 leading-relaxed">
          {t(
            'Tu nombre de usuario en Looma Docs es el de tu cuenta y se usa como autor de tus documentos. Al cerrar sesión volverás a tu nombre local.',
            'Your Looma Docs user name is your account name and is used as the author of your documents. When you sign out you go back to your local name.'
          )}
        </p>
      </div>
    );
  }

  // Con Looma One en el equipo no hay segundo inicio de sesión: se entra una sola vez, allí.
  if (loomaOne) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div>
          <div className="text-sm font-bold text-slate-900">{t('Inicia sesión en Looma One', 'Sign in on Looma One')}</div>
          <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
            {t(
              'Tu cuenta se inicia una sola vez, en Looma One, y esta app queda vinculada sola: tu nombre y tu foto aparecerán aquí sin escribir nada más.',
              'You sign in once, on Looma One, and this app links itself: your name and photo will show up here with nothing else to type.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void invoke('open_looma_one', { link: 'looma://open' }).catch(() => {})}
          className="w-full h-9 rounded-lg looma-docs-gradient text-white text-xs font-semibold cursor-pointer hover:brightness-110"
        >
          {t('Abrir Looma One', 'Open Looma One')}
        </button>
        <p className="text-[11px] text-slate-500">{t('Al volver a esta ventana se actualiza sola.', 'This window updates by itself when you come back.')}</p>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    if (await signInWithPassword(email, password)) {
      setPassword('');
      onSignedIn?.();
    }
  };
  const provider = async (p: AccountProvider) => {
    if (await signInWithProvider(p)) onSignedIn?.();
  };
  const disabled = busy !== null || !ready;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div>
        <div className="text-sm font-bold text-slate-900">{t('Inicia sesión con tu cuenta de Looma', 'Sign in with your Looma account')}</div>
        <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
          {t(
            'Es la misma cuenta de getlooma.one. Al iniciar sesión, tu nombre de usuario será el de tu cuenta. Si prefieres no tener cuenta, sigue usando tu nombre local.',
            'It is the same account as getlooma.one. When you sign in, your user name becomes your account name. If you prefer not to have an account, keep using your local name.'
          )}
        </p>
      </div>

      <form onSubmit={submit} className="space-y-2" autoComplete="on">
        <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => { clearError(); setEmail(e.target.value); }} placeholder={t('Correo electrónico', 'Email')} className={inputCls} maxLength={254} />
        <div className="relative">
          <input type={showPw ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => { clearError(); setPassword(e.target.value); }} placeholder={t('Contraseña', 'Password')} className={`${inputCls} pr-9`} maxLength={256} />
          <button type="button" onClick={() => setShowPw((v) => !v)} title={showPw ? t('Ocultar', 'Hide') : t('Mostrar', 'Show')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer">
            <Eye weight="duotone" className="w-4 h-4" />
          </button>
        </div>
        <button type="submit" disabled={disabled || !email.trim() || !password} className="w-full h-9 rounded-lg looma-docs-gradient text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:brightness-110">
          {busy === 'password' ? t('Entrando…', 'Signing in…') : t('Iniciar sesión', 'Sign in')}
        </button>
      </form>

      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        {t('o continúa con', 'or continue with')}
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {PROVIDERS.map((p) => (
          <button key={p.id} type="button" disabled={disabled} onClick={() => void provider(p.id)} className={btnCls}>
            {busy === p.id ? '…' : p.label}
          </button>
        ))}
      </div>
      {busy && busy !== 'password' && (
        <p className="text-[11px] text-slate-500">{t('Completa el inicio de sesión en tu navegador y vuelve aquí…', 'Finish signing in in your browser, then come back here…')}</p>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between text-[11px]">
        <button type="button" onClick={() => void openWeb(WEB_SIGNUP_URL)} className="inline-flex items-center gap-1 font-semibold text-[#2F6BFF] hover:underline cursor-pointer">
          {t('Crear una cuenta', 'Create an account')} <ArrowSquareOut weight="bold" className="w-3 h-3" />
        </button>
        <button type="button" onClick={() => void openWeb(WEB_FORGOT_PASSWORD_URL)} className="text-slate-500 hover:text-slate-800 hover:underline cursor-pointer">
          {t('¿Olvidaste tu contraseña?', 'Forgot your password?')}
        </button>
      </div>
    </div>
  );
};
