'use client';

import { useCallback, useEffect, useState } from 'react';
import RichTextEditor from '@/components/RichTextEditor';

type Post = {
  id: number;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  coverImage: string | null;
  published: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

const EMPTY = { title: '', slug: '', excerpt: '', body: '', coverImage: '', published: false };

export default function BlogAdmin() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ mode: 'add' | 'edit'; post?: Post } | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/blog');
      if (res.status === 401) {
        window.location.href = '/admin/login';
        return;
      }
      if (!res.ok) throw new Error(`Failed to load posts (${res.status})`);
      const data = await res.json();
      setPosts(data.posts ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startAdd() {
    setForm(EMPTY);
    setEditing({ mode: 'add' });
    setError(null);
  }
  function startEdit(p: Post) {
    setForm({
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt ?? '',
      body: p.body,
      coverImage: p.coverImage ?? '',
      published: p.published,
    });
    setEditing({ mode: 'edit', post: p });
    setError(null);
  }
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!form.title.trim()) {
      setError('Title is required');
      return;
    }
    if (!form.body.replace(/<[^>]*>/g, '').trim()) {
      setError('Body is required');
      return;
    }
    setBusy(true);
    try {
      const isNew = editing?.mode === 'add';
      const payload = {
        title: form.title.trim(),
        body: form.body,
        slug: form.slug.trim() || undefined,
        excerpt: form.excerpt.trim() || undefined,
        coverImage: form.coverImage.trim() || undefined,
        published: form.published,
      };
      const res = await fetch('/api/admin/blog', {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isNew ? payload : { id: editing!.post!.id, fields: payload }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Save failed');
      setNotice(isNew ? 'Post created.' : 'Post saved.');
      setEditing(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(p: Post) {
    if (!window.confirm(`Delete "${p.title}"?`)) return;
    try {
      const res = await fetch('/api/admin/blog', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p.id }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Delete failed');
      setNotice('Post deleted.');
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (editing) {
    return (
      <div className="admin-blog">
        <header className="admin-prod__head">
          <div>
            <p className="eyebrow">Content</p>
            <h1 className="serif">{editing.mode === 'add' ? 'New post' : 'Edit post'}</h1>
          </div>
        </header>
        {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
        <form className="admin-editor" onSubmit={save}>
          <div className="admin-editor__row">
            <label className="admin-field">
              <span className="admin-field__label">Title *</span>
              <input value={form.title} onChange={set('title')} required />
            </label>
            <label className="admin-field">
              <span className="admin-field__label">
                Slug <em className="u-muted">(blank = auto)</em>
              </span>
              <input value={form.slug} onChange={set('slug')} placeholder="auto-from-title" />
            </label>
          </div>
          <label className="admin-field">
            <span className="admin-field__label">Excerpt</span>
            <textarea rows={2} value={form.excerpt} onChange={set('excerpt')} />
          </label>
          <label className="admin-field">
            <span className="admin-field__label">Cover image URL</span>
            <input value={form.coverImage} onChange={set('coverImage')} placeholder="https://…" />
          </label>
          <div className="admin-field">
            <span className="admin-field__label">Body *</span>
            <RichTextEditor
              key={editing?.post?.id ?? 'new'}
              value={form.body}
              onChange={(html) => setForm((f) => ({ ...f, body: html }))}
            />
          </div>
          <label className="admin-editor__pub">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))}
            />{' '}
            Published
          </label>
          <div className="admin-editor__foot">
            <button type="button" className="btn btn--ghost-dark" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--dark" disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-blog">
      <header className="admin-prod__head">
        <div>
          <p className="eyebrow">Content</p>
          <h1 className="serif">Blog</h1>
          <p className="admin-prod__meta">
            {posts.length.toLocaleString()} posts · {posts.filter((p) => p.published).length.toLocaleString()} published
          </p>
        </div>
        <button className="btn btn--dark" onClick={startAdd}>
          + New post
        </button>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {notice && <div className="admin-prod__alert">{notice}</div>}

      {loading && posts.length === 0 ? (
        <div className="admin-prod__empty">Loading…</div>
      ) : posts.length === 0 ? (
        <div className="admin-prod__empty">No posts yet — write the first one.</div>
      ) : (
        <div className="admin-prod__tablewrap">
          <table className="admin-prod__table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Slug</th>
                <th>Status</th>
                <th>Updated</th>
                <th className="u-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.id} className="admin-prod__row" onClick={() => startEdit(p)}>
                  <td className="admin-prod__name">{p.title}</td>
                  <td className="u-muted">/{p.slug}</td>
                  <td>
                    <span
                      className={`admin-order__status ${
                        p.published ? 'admin-order__status--paid' : 'admin-order__status--pending'
                      }`}
                    >
                      {p.published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td>{fmtDate(p.updatedAt)}</td>
                  <td className="u-right">
                    <button
                      className="admin-prod__link admin-prod__link--danger"
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(p);
                      }}
                    >
                      Delete
                    </button>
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
