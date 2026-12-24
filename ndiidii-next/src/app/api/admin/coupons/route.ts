import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listCoupons, createCoupon, updateCoupon, deleteCoupon, type CouponType } from '@/lib/coupons';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
const bad = (msg: string) => NextResponse.json({ error: msg }, { status: 400 });

/** GET — all coupons, newest first. */
export async function GET() {
  if (!(await verifySession())) return denied;
  try {
    const coupons = await listCoupons();
    return NextResponse.json({ coupons });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** POST — create a coupon. Body: { code, type, value, minSubtotal?, maxUses?, expiresAt? }. */
export async function POST(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const code = String(body?.code ?? '').trim();
  const type = body?.type;
  const value = Number(body?.value);
  if (!code) return bad('Enter a code');
  if (type !== 'percentage' && type !== 'fixed') return bad('Type must be "percentage" or "fixed"');
  if (!Number.isFinite(value) || value <= 0) return bad('Enter a value greater than zero');
  if (type === 'percentage' && value > 100) return bad('A percentage cannot exceed 100');
  try {
    const coupon = await createCoupon({
      code,
      type: type as CouponType,
      value: Math.round(value),
      minSubtotal: body?.minSubtotal ? Number(body.minSubtotal) : null,
      maxUses: body?.maxUses ? Number(body.maxUses) : null,
      startsAt: body?.startsAt || null,
      expiresAt: body?.expiresAt || null,
    });
    return NextResponse.json({ ok: true, coupon }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** PATCH — update a coupon. Body: { id, value?, minSubtotal?, maxUses?, active?, expiresAt? }. */
export async function PATCH(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return bad('Missing coupon id');
  const patch: {
    value?: number;
    minSubtotal?: number | null;
    maxUses?: number | null;
    active?: boolean;
    startsAt?: string | null;
    expiresAt?: string | null;
  } = {};
  if (body?.value !== undefined && body.value !== null && body.value !== '') patch.value = Math.round(Number(body.value));
  if (body?.minSubtotal !== undefined) patch.minSubtotal = body.minSubtotal ? Number(body.minSubtotal) : null;
  if (body?.maxUses !== undefined) patch.maxUses = body.maxUses ? Number(body.maxUses) : null;
  if (body?.active !== undefined) patch.active = Boolean(body.active);
  if (body?.startsAt !== undefined) patch.startsAt = body.startsAt ? String(body.startsAt) : null;
  if (body?.expiresAt !== undefined) patch.expiresAt = body.expiresAt ? String(body.expiresAt) : null;
  try {
    const ok = await updateCoupon(id, patch);
    return NextResponse.json({ ok });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** DELETE — remove a coupon. `?id=N`. */
export async function DELETE(request: Request) {
  if (!(await verifySession())) return denied;
  const url = new URL(request.url);
  const id = Number(url.searchParams.get('id'));
  if (!Number.isInteger(id) || id < 1) return bad('Missing coupon id');
  try {
    await deleteCoupon(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
