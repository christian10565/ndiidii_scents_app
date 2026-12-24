'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type FieldType = 'text' | 'textarea' | 'select' | 'number' | 'quantity';
interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  datalist?: string[];
  required?: boolean;
}

const PERFUME_FIELDS: FieldDef[] = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'brand', label: 'Brand', type: 'text' },
  {
    key: 'gender',
    label: 'Gender',
    type: 'text',
    datalist: ['unisex', 'men', 'women', 'masculine', 'feminine', 'unisex (masculine leaning)'],
  },
  { key: 'tier', label: 'Tier', type: 'select', options: [
    { value: '', label: '— none —' },
    { value: '1', label: 'Tier 1' },
    { value: '2', label: 'Tier 2' },
    { value: '3', label: 'Tier 3' },
  ] },
  { key: 'bottlePrice', label: 'Bottle Price (₦)', type: 'number' },
  { key: 'stock', label: 'Stock', type: 'quantity' },
  { key: 'imageUrl', label: 'Image URL', type: 'text' },
  { key: 'scentProfile', label: 'Scent Profile', type: 'text' },
  { key: 'inspiredBy', label: 'Inspired By', type: 'textarea' },
  { key: 'topNotes', label: 'Top Notes', type: 'textarea' },
  { key: 'heartNotes', label: 'Heart Notes', type: 'textarea' },
  { key: 'baseNotes', label: 'Base Notes', type: 'textarea' },
  { key: 'season', label: 'Season', type: 'text' },
  { key: 'occasion', label: 'Occasion', type: 'text' },
  { key: 'category', label: 'Category', type: 'text', datalist: [] },
  { key: 'description', label: 'Description', type: 'textarea' },
];

const OIL_FIELDS: FieldDef[] = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'brand', label: 'Brand', type: 'text' },
  {
    key: 'gender',
    label: 'Gender',
    type: 'text',
    datalist: ['unisex', 'men', 'women', 'masculine', 'feminine', 'feminine leaning'],
  },
  { key: 'category', label: 'Category', type: 'select', options: [
    { value: '', label: '— none —' },
    { value: 'designer', label: 'Designer' },
    { value: 'niche', label: 'Niche' },
  ] },
  { key: 'stock', label: 'Stock', type: 'quantity' },
];

interface PerfumeRow {
  id: number;
  slug: string;
  name: string;
  brand: string | null;
  gender: string | null;
  imageUrl: string | null;
  stock: number;
  tier: number | null;
  bottlePrice: number | null;
  scentProfile: string | null;
  inspiredBy: string | null;
  topNotes: string | null;
  heartNotes: string | null;
  baseNotes: string | null;
  season: string | null;
  occasion: string | null;
  category: string | null;
  description: string | null;
}
interface OilRow {
  id: number;
  slug: string;
  name: string;
  brand: string | null;
  gender: string | null;
  category: string | null;
  stock: number;
}

const PAGE_SIZE = 25;
const TIER_LABEL: Record<number, string> = { 1: 'Tier 1', 2: 'Tier 2', 3: 'Tier 3' };

export default function ProductsAdmin() {
  const [perfumes, setPerfumes] = useState<PerfumeRow[]>([]);
  const [oils, setOils] = useState<OilRow[]>([]);
  const [kind, setKind] = useState<'perfume' | 'oil'>('perfume');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ mode: 'edit' | 'add'; kind: 'perfume' | 'oil'; row: PerfumeRow | OilRow | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/catalog');
      if (res.status === 401) {
        window.location.href = '/admin/login';
        return;
      }
      if (!res.ok) throw new Error(`Failed to load catalog (${res.status})`);
      const data = await res.json();
      setPerfumes(data.perfumes ?? []);
      setOils(data.oils ?? []);
      try {
        const cres = await fetch('/api/admin/categories');
        if (cres.ok) {
          const cdata = await cres.json();
          setCategories((cdata.categories ?? []).map((c: { name: string }) => c.name));
        }
      } catch {
        /* categories are optional — the field stays editable as free text */
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const fields = useMemo(() => {
    if (kind !== 'perfume') return OIL_FIELDS;
    return PERFUME_FIELDS.map((f) => (f.key === 'category' ? { ...f, datalist: categories } : f));
  }, [kind, categories]);
  const rows = kind === 'perfume' ? perfumes : oils;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.name.toLowerCase().includes(q) || (r.brand ?? '').toLowerCase().includes(q));
  }, [rows, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const cell = (r: PerfumeRow | OilRow, key: string): string => {
    const v = (r as unknown as Record<string, unknown>)[key];
    return v == null ? '' : String(v);
  };

  async function save(values: Record<string, string>) {
    if (!editing) return;
    setBusy(true);
    setError(null);
    try {
      if (editing.mode === 'edit' && editing.row) {
        const changed: Record<string, string> = {};
        for (const f of fields) {
          const orig = (editing.row as unknown as Record<string, unknown>)[f.key];
          const origStr = orig == null ? '' : String(orig);
          const val = values[f.key] ?? '';
          if (val !== origStr) changed[f.key] = val;
        }
        if (changed.name === '') delete changed.name; // never clear name via edit
        if (Object.keys(changed).length) {
          const res = await fetch('/api/admin/products', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ kind: editing.kind, id: editing.row.id, fields: changed }),
          });
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Save failed');
        }
        setNotice('Saved.');
      } else {
        const res = await fetch('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: editing.kind, fields: values }),
        });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Add failed');
        setNotice('Product added.');
      }
      setEditing(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: PerfumeRow | OilRow) {
    if (!window.confirm(`Delete "${row.name}"?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/products', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, id: row.id }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Delete failed');
      setNotice('Product deleted.');
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-prod">
      <header className="admin-prod__head">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1 className="serif">Products</h1>
          <p className="admin-prod__meta">
            {perfumes.length.toLocaleString()} perfumes · {oils.length.toLocaleString()} oils · edits go straight to Postgres
          </p>
        </div>
        <button className="btn btn--dark" onClick={() => setEditing({ mode: 'add', kind, row: null })}>
          + Add product
        </button>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {notice && <div className="admin-prod__alert">{notice}</div>}

      <div className="admin-prod__tabs">
        <button className={kind === 'perfume' ? 'is-active' : ''} onClick={() => { setKind('perfume'); setPage(1); }}>
          Perfumes <span className="admin-prod__tabcount">{perfumes.length}</span>
        </button>
        <button className={kind === 'oil' ? 'is-active' : ''} onClick={() => { setKind('oil'); setPage(1); }}>
          Oils <span className="admin-prod__tabcount">{oils.length}</span>
        </button>
      </div>

      <div className="admin-prod__toolbar">
        <input
          className="admin-prod__search"
          type="search"
          placeholder="Search name or brand…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        <span className="admin-prod__result">{filtered.length.toLocaleString()} {filtered.length === 1 ? 'match' : 'matches'}</span>
      </div>

      {loading && perfumes.length === 0 ? (
        <div className="admin-prod__empty">Loading…</div>
      ) : (
        <div className="admin-prod__tablewrap">
          <table className="admin-prod__table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Brand</th>
                <th>Gender</th>
                <th>{kind === 'perfume' ? 'Tier' : 'Category'}</th>
                {kind === 'perfume' && <th>Price</th>}
                <th>Stock</th>
                <th className="u-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr
                  key={`${kind}-${row.id}`}
                  className="admin-prod__row"
                  onClick={() => setEditing({ mode: 'edit', kind, row })}
                >
                  <td className="admin-prod__name">{row.name || <em className="u-muted">(no name)</em>}</td>
                  <td>{row.brand || <span className="u-muted">—</span>}</td>
                  <td>{row.gender || <span className="u-muted">—</span>}</td>
                  <td>
                    {kind === 'perfume'
                      ? ((row as PerfumeRow).tier ? TIER_LABEL[(row as PerfumeRow).tier!] : <span className="u-muted">—</span>)
                      : (row as OilRow).category ? ((row as OilRow).category === 'designer' ? 'Designer' : 'Niche') : <span className="u-muted">—</span>}
                  </td>
                  {kind === 'perfume' && <PriceCell n={(row as PerfumeRow).bottlePrice} />}
                  <td>{row.stock}</td>
                  <td className="u-right">
                    <button
                      className="admin-prod__link admin-prod__link--danger"
                      onClick={(e) => { e.stopPropagation(); remove(row); }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {pageRows.length === 0 && (
                <tr><td colSpan={kind === 'perfume' ? 7 : 6} className="admin-prod__empty">No products match “{search}”.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {pageCount > 1 && (
        <div className="admin-prod__pager">
          <button className="btn btn--ghost-dark" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>Prev</button>
          <span>Page {safePage} of {pageCount}</span>
          <button className="btn btn--ghost-dark" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>Next</button>
        </div>
      )}

      {editing && (
        <ProductDrawer
          key={editing.mode === 'edit' ? `${editing.kind}-${editing.row?.id}` : `new-${editing.kind}`}
          title={editing.mode === 'edit' ? `Edit ${(editing.row as PerfumeRow | OilRow).name || 'product'}` : 'Add product'}
          fields={fields}
          initial={editing.row ? (editing.row as unknown as Record<string, unknown>) : {}}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      )}
    </div>
  );
}

function PriceCell({ n }: { n: number | null }) {
  return <td>{n != null && n > 0 ? `₦${n.toLocaleString()}` : <span className="u-muted">—</span>}</td>;
}

function QuantityInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const parsed = parseInt(value, 10);
  const n = Number.isFinite(parsed) ? parsed : 0;
  const set = (next: number) => onChange(String(Math.max(0, next)));
  return (
    <div className="admin-qty">
      <button type="button" aria-label="Decrease quantity" onClick={() => set(n - 1)}>−</button>
      <input type="number" inputMode="numeric" min={0} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" aria-label="Increase quantity" onClick={() => set(n + 1)}>+</button>
    </div>
  );
}

function ProductDrawer({
  title,
  fields,
  initial,
  busy,
  onClose,
  onSave,
}: {
  title: string;
  fields: FieldDef[];
  initial: Record<string, unknown>;
  busy: boolean;
  onClose: () => void;
  onSave: (values: Record<string, string>) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    for (const f of fields) {
      const raw = initial[f.key];
      const empty = raw == null || raw === '';
      v[f.key] = empty ? (f.type === 'quantity' ? '1' : '') : String(raw);
    }
    return v;
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onSave(values);
  }

  return (
    <div className="admin-drawer" role="dialog" aria-modal="true" aria-label={title}>
      <div className="admin-drawer__backdrop" onClick={onClose} />
      <form className="admin-drawer__panel" onSubmit={submit}>
        <header className="admin-drawer__head">
          <h2 className="serif">{title}</h2>
          <button type="button" className="admin-drawer__x" onClick={onClose} aria-label="Close">×</button>
        </header>

        <div className="admin-drawer__body">
          {fields.map((f) => {
            const value = values[f.key] ?? '';
            const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
              setValues((prev) => ({ ...prev, [f.key]: e.target.value }));
            return (
              <label key={f.key} className="admin-field">
                <span className="admin-field__label">
                  {f.label}
                  {f.required && <em className="u-muted"> *</em>}
                </span>
                {f.type === 'quantity' ? (
                  <QuantityInput value={value} onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))} />
                ) : f.type === 'textarea' ? (
                  <textarea rows={2} value={value} onChange={onChange} />
                ) : f.type === 'select' ? (
                  <select value={value} onChange={onChange}>
                    {(f.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : (
                  <>
                    <input
                      type={f.type === 'number' ? 'number' : 'text'}
                      inputMode={f.type === 'number' ? 'numeric' : undefined}
                      value={value}
                      onChange={onChange}
                      list={f.datalist ? `dl-${f.key}` : undefined}
                    />
                    {f.datalist && (
                      <datalist id={`dl-${f.key}`}>
                        {f.datalist.map((o) => <option key={o} value={o} />)}
                      </datalist>
                    )}
                  </>
                )}
              </label>
            );
          })}
        </div>

        <footer className="admin-drawer__foot">
          <button type="button" className="btn btn--ghost-dark" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn--dark" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </footer>
      </form>
    </div>
  );
}
