import { useState } from 'react';
import { Loader2, Music2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

/** Email + password sign in / sign up (shown only when Supabase is configured). */
export default function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password);
      } else {
        const { needsConfirmation } = await signUp(email.trim(), password);
        if (needsConfirmation) {
          setNotice('Account created. Check your email and click the confirmation link, then sign in.');
          setMode('signin');
        }
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-bg flex min-h-full items-center justify-center p-4">
      <form onSubmit={submit} className="surface w-full max-w-sm animate-slide-up space-y-4 rounded-3xl p-6 backdrop-blur">
        <div className="text-center">
          <span className="btn-accent glow mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl">
            <Music2 className="h-7 w-7" />
          </span>
          <h1 className="text-2xl font-extrabold">Tuneshelf</h1>
          <p className="muted">{mode === 'signin' ? 'Welcome back. Sign in to your library.' : 'Create an account to sync your library.'}</p>
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Email</span>
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Password</span>
          <input
            className="input"
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-300">{error}</p>}
        {notice && <p role="status" className="rounded-xl bg-emerald-500/15 px-3 py-2 text-sm text-emerald-300">{notice}</p>}

        <button className="btn btn-accent w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
        <button
          type="button"
          className="w-full text-center text-sm muted underline-offset-4 hover:underline"
          onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); }}
        >
          {mode === 'signin' ? "New here? Create an account" : 'Already have an account? Sign in'}
        </button>
      </form>
    </div>
  );
}
