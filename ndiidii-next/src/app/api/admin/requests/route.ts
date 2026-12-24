import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listRequests, setRequestStatus, deleteRequest } from '@/lib/requests';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

/** GET — all requests, newest first. */
export async function GET() {
  if (!(await verifySession())) return denied;
  try {
    return NextResponse.json({ requests: await listRequests() });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** PATCH — set status. Body: { id, status: 'new' | 'done' }. */
export async function PATCH(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  const status = body?.status;
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: 'Bad id' }, { status: 400 });
  }
  if (status !== 'new' && status !== 'done') {
    return NextResponse.json({ error: 'Bad status' }, { status: 400 });
  }
  try {
    await setRequestStatus(id, status);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** DELETE — remove a request. Body: { id }. */
export async function DELETE(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: 'Bad id' }, { status: 400 });
  }
  try {
    await deleteRequest(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
