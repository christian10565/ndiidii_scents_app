'use client';

import { createAuthClient } from 'better-auth/react';

/**
 * Better Auth browser client. Same-origin by default, so it hits
 * /api/auth/* directly. Used by the login page, account nav, and sign-out.
 */
export const authClient = createAuthClient();
