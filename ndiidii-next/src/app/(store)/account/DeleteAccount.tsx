'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export default function DeleteAccount() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm('Delete your account and all saved data? This cannot be undone.')) return;
    setBusy(true);
    setError(null);
    const res = await authClient.deleteUser({ password });
    if (res.error) {
      setError(res.error.message ?? 'Could not delete account');
    } else {
      router.push('/');
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <section className="account__section account__section--danger">
      <h2>Delete account</h2>
      <p className="account__empty">
        Permanently delete your account and saved addresses. Past orders are kept but unlinked.
      </p>
      <label className="auth__field">
        <span>Enter your password to confirm</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      </label>
      {error && <p className="auth__error">{error}</p>}
      <div className="account__actions">
        <button className="btn btn--danger" disabled={busy || !password} onClick={remove}>
          {busy ? 'Deleting…' : 'Delete my account'}
        </button>
      </div>
    </section>
  );
}
