import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { updateAddress, deleteAddress } from '@/lib/addresses';

/**
 * PATCH  /api/account/addresses/:id  — update one of the user's own addresses
 * DELETE /api/account/addresses/:id  — remove one of the user's own addresses
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    return NextResponse.json({ error: 'Invalid address id' }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const str = (v: unknown) => String(v ?? '').trim();
  const opt = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const patch: Record<string, string | null> = {};
  if (body.name !== undefined) patch.name = str(body.name);
  if (body.phone !== undefined) patch.phone = str(body.phone);
  if (body.address !== undefined) patch.address = str(body.address);
  if (body.city !== undefined) patch.city = opt(body.city);
  if (body.state !== undefined) patch.state = opt(body.state);
  if (body.notes !== undefined) patch.notes = opt(body.notes);

  const row = await updateAddress(session.user.id, idNum, patch);
  if (!row) return NextResponse.json({ error: 'Address not found' }, { status: 404 });
  return NextResponse.json({ address: row });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    return NextResponse.json({ error: 'Invalid address id' }, { status: 400 });
  }
  await deleteAddress(session.user.id, idNum);
  return NextResponse.json({ ok: true });
}
