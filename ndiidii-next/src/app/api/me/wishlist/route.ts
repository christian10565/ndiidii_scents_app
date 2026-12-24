import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getWishlist, saveWishlist } from '@/lib/user-store';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

/** GET — the signed-in user's saved wishlist (null if none). */
export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return denied;
  try {
    return NextResponse.json({ wishlist: await getWishlist(session.user.id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** PUT — persist the signed-in user's wishlist. Body: { data }. */
export async function PUT(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return denied;
  const body = await req.json().catch(() => null);
  if (!body || body.data == null) return NextResponse.json({ error: 'Missing data' }, { status: 400 });
  try {
    await saveWishlist(session.user.id, body.data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
