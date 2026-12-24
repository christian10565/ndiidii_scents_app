import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * Lazily-created Postgres client + Drizzle instance.
 *
 * The connection is opened on first use, not at import time, so importing this
 * module (e.g. for `schema` types) never throws when DATABASE_URL is unset.
 * Postgres.js `max` caps the pool; on the VPS one box runs both the app and
 * Postgres, so a small pool is plenty.
 */
let _client: ReturnType<typeof postgres> | null = null;
let _db: PostgresJsDatabase<typeof schema> | null = null;

export function getDb(): PostgresJsDatabase<typeof schema> {
  if (_db) return _db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Missing DATABASE_URL');
  _client = postgres(url, { max: 10, onnotice: () => {} });
  _db = drizzle(_client, { schema });
  return _db;
}

/** Close the pool so standalone scripts (seed/import) can exit cleanly. */
export async function closeDb(): Promise<void> {
  if (_client) {
    await _client.end();
    _client = null;
    _db = null;
  }
}

export { schema };
