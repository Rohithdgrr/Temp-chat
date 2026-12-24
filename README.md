# TempChat

**Frictionless, temporary chat rooms and file sharing — no signup required.**

Create a room, share a 6-character code, link, or QR code, and chat with
messages, files up to 200 MB, and voice notes. Rooms and TempShare links expire
on their own and are removed by scheduled cleanup.

## Features

- **Instant rooms:** one request creates a room and takes you straight into chat;
  joining takes one request too. Invite sheet opens automatically in a new room.
- **Direct `/chat/CODE` links:** if you already joined on this device you go
  straight in; otherwise a join gate appears in place (no random/fabricated user
  IDs).
- **Fast sync without SSE:** the client polls a delta endpoint every 1.5 s while
  visible (10 s in background), catches up after reconnects, and updates in place
  after your own mutations.
- **All file types up to 200 MB:** images, video, audio, PDFs, documents,
  archives, and arbitrary binaries upload directly from the browser to private
  Cloudflare R2 storage with presigned PUTs, progress, cancel, and retry.
- **Voice notes:** record up to 5 minutes in the composer (WebM/MP4/Ogg depending
  on browser) and play them inline; cancel before sending.
- **Rich chat:** replies, emoji reactions, pinning, own-message deletion, typing
  and presence indicators, markdown with code highlighting, history loading,
  export as JSON or plain text, and a media/file panel.
- **TempShare:** anonymous file links at `/s/<id>` with local QR generation,
  native/clipboard sharing, and automatic 7-day expiry.
- **Light-first token theme:** optional dark mode, compact spacing, and message
  sounds; theme follows the device preference when set to "system".
- **Mobile-ready from 320 px:** `dvh`/`visualViewport` keyboard handling, safe
  areas, bottom sheets on phones, 44 px touch targets, 16 px inputs (no iOS
  zoom), and no hover-only actions.

## Architecture

```text
Browser (Next.js App Router, React)
  ├─ /create, /join ──POST /api/rooms/{create,join}──► Next.js route handlers
  ├─ /chat/[code] ──SSR bootstrap──► lib/rooms/bootstrap ──► PostgreSQL
  │      ├─ GET  /api/rooms/CODE/sync?after=&userId=   (1.5 s delta polling)
  │      ├─ POST /api/rooms/CODE/messages               (text / attachment)
  │      ├─ PATCH/POST/DELETE message actions           (react, pin, view, vote, delete)
  │      ├─ POST /api/rooms/CODE/files                  (presigned R2 PUT)
  │      └─ GET  /api/files/[id]?disposition=           (302 to short-lived R2 URL)
  ├─ /share ──POST /api/share/files ──PUT to R2──POST .../complete
  │      └─ /s/[id] resolves to signed R2 download
  └─ GET /api/cron/cleanup (Bearer CRON_SECRET) ── marks expired rooms,
        deletes expired/pending R2 objects and rows
```

- **Database:** PostgreSQL with Drizzle ORM (`lib/db/schema.ts`); Neon HTTP driver on `*.neon.tech`, `pg` for local PostgreSQL.
- **Storage:** private Cloudflare R2 bucket; no public bucket URLs are issued.
  Uploads/downloads use short-lived signed URLs.
- **No SSE/WebSocket infrastructure:** sync is a DB-backed delta poll with
  indexed `(room_id, updated_at)` queries, suitable for serverless deployments.

## Tech Stack

- Next.js 14 (App Router, Server Components) + React 18 + TypeScript
- Tailwind CSS with semantic CSS-variable design tokens
- Radix UI primitives (dialog/sheet, dropdown, popover, toast)
- Drizzle ORM + Neon PostgreSQL
- Cloudflare R2 via AWS SDK v3 presigner
- `react-markdown` + `remark-gfm` + `highlight.js`
- Vitest + Testing Library

## Getting Started

### Prerequisites

- Node.js 18+
- A PostgreSQL 14+ database (Neon for production, or local PostgreSQL for development)
- A private Cloudflare R2 bucket + API token (for file features)

### Setup

```bash
git clone https://github.com/Rohithdgrr/Temp-chat.git
cd Temp-chat
npm install
cp .env.example .env.local   # fill in values (see SETUP.md)
npm run db:push              # or apply drizzle migrations
npm run dev
```

Open http://localhost:3000. For full setup details (R2 CORS, migrations, cron,
troubleshooting), see [SETUP.md](./SETUP.md).

### Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon connection string, or any PostgreSQL URL for local development |
| `R2_ACCOUNT_ID` | For files | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | For files | R2 API token access key |
| `R2_SECRET_ACCESS_KEY` | For files | R2 API token secret |
| `R2_BUCKET_NAME` | For files | Private R2 bucket name |
| `NEXT_PUBLIC_APP_URL` | Yes | Public origin for links/CORS |
| `CRON_SECRET` | For cleanup | Bearer token for `/api/cron/cleanup` |

File uploads return `503 STORAGE_NOT_CONFIGURED` until the R2 variables are set.
Existing legacy Catbox messages remain readable/downloadable through the
allowlisted `/api/download` redirect.

## Scripts

```bash
npm run dev         # Start development server
npm run build       # Production build
npm run start       # Start production server
npm run typecheck   # TypeScript check (tsc --noEmit)
npm run lint        # Next.js ESLint
npm test            # Run Vitest once
npm run test:watch  # Run Vitest in watch mode
npm run db:generate # Generate Drizzle migration from schema
npm run db:push     # Push schema to database
npm run db:studio   # Drizzle Studio
```

## Tests

Unit tests cover pure libraries (`lib/files`, `lib/messages`,
`lib/validation`, `lib/code-generator`, client identity/upload/settings helpers),
hooks (room sync, upload queue, chat actions), key chat components, create/join
flows, and API route behavior. Run everything with:

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

## Security & Privacy

- **No accounts:** users are identified per room by a random UUID stored in
  `localStorage["tempchat:identity:<CODE>"]`; direct `/chat/CODE` links show a
  join gate instead of inventing an identity.
- **No end-to-end encryption:** the server and database can read message content
  to store, deliver, and export it.
- **Code-based access:** anyone with a room code/link can join, and anyone with
  a TempShare link or unguessable ID can download the file. Share only with
  people you trust.
- **File safety:** markdown is rendered without raw HTML, inline downloads are
  limited to safe MIME types, legacy download redirects use an exact host
  allowlist, and storage keys sanitize filenames.
- **Ephemeral data:** rooms expire (1 hour, 24 hours, or 7 days) and TempShare
  links after 7 days. `/api/cron/cleanup` marks expired rooms and deletes R2
  objects and expired/pending rows. Rooms/messages are kept after expiry so
  `/ended` summaries and exports still work. Deleted messages clear their
  content immediately.
- No third-party analytics or ad trackers.

## Limitations

- No end-to-end encryption; trust is based on unguessable codes/IDs and server
  access controls.
- Cleaning is scheduled, not instantaneous: expired objects/rows may remain
  briefly until the next cleanup run.
- TempShare uploads are anonymous; add edge rate limiting/Turnstile if you are
  exposed to abuse.
- Polling sync is designed for small groups/quick rooms; each visible client
  polls every 1.5 s.

## License

MIT
