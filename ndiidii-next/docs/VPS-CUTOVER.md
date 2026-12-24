# Production cutover — Postgres on the VPS

Moves the app from local Postgres (dev) to production Postgres on the Hostinger
VPS, then deploys the Postgres-backed build. Until this runs, prod still serves
the old sheet + Redis code.

## Assumptions

- VPS is Ubuntu/Debian (Hostinger default), `sudo` available over SSH.
- The app lives at `~/ndiidii_scents_app/ndiidii-next`, runs under pm2 as `ndiidii`.
- The catalog data is already in the **local** `ndiidii` DB (1091 perfumes / 368 oils).

## Steps

### 1. Install PostgreSQL

```bash
sudo apt update
sudo apt install -y postgresql postgresql-contrib
```

### 2. Create the DB + user

```bash
sudo -u postgres psql <<'SQL'
CREATE USER ndiidii WITH PASSWORD '<strong-password>';
CREATE DATABASE ndiidii OWNER ndiidii;
SQL
```

### 3. Set env vars on the VPS

In `~/ndiidii_scents_app/ndiidii-next/.env`, add the connection string and make
sure the existing secrets are present (ADMIN_PASSWORD, BETTER_AUTH_SECRET,
PAYSTACK_SECRET_KEY, GOOGLE_*):

```
DATABASE_URL=postgres://ndiidii:<strong-password>@localhost:5432/ndiidii
```

### 4. Pull + install

```bash
cd ~/ndiidii_scents_app/ndiidii-next
git pull
npm install
```

### 5. Run migrations

```bash
npm run db:migrate
```

### 6. Seed the catalog (one of the two)

**Option A — import from the sheet** (needs the Google service-account creds on the VPS):

```bash
npx tsx scripts/import-catalog.ts
```

**Option B — dump local, restore on VPS** (recommended — keeps Google creds off the VPS):

```bash
# on the dev machine (local Postgres is already seeded):
pg_dump -U postgres -d ndiidii --data-only \
  -t perfumes -t oils -t curated_sets -t curated_slots -f catalog.sql
scp catalog.sql <user>@<vps-ip>:~

# on the VPS:
sudo -u postgres psql -d ndiidii -f ~/catalog.sql
```

Option B is cleaner: the catalog is just rows, and it avoids shipping the
Google service-account key to the server. Re-run the import any time you want a
fresh sheet→DB reseed (it TRUNCATEs + re-inserts, so it's idempotent).

### 7. Build + restart

```bash
npm run build
pm2 restart ndiidii
```

### 8. Verify

- Storefront loads and product names come from Postgres.
- `/admin` login works and shows the catalog.
- A test order + gift card round-trip against the live DB.

## Gotchas

- **`db:migrate` must run before `pm2 restart`** — otherwise the app crashes on missing tables/columns.
- Postgres should stay bound to `localhost` only (default) — don't open port 5432 to the internet.
- **`BETTER_AUTH_SECRET` must match across environments** if you ever point two environments at shared user data, or sessions won't validate. For a fresh prod DB it just needs to be set.
- `DATABASE_URL` host is `localhost` because Postgres runs on the same box as the app.
- After the cutover is verified, delete the Vercel KV / Upstash Redis project (§5 of the migration plan) — nothing references it anymore.
