import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { getDashboardStats } from '@/lib/analytics';

export async function GET() {
  if (!(await verifySession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    return NextResponse.json(await getDashboardStats());
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
