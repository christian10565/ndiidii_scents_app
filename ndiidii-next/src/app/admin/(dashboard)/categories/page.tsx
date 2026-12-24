'use client';

import { useCallback, useEffect, useState } from 'react';

interface Category {
  id: number;
  name: string;
  count: number;
}

export default function CategoriesAdmin() {
  const [rows, setRows] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/categories');
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? 'Failed to load');
        return;
      }
      setRows(data.categories ?? []);
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError('');
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? 'Add failed');
    else setNotice(`Added "${name.trim()}".`);
    setName('');
    load();
  }

  async function rename(id: number) {
    if (!editName.trim()) return;
    await fetch('/api/admin/categories', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name: editName }),
    });
    setEditingId(null);
    setEditName('');
    load();
  }

  async function remove(id: number, name: string) {
    if (!window.confirm(`Delete "${name}"? Products tagged with it will be untagged.`)) return;
    await fetch('/api/admin/categories', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    load();
  }

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <h1 className="serif">Categories</h1>
        <p className="admin-page__sub">Free-form product categories. Assign one in the product editor.</p>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {notice && <div className="admin-prod__alert">{notice}</div>}

      <form className="admin-page__add" onSubmit={add}>
        <input
          className="admin-input"
          type="text"
          placeholder="New category name (e.g. Oud, Floral, Fresh)"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn--dark" disabled={!name.trim()}>
          Add category
        </button>
      </form>

      {loading && <p className="empty">Loading…</p>}
      {!loading && rows.length === 0 && <p className="empty">No categories yet — add one above.</p>}

      {rows.length > 0 && (
        <div className="admin-prod__tablewrap">
          <table className="admin-prod__table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Products</th>
                <th className="u-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    {editingId === c.id ? (
                      <input
                        className="admin-input"
                        type="text"
                        value={editName}
                        autoFocus
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') rename(c.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                      />
                    ) : (
                      <strong>{c.name}</strong>
                    )}
                  </td>
                  <td>{c.count.toLocaleString()}</td>
                  <td className="u-right">
                    {editingId === c.id ? (
                      <>
                        <button className="admin-prod__link" onClick={() => rename(c.id)}>
                          Save
                        </button>{' '}
                        <button className="admin-prod__link" onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="admin-prod__link"
                          onClick={() => {
                            setEditingId(c.id);
                            setEditName(c.name);
                          }}
                        >
                          Rename
                        </button>{' '}
                        <button
                          className="admin-prod__link admin-prod__link--danger"
                          onClick={() => remove(c.id, c.name)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
