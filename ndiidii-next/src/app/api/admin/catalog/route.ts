import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listPerfumes, listOils } from '@/lib/admin-db';

export async function GET() {
  if (!(await verifySession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const [perfumes, oils] = await Promise.all([listPerfumes(), listOils()]);
    return NextResponse.json({ perfumes, oils });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
