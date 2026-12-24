import { NextResponse } from 'next/server';
import { subscribe } from '@/lib/newsletter';

/** POST /api/newsletter/subscribe — add an email to the list (idempotent). */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email : '';
  if (!email.trim()) return NextResponse.json({ error: 'Email is required' }, { status: 400 });
  const out = await subscribe(email);
  if (!out.ok) return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
  return NextResponse.json({ ok: true, duplicate: out.duplicate });
}
