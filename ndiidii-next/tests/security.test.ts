import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { getDb, closeDb } from '../src/db';
import { verifyPassword, createSession, isLocked, recordFailure, clearAttempts } from '../src/lib/admin-auth';
import { createPost, listPublishedPosts, listAllPosts } from '../src/lib/blog';
import { subscribe, listSubscribers } from '../src/lib/newsletter';

// Point at the test DB (getDb is lazy).
process.env.DATABASE_URL = (process.env.DATABASE_URL ?? '').replace(/\/ndiidii$/, '/ndiidii_test');

beforeEach(async () => {
  await getDb().execute(sql`TRUNCATE TABLE blog_posts, newsletter_subscribers RESTART IDENTITY CASCADE`);
});

after(async () => {
  await closeDb();
});

/* ---------------- admin auth ---------------- */

test('verifyPassword accepts only the exact admin password', () => {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) {
    // Unconfigured → nobody gets in, which is the safe default.
    assert.equal(verifyPassword('anything'), false);
    return;
  }
  assert.equal(verifyPassword(pw), true);
  assert.equal(verifyPassword('wrong-password'), false);
  assert.equal(verifyPassword(''), false);
});

test('createSession tokens are signed with the admin secret (tamper-proof)', () => {
  const token = createSession();
  const [payloadB64, sig] = token.split('.');
  assert.ok(payloadB64 && sig, 'token has payload.sig shape');
  const payload = Buffer.from(payloadB64, 'base64url').toString('utf8');
  const expected = createHmac('sha256', process.env.ADMIN_PASSWORD ?? '').update(payload).digest('base64url');
  assert.equal(sig, expected, 'signature matches HMAC(secret, payload)');
  // A tampered payload no longer matches its signature.
  const forged = `${Buffer.from('{"iat":0}').toString('base64url')}.${sig}`;
  const [fp, fs] = forged.split('.');
  const forgedExpected = createHmac('sha256', process.env.ADMIN_PASSWORD ?? '')
    .update(Buffer.from(fp, 'base64url').toString('utf8'))
    .digest('base64url');
  assert.notEqual(fs, forgedExpected, 'replayed signature does not validate a different payload');
});

test('login rate limit locks an IP after 5 failures, then clears on reset', () => {
  const ip = '203.0.113.7';
  assert.equal(isLocked(ip), false);
  for (let i = 0; i < 4; i++) recordFailure(ip);
  assert.equal(isLocked(ip), false, 'still open after 4 failures');
  recordFailure(ip);
  assert.equal(isLocked(ip), true, 'locked after 5 failures');
  clearAttempts(ip);
  assert.equal(isLocked(ip), false, 'unlocked after reset');
});

/* ---------------- blog (draft privacy, slug safety) ---------------- */

test('unpublished posts never appear in the public list', async () => {
  await createPost({ title: 'Live', body: 'public', published: true });
  await createPost({ title: 'Hidden', body: 'draft', published: false });
  const pub = await listPublishedPosts();
  assert.equal(pub.length, 1);
  assert.equal(pub[0].title, 'Live');
  assert.equal((await listAllPosts()).length, 2, 'admin list still sees the draft');
});

test('duplicate titles get unique slugs (no collision)', async () => {
  const a = await createPost({ title: 'My Post', body: 'hello' });
  const b = await createPost({ title: 'My Post', body: 'hello' });
  assert.equal(a.slug, 'my-post');
  assert.equal(b.slug, 'my-post-2');
  assert.notEqual(a.slug, b.slug);
});

/* ---------------- newsletter (validation, dedup) ---------------- */

test('newsletter rejects malformed emails and dedups case-insensitively', async () => {
  assert.equal((await subscribe('not-an-email')).ok, false);
  assert.equal((await subscribe('a@b.com')).ok, true);
  const again = await subscribe('A@B.COM');
  assert.equal(again.ok, true);
  assert.equal(again.duplicate, true);
  assert.equal((await listSubscribers()).length, 1);
});
