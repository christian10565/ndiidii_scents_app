'use client';

import { useState } from 'react';

/** Newsletter signup. Stores the email server-side; email sending comes later. */
export default function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('busy');
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? 'Something went wrong');
      setState('done');
      setEmail('');
    } catch {
      setState('error');
    }
  }

  return (
    <form className="footer__form" onSubmit={submit}>
      <label className="sr-only" htmlFor="newsletter-email">
        Email
      </label>
      <input
        id="newsletter-email"
        type="email"
        placeholder="Email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={state === 'busy'}
      />
      <button type="submit" disabled={state === 'busy'}>
        {state === 'busy' ? '…' : 'Join'}
      </button>
      {state === 'done' && <span className="footer__form-note">You&apos;re on the list.</span>}
      {state === 'error' && <span className="footer__form-note footer__form-note--err">Couldn&apos;t subscribe — try again.</span>}
    </form>
  );
}
