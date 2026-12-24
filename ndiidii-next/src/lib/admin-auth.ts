import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Minimal admin auth: one shared password (ADMIN_PASSWORD env) → a signed,
 * HTTP-only session cookie. No user accounts — the owner and qualified staff
 * share one password. Per-person accounts / Supabase is a later decision.
 */

export const SESSION_COOKIE = 'ndiidii_admin';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function secret(): string {
  return process.env.ADMIN_PASSWORD ?? '';
}

function sign(data: string): string {
  return createHmac('sha256', secret()).update(data).digest('base64url');
}

/** Timing-safe compare of a submitted password against ADMIN_PASSWORD. */
export function verifyPassword(submitted: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false; // not configured → nobody gets in
  const a = Buffer.from(submitted);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Build a signed session token (payload.iat + HMAC). */
export function createSession(): string {
  const payload = JSON.stringify({ iat: Date.now() });
  return `${Buffer.from(payload).toString('base64url')}.${sign(payload)}`;
}

/** True when the request carries a valid, unexpired session cookie. */
export async function verifySession(): Promise<boolean> {
  if (!secret()) return false;
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  const [payloadB64, sig] = token.split('.');
  if (!payloadB64 || !sig) return false;

  let payload: string;
  try {
    payload = Buffer.from(payloadB64, 'base64url').toString('utf8');
  } catch {
    return false;
  }

  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  try {
    const data = JSON.parse(payload) as { iat?: number };
    if (typeof data.iat !== 'number') return false;
    if (Date.now() - data.iat > SESSION_TTL_SECONDS * 1000) return false;
  } catch {
    return false;
  }
  return true;
}

export { SESSION_TTL_SECONDS };

/* ----------------------------- rate limiting ----------------------------- */

const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

/** True when this IP has exceeded the failed-attempt limit and is locked out. */
export function isLocked(ip: string): boolean {
  const a = attempts.get(ip);
  if (!a) return false;
  if (Date.now() >= a.resetAt) {
    attempts.delete(ip);
    return false;
  }
  return a.count >= MAX_ATTEMPTS;
}

/** Record a failed attempt; after MAX_ATTEMPTS the IP is locked for LOCKOUT_MS. */
export function recordFailure(ip: string): void {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || now >= a.resetAt) {
    attempts.set(ip, { count: 1, resetAt: now + LOCKOUT_MS });
    return;
  }
  a.count += 1;
  if (a.count >= MAX_ATTEMPTS) a.resetAt = now + LOCKOUT_MS;
}

/** Clear the counter after a successful login. */
export function clearAttempts(ip: string): void {
  attempts.delete(ip);
}

/** Best-effort client IP from common proxy headers. */
export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}
