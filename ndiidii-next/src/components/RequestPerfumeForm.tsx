'use client';

import { useState } from 'react';

/** "Can't find a scent?" form. POSTs to /api/request-perfume; only the name is required. */
export default function RequestPerfumeForm() {
  const [status, setStatus] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') ?? '').trim();
    const brand = String(fd.get('brand') ?? '').trim();
    const notes = String(fd.get('notes') ?? '').trim();
    const contact = String(fd.get('contact') ?? '').trim();

    if (name.length < 2) {
      setError('Please tell us the perfume name.');
      setStatus('error');
      return;
    }
    setStatus('submitting');
    setError('');
    try {
      const res = await fetch('/api/request-perfume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, brand, notes, contact }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? 'Something went wrong. Please try again.');
        setStatus('error');
        return;
      }
      setStatus('done');
    } catch {
      setError('Network error. Please try again.');
      setStatus('error');
    }
  }

  if (status === 'done') {
    return (
      <div className="rpf rpf--done">
        <h2 className="serif">Request received</h2>
        <p>Thanks — we read every request and will reach out if we can bring it in.</p>
        <a href="/shop" className="btn btn--white">
          Keep browsing
        </a>
      </div>
    );
  }

  return (
    <form className="rpf" onSubmit={onSubmit}>
      <label className="rpf__field">
        <span>Perfume name *</span>
        <input name="name" required maxLength={120} placeholder="e.g. Tom Ford — Oud Wood" />
      </label>
      <label className="rpf__field">
        <span>Brand</span>
        <input name="brand" maxLength={80} placeholder="Optional" />
      </label>
      <label className="rpf__field">
        <span>Notes / description</span>
        <textarea name="notes" rows={3} maxLength={500} placeholder="Anything you remember about it" />
      </label>
      <label className="rpf__field">
        <span>Email or phone (to reach you)</span>
        <input name="contact" maxLength={200} placeholder="Optional" />
      </label>
      {error && <p className="rpf__error">{error}</p>}
      <button type="submit" className="btn btn--white" disabled={status === 'submitting'}>
        {status === 'submitting' ? 'Sending…' : 'Submit request'}
      </button>
    </form>
  );
}
