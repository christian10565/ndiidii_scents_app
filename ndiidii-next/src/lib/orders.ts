/**
 * Orders — the order ledger in Postgres (replaces Vercel KV / Upstash Redis).
 *
 * A pending order is an `orders` row with status 'pending', written by
 * /api/paystack/initialize after the server re-prices the cart. `finalizeOrder`
 * flips it to 'paid' once payment is confirmed, so the trust boundary is
 * unchanged: the browser posts only a reference — items, totals and the
 * gift-card portion all come from the server-priced row, never from the client.
 */
import { and, desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '../db';
import { orders, orderItems } from '../db/schema';
import { totalsOf, type QuoteLine } from './quote';
import { isLive, verifyTransaction, refundTransaction } from './paystack';
import { refundGiftCard } from './giftcard';
import { recordReferral } from './affiliates';

export const isConfigured = (): boolean => Boolean(process.env.DATABASE_URL);

export interface OrderItem { name: string; qty: number; price: number }

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'refunded';
export const ORDER_STATUSES: readonly OrderStatus[] = ['pending', 'paid', 'shipped', 'refunded'];

export interface OrderRecord {
  ref: string;
  at: string;
  email: string;
  status: OrderStatus;
  items: OrderItem[];
  delivery?: { name?: string; phone?: string; address?: string; city?: string; state?: string; notes?: string };
  subtotal: number;
  shipping: number;
  vat: number;
  amountCharged: number; // what Paystack charged (naira)
  giftCard?: { code: string; amount: number }; // gift-card portion applied
  discount: number; // total discount applied (site-wide + coupon)
  couponCode?: string; // the code that produced the coupon portion
  siteDiscount: number; // site-wide discount portion
  siteDiscountLabel?: string;
  total: number; // full order value (naira)
  method: 'paystack' | 'giftcard' | 'mixed';
}

/**
 * An order the SERVER priced, waiting for its payment to settle.
 * Same trust-boundary shape as before — see the module header.
 */
export interface PendingOrder {
  ref: string;
  at: string;
  email: string;
  userId?: string; // Better Auth user, when the customer is logged in at checkout
  lines: QuoteLine[];
  total: number;
  grandTotal: number;
  delivery?: OrderRecord['delivery'];
  giftCard?: { code: string; amount: number };
  discount?: number; // total discount applied (site-wide + coupon)
  couponCode?: string;
  siteDiscount?: number;
  siteDiscountLabel?: string;
  referralCode?: string;
  method: 'paystack' | 'giftcard' | 'mixed';
}

/** Park a server-priced order as 'pending'. Throws if the DB is unavailable. */
export async function savePendingOrder(order: PendingOrder): Promise<void> {
  const db = getDb();
  const t = totalsOf(order.lines, order.discount ?? 0);
  const [row] = await db
    .insert(orders)
    .values({
      ref: order.ref,
      email: order.email,
      userId: order.userId ?? null,
      status: 'pending',
      method: order.method,
      subtotal: t.subtotal,
      shipping: t.shipping,
      vat: t.vat,
      giftCardCredit: order.giftCard?.amount ?? 0,
      grandTotal: order.grandTotal,
      amountCharged: 0,
      giftCardCode: order.giftCard?.code ?? null,
      discount: t.discount,
      couponCode: order.couponCode ?? null,
      siteDiscount: order.siteDiscount ?? 0,
      siteDiscountLabel: order.siteDiscountLabel ?? null,
      referralCode: order.referralCode ?? null,
      deliveryName: order.delivery?.name ?? null,
      deliveryPhone: order.delivery?.phone ?? null,
      deliveryAddress: order.delivery?.address ?? null,
      deliveryCity: order.delivery?.city ?? null,
      deliveryState: order.delivery?.state ?? null,
      deliveryNotes: order.delivery?.notes ?? null,
    })
    .returning({ id: orders.id });
  if (order.lines.length > 0) {
    await db.insert(orderItems).values(
      order.lines.map((l) => ({ orderId: row.id, name: `${l.label} — ${l.detail}`, qty: l.qty, price: l.price })),
    );
  }
}

/** Outcome of finalising a pending order. */
export interface FinalizeOutcome {
  ok: boolean;
  recorded?: boolean;
  duplicate?: boolean;
  error?: string;
  status?: number;
}

/**
 * Finalise a pending order once its payment is confirmed.
 *
 * Shared by the callback route (/api/orders/record) and the Paystack webhook,
 * so the amount-match check lives in exactly one place. The callback passes no
 * `confirmed` and this verifies via the Paystack API when live; the webhook
 * passes `confirmed` straight from the signed charge.success event (no second
 * verify round-trip). Idempotent: re-finalising an already-paid reference is a
 * no-op.
 */
export async function finalizeOrder(
  ref: string,
  confirmed?: { status: string; amountNaira: number },
): Promise<FinalizeOutcome> {
  const db = getDb();
  const rows = await db.select().from(orders).where(eq(orders.ref, ref)).limit(1);
  const order = rows[0];
  if (!order) {
    return {
      ok: false,
      error: 'Unknown order reference — it was never priced by this store, or it expired.',
      status: 400,
    };
  }
  if (order.status === 'paid') return { ok: true, recorded: false, duplicate: true };

  const giftAmount = order.giftCardCredit;
  const expectedCharge = Math.max(0, order.grandTotal - giftAmount);
  let amountCharged = 0;

  if (order.method !== 'giftcard') {
    let c = confirmed;
    if (!c && isLive()) {
      try {
        const v = await verifyTransaction(ref);
        c = { status: v.status, amountNaira: v.amountNaira };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Verification failed', status: 502 };
      }
    }
    if (c) {
      if (c.status !== 'success') {
        return { ok: false, error: `Payment not successful: ${c.status}`, status: 400 };
      }
      amountCharged = c.amountNaira;
      if (Math.abs(amountCharged - expectedCharge) > 0.5) {
        return { ok: false, error: 'Charged amount does not match the priced order.', status: 400 };
      }
    }
  }

  await db.update(orders).set({ status: 'paid', amountCharged }).where(eq(orders.id, order.id));

  // Attribute the sale to a referring affiliate (best-effort — a failed referral
  // write must never fail the order).
  if (order.referralCode) {
    try {
      await recordReferral(order.referralCode, ref, order.grandTotal);
    } catch {
      /* ignore */
    }
  }

  return { ok: true, recorded: true };
}

/* ----------------------------- reads (admin / order history) ----------------------------- */

type OrderRow = typeof orders.$inferSelect;
type OrderItemRow = typeof orderItems.$inferSelect;

function toRecord(row: OrderRow, items: OrderItemRow[]): OrderRecord {
  const delivery = {
    name: row.deliveryName ?? undefined,
    phone: row.deliveryPhone ?? undefined,
    address: row.deliveryAddress ?? undefined,
    city: row.deliveryCity ?? undefined,
    state: row.deliveryState ?? undefined,
    notes: row.deliveryNotes ?? undefined,
  };
  return {
    ref: row.ref,
    at: row.createdAt.toISOString(),
    email: row.email,
    status: row.status as OrderStatus,
    items: items.map((i) => ({ name: i.name, qty: i.qty, price: i.price })),
    delivery: Object.values(delivery).some((v) => v !== undefined) ? delivery : undefined,
    subtotal: row.subtotal,
    shipping: row.shipping,
    vat: row.vat,
    amountCharged: row.amountCharged,
    giftCard: row.giftCardCode ? { code: row.giftCardCode, amount: row.giftCardCredit } : undefined,
    discount: row.discount,
    couponCode: row.couponCode ?? undefined,
    siteDiscount: row.siteDiscount,
    siteDiscountLabel: row.siteDiscountLabel ?? undefined,
    total: row.grandTotal,
    method: row.method as OrderRecord['method'],
  };
}

/** Fetch a single order by reference. */
export async function getOrder(ref: string): Promise<OrderRecord | null> {
  const rows = await getDb().select().from(orders).where(eq(orders.ref, ref)).limit(1);
  if (!rows[0]) return null;
  const items = await getDb().select().from(orderItems).where(eq(orderItems.orderId, rows[0].id)).orderBy(orderItems.id);
  return toRecord(rows[0], items);
}

/** Hydrate order rows with their items, batched (one query for all). */
async function hydrateMany(rows: OrderRow[]): Promise<OrderRecord[]> {
  if (rows.length === 0) return [];
  const items = await getDb()
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, rows.map((r) => r.id)))
    .orderBy(orderItems.id);
  const byOrder = new Map<number, OrderItemRow[]>();
  for (const it of items) {
    const list = byOrder.get(it.orderId) ?? [];
    list.push(it);
    byOrder.set(it.orderId, list);
  }
  return rows.map((r) => toRecord(r, byOrder.get(r.id) ?? []));
}

/** Fetch recent orders (most recent first). */
export async function listOrders(limit = 50): Promise<OrderRecord[]> {
  const rows = await getDb().select().from(orders).orderBy(desc(orders.createdAt)).limit(limit);
  return hydrateMany(rows);
}

/** Paid/shipped orders for one logged-in user (pending/refunded are hidden). */
export async function listOrdersByUser(userId: string, limit = 50): Promise<OrderRecord[]> {
  const rows = await getDb()
    .select()
    .from(orders)
    .where(and(eq(orders.userId, userId), inArray(orders.status, ['paid', 'shipped'])))
    .orderBy(desc(orders.createdAt))
    .limit(limit);
  return hydrateMany(rows);
}

/** Change an order's status (admin). Returns false if the ref doesn't exist. */
export async function setOrderStatus(ref: string, status: OrderStatus): Promise<boolean> {
  if (!ORDER_STATUSES.includes(status)) return false;
  const [row] = await getDb()
    .update(orders)
    .set({ status })
    .where(eq(orders.ref, ref))
    .returning({ ref: orders.ref });
  return Boolean(row);
}

/**
 * Refund an order for real: reverse the card charge via Paystack, credit the
 * gift-card portion back to its code, then mark it refunded. A refunded order
 * is rejected, and Paystack itself rejects a second refund of the same charge.
 */
export async function refundOrder(ref: string): Promise<{ ok: boolean; error?: string }> {
  const rec = await getOrder(ref);
  if (!rec) return { ok: false, error: 'Order not found' };
  if (rec.status === 'refunded') return { ok: false, error: 'Order is already refunded' };
  try {
    if (rec.amountCharged > 0) await refundTransaction(ref, rec.amountCharged);
    if (rec.giftCard && rec.giftCard.amount > 0) await refundGiftCard(rec.giftCard.code, rec.giftCard.amount);
    await setOrderStatus(ref, 'refunded');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Refund failed' };
  }
}
