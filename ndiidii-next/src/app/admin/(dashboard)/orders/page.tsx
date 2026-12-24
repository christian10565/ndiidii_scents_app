'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type AdminOrder = {
  ref: string;
  at: string;
  email: string;
  status: string;
  items: { name: string; qty: number; price: number }[];
  delivery?: { name?: string; phone?: string; address?: string; city?: string; state?: string; notes?: string };
  subtotal: number;
  shipping: number;
  vat: number;
  amountCharged: number;
  giftCard?: { code: string; amount: number };
  discount: number;
  couponCode?: string;
  siteDiscount: number;
  siteDiscountLabel?: string;
  total: number;
  method: string;
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  paid: 'Paid',
  shipped: 'Shipped',
  refunded: 'Refunded',
};

const METHOD_LABEL: Record<string, string> = {
  paystack: 'Paystack',
  giftcard: 'Gift card',
  mixed: 'Paystack + gift card',
};

const FILTERS = ['all', 'pending', 'paid', 'shipped', 'refunded'] as const;

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

export default function OrdersAdmin() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/orders');
      if (res.status === 401) {
        window.location.href = '/admin/login';
        return;
      }
      if (!res.ok) throw new Error(`Failed to load orders (${res.status})`);
      const data = await res.json();
      setOrders(data.orders ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const o of orders) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== 'all' && o.status !== filter) return false;
      if (!q) return true;
      const hay = `${o.ref} ${o.email} ${o.delivery?.name ?? ''} ${o.delivery?.phone ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [orders, filter, search]);

  async function mutate(o: AdminOrder, action: 'ship' | 'refund') {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref: o.ref, action }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Update failed');
      setNotice(`${o.ref} → ${action === 'ship' ? 'Shipped' : 'Refunded'}.`);
      setSelected(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function ship(o: AdminOrder) {
    mutate(o, 'ship');
  }

  function refund(o: AdminOrder) {
    if (
      window.confirm(
        `Refund ${o.ref}? This reverses the customer's payment — the card charge goes back through Paystack and any gift-card portion is credited back to the code.`,
      )
    ) {
      mutate(o, 'refund');
    }
  }

  return (
    <div className="admin-orders">
      <header className="admin-prod__head">
        <div>
          <p className="eyebrow">Fulfilment</p>
          <h1 className="serif">Orders</h1>
          <p className="admin-prod__meta">{orders.length.toLocaleString()} orders · most recent first</p>
        </div>
      </header>

      {error && <div className="admin-prod__alert admin-prod__alert--err">{error}</div>}
      {notice && <div className="admin-prod__alert">{notice}</div>}

      <p className="admin-order__help">
        <strong>Pending</strong> = checkout started, not paid · <strong>Paid</strong> = payment confirmed ·{' '}
        <strong>Shipped</strong> = fulfilled · <strong>Refunded</strong> = money returned
      </p>

      <div className="admin-prod__tabs">
        {FILTERS.map((f) => (
          <button key={f} className={filter === f ? 'is-active' : ''} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : STATUS_LABEL[f]} <span className="admin-prod__tabcount">{counts[f] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="admin-prod__toolbar">
        <input
          className="admin-prod__search"
          type="search"
          placeholder="Search ref, email, name, or phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="admin-prod__result">
          {filtered.length.toLocaleString()} {filtered.length === 1 ? 'order' : 'orders'}
        </span>
      </div>

      {loading && orders.length === 0 ? (
        <div className="admin-prod__empty">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="admin-prod__empty">
          No orders{filter !== 'all' ? ` with status "${STATUS_LABEL[filter]}"` : ''}.
        </div>
      ) : (
        <div className="admin-prod__tablewrap">
          <table className="admin-prod__table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Status</th>
                <th className="u-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.ref} className="admin-prod__row" onClick={() => setSelected(o)}>
                  <td className="admin-order__ref">{o.ref}</td>
                  <td>{fmtDate(o.at)}</td>
                  <td>
                    {o.delivery?.name ?? '—'} <span className="u-muted">· {o.email}</span>
                  </td>
                  <td>
                    <span className={`admin-order__status admin-order__status--${o.status}`}>
                      {STATUS_LABEL[o.status] ?? o.status}
                    </span>
                  </td>
                  <td className="u-right admin-order__total">{naira(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <OrderDrawer
          order={selected}
          busy={busy}
          onClose={() => setSelected(null)}
          onShip={() => ship(selected)}
          onRefund={() => refund(selected)}
        />
      )}
    </div>
  );
}

function OrderDrawer({
  order,
  busy,
  onClose,
  onShip,
  onRefund,
}: {
  order: AdminOrder;
  busy: boolean;
  onClose: () => void;
  onShip: () => void;
  onRefund: () => void;
}) {
  return (
    <div className="admin-drawer" role="dialog" aria-modal="true" aria-label={`Order ${order.ref}`}>
      <div className="admin-drawer__backdrop" onClick={onClose} />
      <div className="admin-drawer__panel">
        <header className="admin-drawer__head">
          <h2 className="serif">Order</h2>
          <button type="button" className="admin-drawer__x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="admin-drawer__body">
          <div className="admin-order__dl">
            <div className="admin-order__block">
              <h3>Status</h3>
              <span className={`admin-order__status admin-order__status--${order.status}`}>
                {STATUS_LABEL[order.status] ?? order.status}
              </span>
              {order.status === 'pending' && (
                <p className="admin-order__note">
                  This order was never paid — the checkout was abandoned, so no money was collected.
                </p>
              )}
            </div>

            <div className="admin-order__block">
              <h3>Customer</h3>
              <dl>
                <div className="admin-order__kv">
                  <dt>Name</dt>
                  <dd>{order.delivery?.name ?? '—'}</dd>
                </div>
                <div className="admin-order__kv">
                  <dt>Phone</dt>
                  <dd>{order.delivery?.phone ?? '—'}</dd>
                </div>
                <div className="admin-order__kv">
                  <dt>Email</dt>
                  <dd>{order.email}</dd>
                </div>
              </dl>
            </div>

            <div className="admin-order__block">
              <h3>Items</h3>
              <dl>
                {order.items.map((it, i) => (
                  <div className="admin-order__kv" key={i}>
                    <dt>
                      {it.qty} × {it.name}
                    </dt>
                    <dd>{naira(it.qty * it.price)}</dd>
                  </div>
                ))}
                <div className="admin-order__kv">
                  <dt>Subtotal</dt>
                  <dd>{naira(order.subtotal)}</dd>
                </div>
                {order.siteDiscount > 0 && (
                  <div className="admin-order__kv">
                    <dt>{order.siteDiscountLabel || 'Site-wide discount'}</dt>
                    <dd>−{naira(order.siteDiscount)}</dd>
                  </div>
                )}
                {order.couponCode && (
                  <div className="admin-order__kv">
                    <dt>Discount ({order.couponCode})</dt>
                    <dd>−{naira(Math.max(0, order.discount - order.siteDiscount))}</dd>
                  </div>
                )}
                <div className="admin-order__kv">
                  <dt>Shipping</dt>
                  <dd>{order.shipping === 0 ? 'Free' : naira(order.shipping)}</dd>
                </div>
                <div className="admin-order__kv">
                  <dt>VAT (7.5%)</dt>
                  <dd>{naira(order.vat)}</dd>
                </div>
                {order.giftCard && (
                  <div className="admin-order__kv">
                    <dt>Gift card {order.giftCard.code}</dt>
                    <dd>−{naira(order.giftCard.amount)}</dd>
                  </div>
                )}
                <div className="admin-order__kv admin-order__kv--total">
                  <dt>Total</dt>
                  <dd>{naira(order.total)}</dd>
                </div>
              </dl>
            </div>

            {(order.delivery?.address || order.delivery?.city || order.delivery?.state) && (
              <div className="admin-order__block">
                <h3>Deliver to</h3>
                <p className="admin-order__delivery">
                  {[order.delivery.address, order.delivery.city, order.delivery.state].filter(Boolean).join(', ')}
                  {order.delivery.notes ? ` — ${order.delivery.notes}` : ''}
                </p>
              </div>
            )}

            <div className="admin-order__block">
              <h3>Payment</h3>
              <dl>
                <div className="admin-order__kv">
                  <dt>Method</dt>
                  <dd>{METHOD_LABEL[order.method] ?? order.method}</dd>
                </div>
                <div className="admin-order__kv">
                  <dt>Card charged</dt>
                  <dd>{order.amountCharged > 0 ? naira(order.amountCharged) : '—'}</dd>
                </div>
                <div className="admin-order__kv">
                  <dt>Placed</dt>
                  <dd>{fmtDate(order.at)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        <footer className="admin-drawer__foot">
          <button type="button" className="btn btn--ghost-dark" onClick={onClose}>
            Close
          </button>
          {order.status === 'paid' && (
            <button type="button" className="btn btn--dark" disabled={busy} onClick={onShip}>
              {busy ? '…' : 'Mark shipped'}
            </button>
          )}
          {(order.status === 'paid' || order.status === 'shipped') && (
            <button type="button" className="btn btn--ghost-dark" disabled={busy} onClick={onRefund}>
              Refund
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
