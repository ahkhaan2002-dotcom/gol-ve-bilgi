import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useI18n } from '@/i18n/I18nContext';

type AuthMode = 'login' | 'register' | 'forgot';

export function AuthPage() {
  const { signIn, signUp, resetPassword, isConfigured } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const { error } = await signIn(email, password);
        if (error) setErrorMsg(error);
        else navigate('/');
      } else if (mode === 'register') {
        const { error } = await signUp(email, password, username);
        if (error) setErrorMsg(error);
        else setStatusMsg('Check your email to confirm your account.');
      } else {
        const { error } = await resetPassword(email);
        if (error) setErrorMsg(error);
        else setStatusMsg('Password reset link sent if the email exists.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto my-12 max-w-md px-4">
      <div className="rounded-2xl border border-white/10 bg-pitch-900 p-7 shadow-xl">
        <h1 className="font-display text-2xl font-extrabold text-white">
          {mode === 'login' ? t.auth.loginTitle : mode === 'register' ? t.auth.registerTitle : t.auth.forgotTitle}
        </h1>

        {!isConfigured && (
          <p className="mt-3 rounded-xl border border-brand-gold/40 bg-brand-gold/10 p-3 text-xs text-amber-200">
            {t.auth.supabaseMissing}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">{t.auth.username}</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={32}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white focus:border-neon focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">{t.auth.email}</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white focus:border-neon focus:outline-none"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">{t.auth.password}</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white focus:border-neon focus:outline-none"
              />
            </div>
          )}

          {errorMsg && <p className="rounded-lg bg-brand-red/15 p-2.5 text-xs text-rose-300">{errorMsg}</p>}
          {statusMsg && <p className="rounded-lg bg-neon/15 p-2.5 text-xs text-neon">{statusMsg}</p>}

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full rounded-xl bg-neon py-3 text-sm font-extrabold text-pitch-950 transition hover:bg-neon-glow disabled:cursor-not-allowed disabled:opacity-50"
          >
            {mode === 'login' ? t.auth.submitLogin : mode === 'register' ? t.auth.submitRegister : t.auth.submitForgot}
          </button>
        </form>

        <div className="mt-5 flex flex-col gap-2 text-center text-xs text-slate-400">
          {mode !== 'register' ? (
            <button type="button" onClick={() => setMode('register')} className="hover:text-neon">
              {t.auth.switchToRegister}
            </button>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="hover:text-neon">
              {t.auth.switchToLogin}
            </button>
          )}
          {mode !== 'forgot' && (
            <button type="button" onClick={() => setMode('forgot')} className="hover:text-white">
              {t.auth.forgotLink}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
