'use client';

import { useState } from 'react';
import { authClient } from '@/lib/auth-client';

export default function PasswordSection() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(false);
    if (next.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (next !== confirm) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    const res = await authClient.changePassword({
      currentPassword: current,
      newPassword: next,
      revokeOtherSessions: true,
    });
    if (res.error) {
      setError(res.error.message ?? 'Could not change password');
    } else {
      setDone(true);
      setCurrent('');
      setNext('');
      setConfirm('');
    }
    setBusy(false);
  }

  const canSave = current && next && confirm;

  return (
    <section className="account__section">
      <h2>Change password</h2>
      {done && <p className="account__ok">Password updated — you were signed out of other devices.</p>}
      <form className="account__form" onSubmit={save}>
        <label className="auth__field">
          <span>Current password</span>
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </label>
        <div className="account__grid">
          <label className="auth__field">
            <span>New password</span>
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
          </label>
          <label className="auth__field">
            <span>Confirm new password</span>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </label>
        </div>
        {error && <p className="auth__error">{error}</p>}
        <div className="account__actions">
          <button className="btn btn--dark" type="submit" disabled={busy || !canSave}>
            {busy ? 'Saving…' : 'Update password'}
          </button>
        </div>
      </form>
    </section>
  );
}
