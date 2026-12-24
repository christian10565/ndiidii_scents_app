import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin-auth';
import { listCustomers } from '@/lib/customers';

const denied = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

/** GET — registered customers with order aggregates. */
export async function GET() {
  if (!(await verifySession())) return denied;
  try {
    return NextResponse.json({ customers: await listCustomers() });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
