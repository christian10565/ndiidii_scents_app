import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { verifySession } from '@/lib/admin-auth';
import {
  createOil,
  createPerfume,
  deleteOil,
  deletePerfume,
  updateOil,
  updatePerfume,
} from '@/lib/admin-db';
import { coercePerfume, coerceOil } from '@/lib/admin-coerce';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
const bad = (msg: string) => NextResponse.json({ error: msg }, { status: 400 });

const revalidate = () => revalidateTag('catalog', { expire: 0 });

/** Update an existing product. Body: `{ kind, id, fields }`. */
export async function PATCH(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return bad('Bad id');
  if (!body?.fields || typeof body.fields !== 'object') return bad('Bad fields');

  try {
    if (kind === 'perfume') await updatePerfume(id, coercePerfume(body.fields));
    else if (kind === 'oil') await updateOil(id, coerceOil(body.fields));
    else return bad('Bad kind');
    revalidate();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** Create a product. Body: `{ kind, fields }`. */
export async function POST(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  if (!body?.fields || typeof body.fields !== 'object') return bad('Bad fields');

  try {
    if (kind === 'perfume') {
      const f = coercePerfume(body.fields);
      if (!f.name) return bad('Name is required');
      const id = await createPerfume(f as Parameters<typeof createPerfume>[0]);
      revalidate();
      return NextResponse.json({ ok: true, id });
    }
    if (kind === 'oil') {
      const f = coerceOil(body.fields);
      if (!f.name) return bad('Name is required');
      const id = await createOil(f as Parameters<typeof createOil>[0]);
      revalidate();
      return NextResponse.json({ ok: true, id });
    }
    return bad('Bad kind');
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** Delete a product. Body: `{ kind, id }`. */
export async function DELETE(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return bad('Bad id');

  try {
    if (kind === 'perfume') await deletePerfume(id);
    else if (kind === 'oil') await deleteOil(id);
    else return bad('Bad kind');
    revalidate();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
