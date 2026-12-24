import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listCategories, addCategory, renameCategory, deleteCategory } from '@/lib/categories';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

/** GET — all categories with product counts. */
export async function GET() {
  if (!(await verifySession())) return denied;
  try {
    return NextResponse.json({ categories: await listCategories() });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** POST — add a category. Body: { name }. */
export async function POST(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 60) {
    return NextResponse.json({ error: 'Enter a category name (max 60 chars).' }, { status: 400 });
  }
  try {
    await addCategory(name);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** PATCH — rename a category. Body: { id, name }. */
export async function PATCH(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: 'Bad id' }, { status: 400 });
  if (!name) return NextResponse.json({ error: 'Enter a category name.' }, { status: 400 });
  try {
    await renameCategory(id, name);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}

/** DELETE — remove a category (products carrying it are untagged). Body: { id }. */
export async function DELETE(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: 'Bad id' }, { status: 400 });
  try {
    await deleteCategory(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
