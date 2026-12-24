'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res =
        mode === 'signup'
          ? await authClient.signUp.email({ email, password, name })
          : await authClient.signIn.email({ email, password });
      if (res.error) throw new Error(res.error.message || 'Something went wrong');
      if (mode === 'signup') {
        // Clear the entries so a returning visitor starts from a blank form.
        setName('');
        setEmail('');
        setPassword('');
      }
      router.push('/account');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_ENABLED === 'true';

  async function googleSignIn() {
    setBusy(true);
    setError(null);
    try {
      await authClient.signIn.social({ provider: 'google', callbackURL: '/account' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in with Google');
      setBusy(false);
    }
  }

  const canSubmit = email && password && (mode === 'signin' || name);

  return (
    <div className="container auth">
      <div className="auth__card">
        <p className="eyebrow">Ndiidii Scents</p>
        <h1 className="serif">{mode === 'signin' ? 'Sign in' : 'Create account'}</h1>

        <form className="auth__form" onSubmit={submit}>
          {mode === 'signup' && (
            <label className="auth__field">
              <span>Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
          )}
          <label className="auth__field">
            <span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          <label className="auth__field">
            <span>Password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={mode === 'signup' ? 8 : undefined} maxLength={mode === 'signup' ? 128 : undefined} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
          </label>
          {error && <p className="auth__error">{error}</p>}
          <button className="btn btn--dark" type="submit" disabled={busy || !canSubmit}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        {googleEnabled && (
          <>
            <div className="auth__divider">
              <span>or</span>
            </div>
            <button className="btn btn--white auth__google" type="button" onClick={googleSignIn} disabled={busy}>
              Continue with Google
            </button>
          </>
        )}

        <button
          className="auth__switch"
          onClick={() => {
            setMode(mode === 'signin' ? 'signup' : 'signin');
            setError(null);
          }}
        >
          {mode === 'signin' ? "Don't have an account? Create one" : 'Already have an account? Sign in'}
        </button>
      </div>
    </div>
  );
}
