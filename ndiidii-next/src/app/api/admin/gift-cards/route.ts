import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listGiftCards, listRedemptions, createGiftCard } from '@/lib/giftcard';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
const bad = (msg: string) => NextResponse.json({ error: msg }, { status: 400 });

/** GET — all gift cards, newest first. `?code=NDII-XXXX-XXXX` adds redemption history. */
export async function GET(request: Request) {
  if (!(await verifySession())) return denied;
  try {
    const cards = await listGiftCards();
    const url = new URL(request.url);
    const code = url.searchParams.get('code');
    const redemptions = code ? await listRedemptions(code) : [];
    return NextResponse.json({ cards, redemptions });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** POST — create a gift card. Body: { amountNaira, note? }. */
export async function POST(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const amount = Number(body?.amountNaira);
  if (!Number.isInteger(amount) || amount < 1) return bad('Enter a whole-naira amount');
  try {
    const card = await createGiftCard({ amountNaira: amount, note: body?.note || undefined });
    return NextResponse.json({ ok: true, card }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
