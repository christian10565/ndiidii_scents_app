import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  verifyPassword,
  createSession,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  isLocked,
  recordFailure,
  clearAttempts,
  clientIp,
} from '@/lib/admin-auth';

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (isLocked(ip)) {
    return NextResponse.json({ ok: false, error: 'Too many attempts. Try again in a few minutes.' }, { status: 429 });
  }

  let password = '';
  try {
    password = String((await request.json())?.password ?? '');
  } catch {
    /* non-JSON body → wrong password */
  }

  if (!verifyPassword(password)) {
    recordFailure(ip);
    return NextResponse.json({ ok: false, error: 'Incorrect password' }, { status: 401 });
  }

  clearAttempts(ip);

  const store = await cookies();
  store.set(SESSION_COOKIE, createSession(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });

  return NextResponse.json({ ok: true });
}
