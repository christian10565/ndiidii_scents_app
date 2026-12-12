import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { getDb } from '../db';
import * as schema from '../db/schema';

/**
 * Better Auth (email/password + optional Google OAuth), backed by Postgres via
 * the Drizzle adapter. `users`/`session`/`account`/`verification` live in
 * src/db/schema.ts.
 *
 * Google is wired only when GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET are set, so
 * the app runs email/password-only until the client creates the OAuth creds.
 */
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const auth = betterAuth({
  database: drizzleAdapter(getDb(), { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh the sliding expiry once a day
    freshAge: 60 * 5, // a session is "fresh" for 5 min (sensitive ops)
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5-min signed cookie — avoids a DB query per getSession/useSession
    },
  },
  rateLimit: {
    enabled: true, // production default; explicit here
    window: 10,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 10 },
      '/sign-up/email': { window: 60, max: 5 },
    },
  },
  ...(googleClientId && googleClientSecret
    ? { socialProviders: { google: { clientId: googleClientId, clientSecret: googleClientSecret } } }
    : {}),
});
