import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { listAddresses, createAddress } from '@/lib/addresses';

/**
 * GET  /api/account/addresses        — list the signed-in user's addresses
 * POST /api/account/addresses        — create one  { name, phone, address, city?, state?, notes? }
 */
export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  const addresses = await listAddresses(session.user.id);
  return NextResponse.json({ addresses });
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const name = String(body.name ?? '').trim();
  const phone = String(body.phone ?? '').trim();
  const address = String(body.address ?? '').trim();
  if (!name || !phone || !address) {
    return NextResponse.json({ error: 'name, phone, and address are required' }, { status: 400 });
  }
  const opt = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

  const row = await createAddress(session.user.id, {
    name,
    phone,
    address,
    city: opt(body.city),
    state: opt(body.state),
    notes: opt(body.notes),
  });
  return NextResponse.json({ address: row }, { status: 201 });
}
