import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import {
  listAffiliates,
  createAffiliate,
  updateAffiliate,
  deleteAffiliate,
  listReferrals,
} from '@/lib/affiliates';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

/** GET — affiliates (with referral stats) + recent referrals. */
export async function GET() {
  if (!(await verifySession())) return denied;
  try {
    const [affiliates, referrals] = await Promise.all([listAffiliates(), listReferrals()]);
    return NextResponse.json({ affiliates, referrals });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** POST — create an affiliate. Body: { name, code?, email?, commissionRate? }. */
export async function POST(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name) return NextResponse.json({ error: 'Affiliate name is required.' }, { status: 400 });
  try {
    await createAffiliate({
      name,
      code: typeof body?.code === 'string' ? body.code : undefined,
      email: typeof body?.email === 'string' ? body.email : undefined,
      commissionRate: body?.commissionRate != null ? Number(body.commissionRate) : undefined,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** PATCH — update an affiliate. Body: { id, name?, email?, commissionRate?, active? }. */
export async function PATCH(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: 'Bad id' }, { status: 400 });
  const fields: { name?: string; email?: string | null; commissionRate?: number; active?: boolean } = {};
  if (typeof body?.name === 'string' && body.name.trim()) fields.name = body.name.trim();
  if (typeof body?.email === 'string') fields.email = body.email.trim() || null;
  if (body?.commissionRate != null) fields.commissionRate = Math.max(0, Math.min(100, Number(body.commissionRate) || 0));
  if (typeof body?.active === 'boolean') fields.active = body.active;
  try {
    await updateAffiliate(id, fields);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** DELETE — remove an affiliate (their referrals are cascade-deleted). Body: { id }. */
export async function DELETE(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: 'Bad id' }, { status: 400 });
  try {
    await deleteAffiliate(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
