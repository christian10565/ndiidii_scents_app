import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { verifySession } from '@/lib/admin-auth';
import { importCsv } from '@/lib/csv-import';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

/** POST — bulk import from a CSV paste. Body: { csv, kind: 'perfume' | 'oil' }. */
export async function POST(request: Request) {
  if (!(await verifySession())) return denied;
  const body = await request.json().catch(() => null);
  const csv = typeof body?.csv === 'string' ? body.csv : '';
  const kind = body?.kind === 'oil' ? 'oil' : 'perfume';

  if (!csv.trim()) return NextResponse.json({ error: 'Paste a CSV to import.' }, { status: 400 });
  if (csv.length > 5_000_000) {
    return NextResponse.json({ error: 'CSV too large (max ~5MB).' }, { status: 400 });
  }

  try {
    const result = await importCsv(csv, kind);
    if (result.imported > 0) revalidateTag('catalog', { expire: 0 });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
