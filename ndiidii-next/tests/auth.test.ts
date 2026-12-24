import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { getDb, closeDb } from '../src/db';

// Set env before auth.ts is imported (it calls getDb() at module load).
process.env.DATABASE_URL = (process.env.DATABASE_URL ?? '').replace(/\/ndiidii$/, '/ndiidii_test');
process.env.BETTER_AUTH_SECRET = 'test-secret-for-auth';

before(async () => {
  await getDb().execute(sql`TRUNCATE TABLE session, account, verification, "user" CASCADE`);
});

after(async () => {
  await closeDb();
});

test('sign up, sign in, and reject a wrong password', async () => {
  // Dynamic import (inside the test, after env is set) so auth.ts's
  // module-load getDb() reads the test URL.
  const { auth } = await import('../src/lib/auth');

  const up = await auth.api.signUpEmail({ body: { email: 'test@example.com', password: 'password123', name: 'Test' } });
  assert.ok(up.user, 'signUpEmail should return a user');
  assert.equal(up.user.email, 'test@example.com');

  const inOk = await auth.api.signInEmail({ body: { email: 'test@example.com', password: 'password123' } });
  assert.ok(inOk.user, 'signInEmail should return a user on correct password');

  await assert.rejects(
    () => auth.api.signInEmail({ body: { email: 'test@example.com', password: 'wrong' } }),
    'wrong password should be rejected',
  );
});
