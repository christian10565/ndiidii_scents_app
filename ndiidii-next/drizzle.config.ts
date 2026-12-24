import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

/**
 * Drizzle migrations for the Ndiidii Postgres backend.
 *
 * `drizzle-kit generate` builds SQL from src/db/schema.ts without a live DB.
 * `drizzle-kit migrate` applies them — run it on the VPS after `npm run build`
 * and before `pm2 restart ndiidii` (see docs/BACKEND-MIGRATION-PLAN.md §2).
 */
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/ndiidii',
  },
});
