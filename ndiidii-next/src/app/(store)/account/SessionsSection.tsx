'use client';

import { useEffect, useState } from 'react';
import { authClient } from '@/lib/auth-client';

type ListedSession = {
  token: string;
  createdAt: string | Date;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function describeAgent(ua?: string | null): string {
  if (!ua) return 'Unknown device';
  let browser = 'Browser';
  if (/edg/i.test(ua)) browser = 'Edge';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';
  let os = '';
  if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ios/i.test(ua)) os = 'iOS';
  else if (/linux/i.test(ua)) os = 'Linux';
  return os ? `${browser} · ${os}` : browser;
}

export default function SessionsSection() {
  const { data: current } = authClient.useSession();
  const [sessions, setSessions] = useState<ListedSession[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await authClient.listSessions();
    if (res.error) setError(res.error.message ?? 'Could not load sessions');
    else setSessions(res.data ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function revoke(token: string) {
    setBusy(true);
    await authClient.revokeSession({ token });
    await load();
    setBusy(false);
  }

  async function revokeOthers() {
    setBusy(true);
    await authClient.revokeOtherSessions();
    await load();
    setBusy(false);
  }

  const currentToken = current?.session?.token;

  return (
    <section className="account__section">
      <h2>Active sessions</h2>
      {error && <p className="auth__error">{error}</p>}
      <ul className="account__sessions">
        {sessions.map((s) => {
          const isCurrent = s.token === currentToken;
          return (
            <li key={s.token} className="session">
              <div className="session__body">
                <strong>{describeAgent(s.userAgent)}</strong>
                {isCurrent && <span className="session__badge">This device</span>}
                <span className="session__meta">
                  {s.ipAddress ? `IP ${s.ipAddress} · ` : ''}
                  {new Date(s.createdAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
              </div>
              {!isCurrent && (
                <button className="btn btn--ghost-dark" disabled={busy} onClick={() => revoke(s.token)}>
                  Sign out
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="account__actions">
        <button className="btn btn--ghost-dark" disabled={busy} onClick={revokeOthers}>
          Sign out all other devices
        </button>
      </div>
    </section>
  );
}
