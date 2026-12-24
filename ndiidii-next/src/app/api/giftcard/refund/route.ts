import { NextRequest, NextResponse } from 'next/server';
import { refundGiftCard, isConfigured } from '@/lib/giftcard';

/**
 * POST /api/giftcard/refund
 *
 * Restore a previously held gift-card amount when an order is not
 * completed (Paystack failed, user abandoned, etc.).
 *
 * Body: { code, amountNaira, reference }
 * `reference` is accepted for API compatibility but no longer needed — the
 * old Redis "pending holds" key is gone; the balance lives in `gift_cards`.
 */
export async function POST(req: NextRequest) {
  if (!isConfigured()) {
    return NextResponse.json({ error: 'Gift cards are not configured' }, { status: 503 });
  }

  let body: { code?: string; amountNaira?: number; reference?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { code, amountNaira, reference } = body;
  const amount = Number(amountNaira);

  if (!code || !reference || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { error: 'code, positive amountNaira, and reference are required' },
      { status: 400 },
    );
  }

  try {
    const remaining = await refundGiftCard(code, amount);
    return NextResponse.json({ ok: true, remaining });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not refund gift card' },
      { status: 400 },
    );
  }
}
