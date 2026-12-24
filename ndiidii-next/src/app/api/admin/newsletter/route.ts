import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listSubscribers, deleteSubscriber } from '@/lib/newsletter';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

/** GET — all subscribers, newest first. */
export async function GET() {
  if (!(await verifySession())) return denied;
  try {
    return NextResponse.json({ subscribers: await listSubscribers() });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** DELETE — remove a subscriber. Body: { id }. */
export async function DELETE(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: 'Bad id' }, { status: 400 });
  }
  try {
    await deleteSubscriber(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
