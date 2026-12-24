import { NextResponse } from 'next/server';
import { applyCoupon } from '@/lib/coupons';

/**
 * POST /api/coupons/apply  { code, subtotal }
 * Public checkout preview: validates a code against a subtotal and returns the
 * naira discount. Read-only — the use counter is only advanced when an order is
 * actually initialised in /api/paystack/initialize.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const code = String(body?.code ?? '').trim();
  const subtotal = Number(body?.subtotal);
  if (!code) return NextResponse.json({ ok: false, error: 'Enter a discount code.' }, { status: 400 });
  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    return NextResponse.json({ ok: false, error: 'Your cart is empty.' }, { status: 400 });
  }
  const result = await applyCoupon(code, subtotal);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, code: result.code, discount: result.discount });
}
