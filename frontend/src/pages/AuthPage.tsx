import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Mic2, Eye, EyeOff, Loader2 } from 'lucide-react';

type Mode = 'login' | 'register' | 'confirm' | 'forgot' | 'reset';

const AuthPage: React.FC = () => {
  const { login, register, confirmEmail, forgotPassword, confirmForgotPassword, isLocalAccountMode } = useAuth();
  const [mode, setMode] = useState<Mode>(() => window.location.pathname === '/register' ? 'register' : 'login');
  const [form, setForm] = useState({ name: '', email: '', password: '', code: '', newPassword: '' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else if (mode === 'register') {
        await register(form.name, form.email, form.password);
        if (!isLocalAccountMode) {
          setInfo('Verification code sent to your email.');
          setMode('confirm');
        }
      } else if (mode === 'confirm') {
        await confirmEmail(form.email, form.code);
        setInfo('Email verified! You can now log in.');
        setMode('login');
      } else if (mode === 'forgot') {
        await forgotPassword(form.email);
        setInfo('Reset code sent to your email.');
        setMode('reset');
      } else if (mode === 'reset') {
        await confirmForgotPassword(form.email, form.code, form.newPassword);
        setInfo('Password reset. Please log in.');
        setMode('login');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const titles: Record<Mode, string> = {
    login: 'Sign in',
    register: 'Create account',
    confirm: 'Verify email',
    forgot: 'Forgot password',
    reset: 'Reset password',
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4">
      <div className="mb-8 flex items-center gap-2">
        <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center">
          <Mic2 size={20} className="text-white" />
        </div>
        <span className="text-xl font-bold text-slate-900">ClearVoice AI</span>
      </div>

      <div className="card w-full max-w-sm p-8">
        <h1 className="text-xl font-bold text-slate-900 mb-6">{titles[mode]}</h1>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
            {info}
          </div>
        )}

        <form onSubmit={handle} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full name</label>
              <input
                type="text" required value={form.name} onChange={set('name')}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                placeholder="Your name"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'forgot' || mode === 'reset') && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email address</label>
              <input
                type="email" required value={form.email} onChange={set('email')}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                placeholder="you@example.com"
              />
            </div>
          )}

          {(mode === 'confirm' || mode === 'reset') && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Verification code</label>
              <input
                type="text" required value={form.code} onChange={set('code')}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                placeholder="6-digit code"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'} required value={form.password} onChange={set('password')}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                  placeholder="••••••••"
                  minLength={8}
                />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">New password</label>
              <input
                type="password" required value={form.newPassword} onChange={set('newPassword')}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                placeholder="••••••••" minLength={8}
              />
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
            {loading && <Loader2 size={16} className="animate-spin" />}
            {titles[mode]}
          </button>
        </form>

        <div className="mt-5 space-y-2 text-sm text-center text-slate-500">
          {mode === 'login' && (
            <>
              {!isLocalAccountMode && (
                <button onClick={() => setMode('forgot')} className="block w-full hover:text-slate-900">
                  Forgot password?
                </button>
              )}
              <button onClick={() => { setMode('register'); window.history.pushState({}, '', '/register'); }} className="block w-full hover:text-slate-900">
                Don't have an account? <span className="font-medium text-slate-900">Sign up</span>
              </button>
            </>
          )}
          {(mode === 'register' || mode === 'confirm' || mode === 'forgot' || mode === 'reset') && (
            <button onClick={() => { setMode('login'); window.history.replaceState({}, '', '/'); }} className="hover:text-slate-900">
              ← Back to sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
