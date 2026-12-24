import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { getSiteDiscountConfig, upsertSiteDiscount } from '@/lib/site-discount';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
const bad = (msg: string) => NextResponse.json({ error: msg }, { status: 400 });

export async function GET() {
  if (!(await verifySession())) return denied;
  try {
    return NextResponse.json({ siteDiscount: await getSiteDiscountConfig() });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** PUT — save the single site-wide discount. Body: { active, type, value, minSubtotal?, label? }. */
export async function PUT(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const type = body?.type;
  const value = Number(body?.value ?? 0);
  if (type !== 'percentage' && type !== 'fixed') return bad('Type must be "percentage" or "fixed"');
  if (!Number.isFinite(value) || value <= 0) return bad('Enter a value greater than zero');
  if (type === 'percentage' && value > 100) return bad('A percentage cannot exceed 100');
  try {
    const config = await upsertSiteDiscount({
      active: Boolean(body?.active),
      type: type as 'percentage' | 'fixed',
      value: Math.round(value),
      minSubtotal: body?.minSubtotal ? Number(body.minSubtotal) : null,
      label: body?.label ? String(body.label).trim() : null,
      expiresAt: body?.expiresAt || null,
    });
    return NextResponse.json({ ok: true, siteDiscount: config });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
