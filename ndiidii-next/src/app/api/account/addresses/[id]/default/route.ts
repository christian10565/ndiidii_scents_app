import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { setDefaultAddress } from '@/lib/addresses';

/**
 * POST /api/account/addresses/:id/default — promote one of the user's own
 * addresses to be the default (used to auto-fill checkout).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    return NextResponse.json({ error: 'Invalid address id' }, { status: 400 });
  }

  const row = await setDefaultAddress(session.user.id, idNum);
  if (!row) return NextResponse.json({ error: 'Address not found' }, { status: 404 });
  return NextResponse.json({ address: row });
}
