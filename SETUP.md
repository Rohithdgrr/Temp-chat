# TempChat Setup

This guide takes you from a fresh clone to a working local instance with
private Cloudflare R2 uploads, database migrations, and cleanup cron.

## 1. Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+: a Neon project (free tier works) for production, or a local
  PostgreSQL server for development (`*.neon.tech` URLs use the Neon HTTP
  driver; other PostgreSQL URLs use `pg`)
- A Cloudflare account with R2 enabled (for file uploads and TempShare)

## 2. Install Dependencies

```bash
npm install
cp .env.example .env.local
```

## 3. Configure Environment Variables

Fill in `.env.local`:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Neon connection string (`?sslmode=require`), or a local PostgreSQL URL such as `postgresql://postgres@127.0.0.1:5432/tempchat` |
| `R2_ACCOUNT_ID` | Cloudflare account ID (found in the dashboard URL) |
| `R2_ACCESS_KEY_ID` | R2 API token access key |
| `R2_SECRET_ACCESS_KEY` | R2 API token secret |
| `R2_BUCKET_NAME` | Private bucket name, e.g. `tempchat-files` |
| `NEXT_PUBLIC_APP_URL` | App origin, e.g. `http://localhost:3000` |
| `CRON_SECRET` | Long random string used as Bearer token for cleanup |

Notes:

- A public R2 URL is **not** used. New uploads/downloads go through short-lived
  signed URLs; the bucket stays private.
- Uploads return `503 STORAGE_NOT_CONFIGURED` until all four R2 variables are set.
- Generate `CRON_SECRET` with `openssl rand -hex 32` (or any long random value).

## 4. Create the Private R2 Bucket

1. Open the Cloudflare dashboard → **R2 Object Storage**.
2. Create a bucket, e.g. `tempchat-files`. Leave public access disabled (do not
   enable an `r2.dev` subdomain).
3. Create an **R2 API Token** with Object Read & Write access scoped to this
   bucket. Copy its Access Key ID and Secret Access Key into `.env.local`.
4. Copy `R2_ACCOUNT_ID` from the dashboard URL.

### Configure CORS (required for browser uploads)

Direct browser `PUT` uploads only work when the bucket allows CORS for your
origins. Edit the origins in `scripts/r2-cors.json` if your production domain
differs, then apply it to the bucket:

- Cloudflare Dashboard → R2 → your bucket → **Settings → CORS Policy → Add
  CORS Policy**, or use Wrangler:
  ```bash
  npx wrangler r2 bucket cors put tempchat-files --file scripts/r2-cors.json
  ```

The policy allows `PUT`, `GET`, and `HEAD`, the `content-type` header (required
by presigned uploads), and exposes `ETag`. Re-apply it whenever you add origins.

## 5. Database Setup

Push the schema directly from `lib/db/schema.ts`:

```bash
npm run db:push
```

For controlled environments or local PostgreSQL, apply the SQL migrations in
`drizzle/` instead:

```bash
# Example with psql
psql "$DATABASE_URL" -f drizzle/0000_moaning_electro.sql
psql "$DATABASE_URL" -f drizzle/0001_neat_phantom_reporter.sql
```

The upgrade migration (`0001_*`) is additive (new `files` and `share_files`
tables plus nullable/defaulted columns) so older app versions can keep running
during rollout and application rollback does not require dropping tables.

## 6. Cleanup Cron

Expired rooms are marked `ended`, and expired/pending R2 objects and rows are
deleted by:

```text
GET /api/cron/cleanup
Authorization: Bearer <CRON_SECRET>
```

- **Vercel:** add a cron job pointing at `/api/cron/cleanup` with the
  `Authorization` header set via your scheduler, or invoke it from a scheduled
  function. A daily schedule is enough for most deployments.
- **Other hosts / local testing:** schedule `curl` (or any HTTP client) with the
  same header. Example:
  ```bash
  curl -H "Authorization: Bearer $CRON_SECRET" \
    http://localhost:3000/api/cron/cleanup
  ```
- Without `CRON_SECRET` the route returns `503 CRON_NOT_CONFIGURED`; with a wrong
  or missing header it returns `401`.

## 7. Run Locally

```bash
npm run dev
```

Open http://localhost:3000:

1. Go to `/create` and create a room — you land in chat immediately and the
   invite sheet opens.
2. Open a second browser/incognito window and visit the invite link or `/join`
   with the 6-character code.
3. Try messages, reactions, pins, file uploads, voice notes, and `/share`.

Run the quality gates:

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Upload fails immediately with a CORS/network error | Bucket CORS missing or wrong origin/methods/headers. Apply `scripts/r2-cors.json` for your exact origin (scheme + host + port) and allow `content-type`. |
| `503 STORAGE_NOT_CONFIGURED` | One of `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` is missing; restart the dev server after editing `.env.local`. |
| `410 ROOM_EXPIRED` or redirect to `/ended` | The room passed its expiry time (1 hour / 24 hours / 7 days). Create a new room or export before expiry. |
| File preview/download link stops working after a while | Signed R2 URLs are short-lived (downloads 5 minutes, uploads 15 minutes). Reload the chat or click download again to get a fresh redirect. |
| `422 UPLOAD_NOT_FOUND` when sending a file message | The direct R2 upload did not complete before finalizing (aborted or interrupted). Retry the upload. |
| `401 UNAUTHORIZED`/`403` in chat | Your stored room identity is missing or stale (e.g. cleared storage or room reset). The chat clears the identity and shows the join gate; join again. |
| `Cannot connect to database` | Check `DATABASE_URL` and that PostgreSQL is running. For Neon ensure `?sslmode=require` and verify the project is active; for local PostgreSQL verify host/port/database. |
| Legacy Catbox file link shows unavailable | Legacy download redirects only allow `catbox.moe` / `catbox.to` hosts and the original object may have been removed externally. |

## Deployment Checklist

- [ ] R2 bucket created private; CORS applied for production and localhost origins
- [ ] All environment variables set in hosting provider (including `CRON_SECRET`)
- [ ] Migration `drizzle/0001_*.sql` applied to production database
- [ ] Cleanup cron scheduled with `Authorization: Bearer <CRON_SECRET>`
- [ ] Smoke test: create → join from invite link → send text/file/voice → reload →
      download → export → expire → `/ended?code=`; `/share` upload → `/s/<id>`
- [ ] Rollback plan: revert application code; additive schema tables/columns can
      remain. If cron misbehaves, disable the schedule without affecting chat.
