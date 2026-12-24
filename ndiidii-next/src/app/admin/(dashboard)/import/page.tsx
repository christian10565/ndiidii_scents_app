'use client';

import { useState } from 'react';

const SAMPLE = `Perfume Name,Brand,Gender,Tier,Price,Stock,Top Notes,Heart Notes,Base Notes
Oud for Greatness,Initio,unisex,3,450000,5,oud,saffron,amber`;

export default function ImportAdmin() {
  const [csv, setCsv] = useState('');
  const [kind, setKind] = useState<'perfume' | 'oil'>('perfume');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);
  const [error, setError] = useState('');

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!csv.trim()) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch('/api/admin/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv, kind }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? 'Import failed');
        return;
      }
      setResult({ imported: data.imported, skipped: data.skipped });
      if (data.imported > 0) setCsv('');
    } catch {
      setError('Network error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <h1 className="serif">Import</h1>
        <p className="admin-page__sub">
          Bulk-add or update {kind === 'perfume' ? 'perfumes' : 'oils'} from a CSV paste. Same columns as
          the Google Sheet (headers are matched by name). Existing rows are updated by slug.
        </p>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {result && (
        <div className="admin-prod__alert">
          Imported <strong>{result.imported.toLocaleString()}</strong>{' '}
          {result.skipped > 0 ? `· skipped ${result.skipped.toLocaleString()} (blank/unmapped rows)` : ''}.
        </div>
      )}

      <form className="admin-page__import" onSubmit={run}>
        <div className="admin-page__import-row">
          <label className="admin-field">
            <span className="admin-field__label">Type</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as 'perfume' | 'oil')}>
              <option value="perfume">Perfumes</option>
              <option value="oil">Oils</option>
            </select>
          </label>
        </div>
        <label className="admin-field">
          <span className="admin-field__label">CSV (paste here)</span>
          <textarea
            rows={14}
            value={csv}
            placeholder={SAMPLE}
            onChange={(e) => setCsv(e.target.value)}
            spellCheck={false}
          />
        </label>
        <div className="admin-page__import-actions">
          <button type="submit" className="btn btn--dark" disabled={busy || !csv.trim()}>
            {busy ? 'Importing…' : `Import ${kind === 'perfume' ? 'perfumes' : 'oils'}`}
          </button>
          <button type="button" className="btn btn--ghost-dark" onClick={() => setCsv(SAMPLE)}>
            Load sample
          </button>
        </div>
      </form>
    </div>
  );
}
