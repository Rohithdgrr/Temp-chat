# TempChat Upgrade Plan — All-File Transfer, Voice, Chat UI, Faster Rooms, Mobile

**Date:** 2026-12-24
**Status:** Ready for execution
**Scope:** One implementation plan covering storage/upload, real-time chat correctness, chat UI rebuild, room create/join speed, and mobile responsiveness.

**Goal:** TempChat reliably transfers any file type up to 200 MB (images, video, audio, PDFs, documents, archives, arbitrary binaries, voice notes), provides a coherent and accessible chat experience, creates/joins a room in a single API call with no interstitial screens, and works well from 320 px phones to desktop.

**Non-goals:** Accounts/login, end-to-end encryption, message editing, push notifications, video calls, room discovery, native apps, replacing Neon/Drizzle, or self-hosting infrastructure. Catbox stays only as a legacy download path for old messages; all new uploads use Cloudflare R2.

---

## 1. Audit Summary — What Is Broken Today

### Critical (features are visibly broken)

| Area | Finding | Where |
|---|---|---|
| Realtime | Chat page never opens `/stream` and never calls `/typing`; SSE route also registers each client twice and uses an in-memory broadcaster that cannot work across serverless instances. | `app/chat/[code]/page.tsx`, `app/api/rooms/[code]/stream/route.ts`, `lib/broadcaster.ts` |
| Reactions | Page POSTs to `/react` without `userId`, route requires it (403); client state shape `Record<string, string[]>` conflicts with DB/route shape `{ count, users }`; initial reactions are not loaded. | chat page lines ~558, `messages/[id]/react/route.ts`, `MessageBubble.tsx` |
| Delete | Client calls `DELETE /api/rooms/[code]/messages/[id]`; no `[id]` route exists. Collection DELETE expects `?id=` and performs no ownership/room check. | chat page, `messages/route.ts` |
| Identity | Chat page fabricates a random 8-char `localStorage.userId` when missing and uses it as a UUID FK; inserts fail or attribute messages incorrectly. A single global key also collides across rooms. | chat page lines 216-219 |
| Uploads | `/api/files/upload` buffers the whole file into server memory then proxies to Catbox; serverless request limit (~4.5 MB on Vercel) makes the advertised 200 MB impossible. No type/size/MIME coverage for arbitrary files, no room validation, no progress from server, upload logic duplicated twice in the page with fake `setTimeout` progress. | `app/api/files/upload/route.ts`, chat page |
| Message types | `MessageType` omits `"image" | "video" | "audio"`, which the upload route returns; `MessageBubble` is dark-theme-only (`text-white`, `bg-white/10`) on a light chat page. | `types/message.ts`, `MessageBubble.tsx` |

### High (UX, performance, security)

- **Create/join latency:** Create shows a whole "waiting" interstitial requiring a second click; join makes two sequential requests (`validate` → `join`) then navigates and fetches messages client-side. Create route retries unique-code collisions by string-matching `e.message` inside a loop.
- **Initial load waterfall:** Chat is a client page that first renders a spinner, then fetches messages, users, and timer data.
- **Navigation during render:** Chat page calls `router.push` during render when expired/missing.
- **Polling/refresh:** No delta sync; any future refresh must refetch up to 100 messages. Messages have no `updatedAt`, so edits/reactions/deletes cannot be synced incrementally.
- **Downloads:** MessageBubble downloads via `<a href>` to file host; `/api/download` only redirects and its allowlist uses `hostname.endsWith("catbox.moe")`, which accepts `evilcatbox.moe`. No `Content-Disposition: attachment`, so media opens instead of downloading.
- **Markdown/code rendering:** Markdown + regex syntax highlighting run inline for every bubble on every keystroke/render; large `EMOJIS` array lives inside `MessageBubble`; emoji picker dependency is installed but unused; chat page re-renders the whole list on each input change/pending update.
- **Duplicate pending messages:** Pending bubble and server message have unrelated IDs, causing duplicate keys/flash until manual replacement.
- **Unwired components:** `SettingsPanel`, `FilePanel` (both conflicting versions), `ExportDialog`, `useChat`, `useSse`, `FilePreview` exist but chat does not use them. `components/chat/FilePanel.tsx` and `components/chat/file-panel.tsx` differ only by case (dangerous on Windows/macOS checkouts).
- **Auto-scroll:** Every message change forces smooth scroll to bottom, fighting the user when reading history.
- **Validation:** Message POST does not check room expiry or user membership before insert (FK fails on bogus user); no zod validation for messages, reactions, files, joins; `type` and `metadata` are trusted from client. `vote` route lacks membership/room checks. Pin has no server route.
- **Presence:** `GET messages` counts all users ever created, not active users. No `leftAt` set anywhere.
- **Upload validation:** No MIME allowlist/denylist decision is needed (any file type is allowed), but filename/key sanitation and per-user quota/rate limiting are missing.

### Medium (mobile/accessibility/consistency)

- Header packs timer, user count, settings, and menu; overflows at 320 px.
- Join code inputs are six fixed `w-12` boxes with `gap-2`: 6×48 + 5×8 + card padding exceeds 320 px.
- Chat shell uses `h-screen` (mobile browser chrome jumps); no `100dvh`, safe-area insets, or `visualViewport` keyboard handling.
- File picker area uses `p-12`; drag-and-drop has no mobile equivalent / camera affordance; fixed queue overlaps input on short screens.
- Hover-only message actions are unusable on touch; tiny icon buttons violate 44 px targets; inputs below 16 px trigger iOS zoom.
- Duplicate `EmptyState` implementation in `MessageBubble` vs `EmptyState.tsx`; mixed gradient/heavy-shadow styles across pages.
- README/SETUP claim features (code execution removed; SSE, typing, export) that are not wired or not serverless-viable.
- `tailwind.config.ts` dark mode is class-based while chat uses hard-coded dark/light styles; theme settings cannot work consistently.

---

## 2. Target Architecture

```
/create ──POST /api/rooms/create──► room + user (one call) ──► router.replace('/chat/CODE?share=1)
/join?code=CODE ──POST /api/rooms/join──► room + user (one call) ──► router.replace('/chat/CODE')
/chat/CODE (Server Component) ──► SSR room + last 50 messages ──► <ChatRoom initial.../>
                                                                    │
   ┌────────────────────────────────────────────────────────────────┼─────────────────────────────┐
   │ useRoomSync (poll 1.5s visible / 10s hidden, immediate on focus/mutation)                     │
   │   GET /api/rooms/CODE/sync?after=<cursor>&userId=<id>                                          │
   │   → delta messages (updatedAt overlap, tombstones), presence, typing, cursor                  │
   ├────────────────────────────────────────────────────────────────┼─────────────────────────────┤
   │ Messages: POST /messages (text/attachment/voice, clientId idempotency)                        │
   │           DELETE /messages/[id], POST /react, /pin, /view, /vote                               │
   │           GET /messages?before= for older history                                              │
   ├────────────────────────────────────────────────────────────────┼─────────────────────────────┤
   │ Files: POST /rooms/CODE/files → R2 presigned PUT (15 min)                                     │
   │        browser ──XHR PUT (progress/abort/retry)──► Cloudflare R2 private bucket                │
   │        POST /messages with fileId → server HEAD-verifies R2, inserts message atomically       │
   │        GET /api/files/[id]?disposition=inline|attachment → 302 to 5-min signed R2 GET          │
   └────────────────────────────────────────────────────────────────┴─────────────────────────────┘
```

**Key decisions**

1. **Replace SSE with DB-backed delta sync.** In-memory SSE cannot fan out across serverless instances without a shared pub/sub. A 1.5 s visible-tab delta poll uses indexed queries and works on Vercel/Neon with zero new infrastructure. Mutations call `refreshNow()` after their own response so the acting user sees updates instantly. Remove `stream/route.ts`, `lib/broadcaster.ts`, `hooks/use-sse.ts`, and SSE-specific event types in the same change (no dual paths).
2. **R2 direct uploads are the only new upload path.** Private bucket, presigned PUT for 200 MB single-part upload (S3 single PUT limit is 5 GB, so 200 MB fits), signed GET redirects for playback/download. Delete the Catbox upload proxy. Keep legacy Catbox URLs readable through a hardened redirect helper only.
3. **Server is the source of truth for message metadata.** Clients never supply `url`, canonical `name/size/mime/kind`, or `senderName`. They send a `fileId`; the server verifies ownership and size against R2 and hydrates metadata.
4. **Identity is per room and UUID.** `localStorage["tempchat:identity:<CODE>"] = { userId, nickname, expiresAt }`. Never fabricate IDs. Direct `/chat/CODE` visits without identity show a join gate before enabling chat.
5. **Canonical message DTO uses ISO strings** so Server Components, API JSON, and client state all share one shape. No `Date` objects in client props.
6. **One canonical light-first design system with CSS variables**, optional dark theme, and a single set of chat components. Delete stale/duplicate components rather than reanimating them.

---

## 3. Canonical Contracts (define once, share everywhere)

### 3.1 Identity — `lib/client/identity.ts` (new, client-only helper)

```ts
export interface RoomIdentity {
  userId: string;
  nickname: string;
  expiresAt: string; // ISO
}
export function identityKey(code: string): string; // `tempchat:identity:${normalizeCode(code)}`
export function getRoomIdentity(code: string): RoomIdentity | null; // JSON.parse guarded; validates uuid + shape
export function saveRoomIdentity(code: string, identity: RoomIdentity): void;
export function clearRoomIdentity(code: string): void;
```

Rules: all writes go through `saveRoomIdentity`; remove all `localStorage.getItem/setItem("userId")` usage from pages. `normalizeCode` lives in `lib/code-generator.ts` (add export: uppercase, strip non `[A-Z2-9]`, require length 6).

### 3.2 Message and attachment types — `types/message.ts`

```ts
export type MessageType =
  | "text" | "system" | "file" | "voice" | "poll"
  | "image" | "video" | "audio";

export type AttachmentKind = "image" | "video" | "audio" | "file";

export interface Attachment {
  fileId: string;        // canonical R2-backed file
  name: string;
  size: number;
  mime: string;
  kind: AttachmentKind;
  durationMs?: number;   // voice/audio, client-recorded, server-clamped 0..86_400_000
}

export interface LegacyAttachment {
  url: string;           // old Catbox/public URL, rendered only through safe redirect / direct host
  name: string;
  size: number;
  mime: string;
  kind: AttachmentKind;
}

export interface MessageDTO {
  id: string;
  roomId: string;
  userId: string | null;
  senderName: string;
  type: MessageType;
  content: string;
  attachment: Attachment | LegacyAttachment | null;
  createdAt: string;     // ISO
  updatedAt: string;     // ISO
  deletedAt: string | null;
  replyToId: string | null;
  replyTo?: Pick<MessageDTO, "id" | "senderName" | "content" | "type" | "attachment"> | null;
  reactions: Record<string, { count: number; users: string[] }>;
  isPinned: boolean;
  isAnonymous: boolean;
  isBlurred: boolean;
  burnAfterReading: number;
  maxViews: number;
  viewCount: number;
  expiresAt: string | null;
  pollOptions: PollOption[] | null;
}
```

Notes:
- DB `metadata` for new attachment messages: `{ "attachment": Attachment }`; `type` is the attachment kind (`image|video|audio|file`) or `voice`. For legacy rows, `lib/messages/normalize.ts` maps the old `{ url, name, size, type }` or upload-route `{ fileUrl, fileName, fileSize, fileType }` shapes into `LegacyAttachment`; unknown/absent metadata → `null`.
- `reactions` wire shape stays `Record<emoji, { count, users }>` but the UI derives its own list from `message.reactions` (selected by `users.includes(userId)`), never from a separate page-level `reactions` state keyed by message id.
- Remove `SSEEvent`, `NewMessageEvent`, etc. from this file.

### 3.3 HTTP API (all under `app/api/`)

| Method & path | Request | Response | Rules |
|---|---|---|---|
| `POST rooms/create` | `{ nickname, expiryMinutes, maxUsers }` (`createRoomSchema`) | `201 { code, userId, nickname, expiresAt, maxUsers }` | Insert room with `onConflictDoNothing().returning()`, max 8 attempts, then user; cleanup room if user insert fails. |
| `POST rooms/join` | `{ code, nickname }` (`joinRoomSchema`) | `200 { code, userId, nickname, expiresAt, maxUsers }` | Single-step validate + capacity + insert. 404/410/403/409 JSON `{ error, code }`. Remove client use of `/validate`; delete route if no other caller. |
| `GET rooms/[code]/sync` | `?after=<ISO>&userId=<uuid>` | `{ cursor, serverTime, messages: SyncMessage[], users: PresenceUser[], room: { status, expiresAt } }` | 404/410 when missing/expired. `messages` filtered `updatedAt >= after - 1s`, ordered `updatedAt ASC, id ASC`, limit 200; deleted rows as `{ id, updatedAt, deletedAt }` tombstones. Updates caller `lastSeenAt` if older than 10s. |
| `GET rooms/[code]/messages` | `?before=<ISO>&limit<=50` | `{ messages: MessageDTO[], hasMore, nextBefore }` | Latest live messages ascending when no `before`; excludes deleted/expired; max 50. Used for older-history pagination. |
| `POST rooms/[code]/messages` | `{ userId, clientId, type, content, replyToId?, fileId?, durationMs? }` | `201 MessageDTO` (or `200` existing on idempotent replay) | Active room, active member, zod validation, idempotency via `(roomId, clientId)`, server hydrates attachment from `files` + R2 HEAD. |
| `DELETE rooms/[code]/messages/[id]` | `?userId=<uuid>` | `200 { id, deletedAt }` | Only sender (`message.userId === userId`) or room member if anonymous sender; soft delete + null content/metadata; set `updatedAt`. Remove collection `DELETE`. |
| `POST rooms/[code]/messages/[id]/react` | `{ emoji, userId }` | `200 MessageDTO` | Toggle for member; emoji 1–16 code units; updates `reactions` + `updatedAt`. |
| `POST rooms/[code]/messages/[id]/pin` | `{ userId, pinned }` | `200 MessageDTO` | Any active member toggles `isPinned`; updates `updatedAt`. |
| `POST rooms/[code]/messages/[id]/view` | `{ userId? }` | `{ deleted, views }` | Increment view; at `maxViews`, soft delete + return tombstone. |
| `POST rooms/[code]/messages/[id]/vote` | `{ optionId, userId }` | `200 MessageDTO` | Membership + same-room checks; updates `updatedAt`. |
| `POST rooms/[code]/typing` | `{ userId }` | `204` | Member check; sets `users.lastTypingAt = now()`. Client throttles to max once per 2 s. |
| `POST rooms/[code]/leave` | `{ userId }` | `204` | Sets `leftAt = now()`; called only on explicit Leave (keepalive fetch), not on pagehide; stale presence expires by TTL. |
| `POST rooms/[code]/files` | `{ userId, name, mime, size, durationMs? }` | `201 { fileId, uploadUrl, headers: { "Content-Type": mime }, expiresAt }` | Active room + member; size 1..`MAX_FILE_SIZE`; rate limit (≤10 presigns/min/user and ≤10 pending files/user); insert `files` row pending; presign R2 PUT for 900 s. |
| `GET files/[id]` | `?disposition=inline\|attachment` | `302` to signed R2 GET (300 s) | File ready, room not expired. Inline only for safe MIME (image except `image/svg+xml`, video, audio, `application/pdf`, `text/plain`); everything else forced `attachment` + `application/octet-stream`. Set RFC 5987 `Content-Disposition` via signed response override. |
| `GET download` (legacy) | `?url&name` | `302` | Keep only for legacy Catbox links; strict host allowlist (`hostname === "catbox.moe"` or endsWith `.catbox.moe`, same for `catbox.to`), `https:` only. |
| `GET rooms/[code]/export` | `?format=json\|txt` | file download | Wire existing `ExportDialog`; include attachment names/sizes, not binaries. |
| `GET cron/cleanup` | `Authorization: Bearer <CRON_SECRET>` | `{ deletedObjects, deletedRows }` | Mark expired rooms `ended`; delete R2 objects + `files` rows for expired rooms and pending files older than 2 h. |

Errors use `{ error: string, code?: string }`. Shared helpers in `lib/api/`: `requireRoom(code)` → active room or throws typed `ApiError(404|410)`, `requireMember(room, userId)` → user row or `ApiError(403)`, `jsonError(error)` mapping. Every mutation and file route goes through these helpers.

### 3.4 Sync payload details

```ts
type SyncMessage = MessageDTO | { id: string; updatedAt: string; deletedAt: string };
interface PresenceUser { id: string; nickname: string; lastTypingAt: string | null; }
```

- Active presence: `leftAt IS NULL AND (lastSeenAt IS NULL OR lastSeenAt > now() - interval '45 seconds')`. Creator is active after first sync updates `lastSeenAt`.
- Typing users: `lastTypingAt > now() - 4s`, excluding self; client filters again using local clock skew allowance.
- Client cursor starts from SSR-provided `initialCursor`. Each response's `cursor` = max `updatedAt` seen (or echoed `after`). Requests use `after = cursor - 2s` overlap; client upserts by id and compares `updatedAt`/`deletedAt`, so overlap is harmless and no row is missed due to commit-time races.
- `Cache-Control: no-store` on sync/messages; route `dynamic = "force-dynamic"`.

---

## 4. Phase-by-Phase Implementation Plan

Execute phases in order; each phase ends green (`npm run typecheck && npm run lint && npm test && npm run build`) and with its own commit(s). Checkboxes track tasks. Task IDs are referenced in commit messages.

### Phase 0 — Foundation: Schema, Validation, Helpers, Test Harness

**Outcome:** Additive DB migration, shared server guards, canonical DTO/normalizers, and a unit-test setup. No user-visible change yet.

- [x] **0.1 Add test tooling.** `package.json` devDependencies: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`. Scripts: `"test": "vitest run"`, `"test:watch": "vitest"`. Add `vitest.config.ts` with `@` alias and jsdom environment, `vitest.setup.ts` importing jest-dom. Keep tests under `lib/**/__tests__/*.test.ts` and `hooks/__tests__/*.test.ts(x)`.
- [x] **0.2 Extend `lib/code-generator.ts`.** Add `normalizeCode(input: string): string` (uppercase, strip everything outside `[A-Z2-9]`, slice 6); `isValidCode` uses it. Update all routes/pages to call `normalizeCode` instead of duplicating regexes.
- [x] **0.3 Schema migration (`lib/db/schema.ts`).**
  - `messages`: add `updatedAt` (`timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()`), `deletedAt` (`timestamp(..., { withTimezone: true })`), `clientId` (`uuid("client_id")`). Add composite indexes `messages_room_created_idx (room_id, created_at)`, `messages_room_updated_idx (room_id, updated_at)`, and unique index `messages_room_client_idx (room_id, client_id)` (Postgres allows multiple NULLs).
  - `users`: add `lastSeenAt`, `lastTypingAt` (timestamptz) and index `users_room_active_idx (room_id, left_at)`.
  - New `files` table in `lib/db/schema.ts`:
    ```ts
    export const files = pgTable("files", {
      id: uuid("id").primaryKey().defaultRandom(),
      roomId: uuid("room_id").references(() => rooms.id, { onDelete: "cascade" }).notNull(),
      userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
      messageId: uuid("message_id"), // set when attached; no FK to avoid circular cascade
      key: text("key").notNull().unique(),
      name: text("name").notNull(),
      size: integer("size").notNull(),          // max 200 MB fits int4
      mime: varchar("mime", { length: 255 }).notNull(),
      kind: varchar("kind", { length: 20 }).notNull(), // image|video|audio|file
      status: varchar("status", { length: 20 }).default("pending").notNull(), // pending|ready|attached
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
      completedAt: timestamp("completed_at", { withTimezone: true }),
      expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    }, (t) => ({
      roomIdx: index("files_room_idx").on(t.roomId),
      statusIdx: index("files_status_created_idx").on(t.status, t.createdAt),
      userIdx: index("files_user_idx").on(t.userId),
    }));
    ```
  - Generate and apply migration (`npm run db:generate`, then `npm run db:push` or SQL migration per environment). All changes are additive; existing rows get `updatedAt = now()`, `clientId = null`, `deletedAt = null`. Backfill `messages.updated_at = created_at` in the migration SQL for accurate ordering.
  - Add `FileRecord = typeof files.$inferSelect` export.
- [x] **0.4 Shared API guards — new `lib/api/errors.ts`, `lib/api/room-auth.ts`, `lib/api/http.ts`.**
  - `class ApiError extends Error { status: number; code: string }`.
  - `requireDb()`, `requireActiveRoom(code)` (normalizes code; 404 `ROOM_NOT_FOUND`; 410 `ROOM_EXPIRED` when `expiresAt <= now` or `status === "ended"`), `requireActiveMember(roomId, userId)` (403 `NOT_A_MEMBER`; accepts valid uuid only; checks `leftAt IS NULL`), `requireRoomMessage(room, messageId)` (404), `parseJson(request, schema)` (400 `INVALID_INPUT` with flattened issues), `handleApiError(error)` (ApiError → JSON, else log + 500 generic).
  - `lib/api/serialize.ts`: `toMessageDTO(row, replyTo?)` converting timestamps to ISO, normalizing metadata via `normalizeAttachment`, and mapping DB flags (`isPinned === 1`, `isAnonymous === 1`); `toLegacy` not needed.
- [x] **0.5 Validation schemas — extend `lib/validation.ts`.** `nicknameSchema` (trimmed 1–50, default `"Guest"`), `joinRoomSchema`, `createFileSchema` (`name` 1–255, `mime` 1–255 default `application/octet-stream`, `size` int 1..MAX_FILE_SIZE, `durationMs` optional int 0..86_400_000), `createMessageSchema` (strict object: `userId` uuid, `clientId` uuid, `type` enum, `content` max 4000 default `""`, `replyToId` uuid optional nullable, `fileId` uuid optional, `durationMs` optional int), `reactSchema` (`emoji` 1..16, `userId` uuid), `pinSchema`, `typingSchema`, `deleteQuerySchema` (`userId` uuid), `beforeQuerySchema`. Reject non-uuid IDs and oversized payloads with 400. Keep existing `createRoomSchema`; verify expiry is one of `EXPIRY_OPTIONS` values or 1..10080.
- [x] **0.6 Pure helpers with tests.**
  - `lib/messages/normalize.ts`: `normalizeAttachment(metadata: unknown): Attachment | LegacyAttachment | null`; handles canonical `{attachment}`, legacy `{url,name,size,type}` and `{fileUrl,fileName,fileSize,fileType}`, derives kind via `lib/files/classify.ts`. Never trusts arbitrary URLs for new attachments (only legacy keys).
  - `lib/files/classify.ts`: `classifyMime(mime, fileName): AttachmentKind`; MIME prefixes first, then extension fallback when MIME is empty or `application/octet-stream` (or for known audio extensions even if server gave generic type). Audio extensions: `mp3, wav, ogg, oga, opus, m4a, aac, flac, amr, weba`; video: `mp4, webm, mov, m4v, ogv, mkv, avi`; image: `jpg, jpeg, png, gif, webp, avif, bmp, heic, heif, svg`; otherwise `"file"`. `isInlineSafeMime(mime): boolean` (images except svg, video/*, audio/*, application/pdf, text/plain).
  - `lib/files/name.ts`: `sanitizeFileName(name)` (take basename across `/` and `\\`, strip control chars, trim, collapse whitespace, max 180 chars preserving extension, fallback `"file"`); `contentDisposition(name, disposition)` building `attachment; filename="fallback"; filename*=UTF-8''...` with quotes/CRLF stripped.
  - `lib/messages/reactions.ts`: pure `toggleReaction(current, emoji, userId)` returning new object; deletes key at count 0.
  - Tests: classify audio from `.m4a` with empty MIME; Unicode names; legacy metadata shapes; DTO ISO serialization; code normalization; reaction toggle. Target ≥ 15 cases.
- [x] **0.7 Remove dead constants.** Delete `ALLOWED_FILE_TYPES`, `SSE_RECONNECT_DELAY`, `SSE_POLL_INTERVAL`, `TYPING_TIMEOUT` from `lib/constants.ts` once usages are gone; keep `EXPIRY_OPTIONS`, `MAX_FILE_SIZE`, add `UPLOAD_URL_TTL_SECONDS = 900`, `DOWNLOAD_URL_TTL_SECONDS = 300`, `SYNC_INTERVAL_MS = 1500`, `PRESENCE_TTL_MS = 45_000`, `TYPING_TTL_MS = 4000`, `MAX_MESSAGE_LENGTH = 4000`.

**Phase 0 acceptance:** migration applies cleanly to an existing DB; `npm test` passes; no route behavior changed yet.

---

### Phase 1 — Storage and All-File Transfer (R2 Direct Upload, Downloads, Voice)

**Outcome:** Any file up to 200 MB uploads from the browser straight to R2 with real progress, cancellation, and retry; files can be previewed/downloaded safely; voice notes record and send. No request body ever carries file bytes through Next.js.

- [x] **1.1 R2 config and helpers.**
  - `lib/r2/client.ts`: `isR2Configured` requires account ID, access key, secret, **and** `R2_BUCKET_NAME`; export `R2_BUCKET = process.env.R2_BUCKET_NAME`; document private bucket (no public `r2.dev` URL needed).
  - Rewrite `lib/r2/presign.ts`:
    - `createUploadTarget({ roomId, fileId, name, mime })` → key `rooms/${roomId}/${fileId}/${sanitizeFileName(name)}`; `PutObjectCommand({ Bucket, Key, ContentType: mime })`; `getSignedUrl(..., { expiresIn: UPLOAD_URL_TTL_SECONDS })`; returns `{ key, uploadUrl, headers: { "Content-Type": mime } }`.
    - `headUploadedObject(key)` → `{ size, contentType }` from `HeadObjectCommand`; throws `ApiError(422, "UPLOAD_NOT_FOUND")` on 404.
    - `createDownloadUrl({ key, name, disposition, mime })` → `GetObjectCommand` with `ResponseContentDisposition: contentDisposition(name, disposition)` and `ResponseContentType` (inline-safe MIME or `application/octet-stream`); expires 300 s.
    - `deleteObjects(keys: string[])` using `DeleteObjectsCommand` in batches of 1000.
  - Update `scripts/r2-cors.json` to allow `PUT, GET, HEAD`, `AllowedHeaders: ["content-type"]`, `ExposeHeaders: ["ETag"]`, and configured app origins (no wildcard in production). Document applying it with `wrangler r2 bucket cors put <bucket> --file scripts/r2-cors.json` or dashboard; add `NEXT_PUBLIC_APP_URL` and `CRON_SECRET` to `.env.example`/SETUP.
- [x] **1.2 Presign endpoint — new `app/api/rooms/[code]/files/route.ts`.** `POST`: `requireDb`, `requireActiveRoom`, parse `createFileSchema` plus `userId`, `requireActiveMember`; count user's files created in last 60 s (≥10 → 429 `RATE_LIMITED`) and pending files (≥10 → 429 `TOO_MANY_PENDING`); classify kind; insert `files` row with `status: "pending"`, `expiresAt: room.expiresAt`; call `createUploadTarget`; if R2 not configured return 503 `STORAGE_NOT_CONFIGURED` and delete the row; return `201 { fileId, uploadUrl, headers, expiresAt }` with `Cache-Control: no-store`.
- [x] **1.3 Browser upload primitive — new `lib/client/upload.ts`.**
  ```ts
  export class UploadError extends Error { status?: number; retryable: boolean; }
  export interface UploadHandle { promise: Promise<void>; abort(): void; }
  export function putFileWithProgress(args: {
    file: Blob; uploadUrl: string; headers: Record<string, string>;
    onProgress: (percent: number) => void;
  }): UploadHandle;
  ```
  Implement with `XMLHttpRequest` (`xhr.upload.onprogress`, `xhr.onload`, `xhr.onerror`, `xhr.onabort`, timeout 30 min, `withCredentials = false`). Resolve only on 2xx. Map 0/network and 5xx to `retryable: true`; 403 (expired URL) to `retryable: false` at this layer (hook re-presigns once); 4xx otherwise non-retryable. Emit progress 0–100; caller shows "Finalizing…" once 100% before response.
- [x] **1.4 Finalize attachments in message POST.** In `app/api/rooms/[code]/messages/route.ts` (rewrite in Phase 2.3; implement the attachment branch now):
  - If `fileId`: load file row by id; must match `roomId`; `userId === file.userId` (otherwise 403); status `pending` or `ready`; status `attached` → 409 `FILE_ALREADY_SENT` unless idempotent `clientId` replay returns the existing message.
  - `headUploadedObject(file.key)`: verify `size === file.size` and size ≤ `MAX_FILE_SIZE`; MIME is not security-critical for storage, but if declared `Content-Type` differs, trust HEAD content type? Keep row's normalized MIME, reject only size mismatch (422 `UPLOAD_SIZE_MISMATCH`) or missing object.
  - Derive `kind` from file row; derive message `type`: if requested `type === "voice"` and kind is `audio` → `"voice"`; otherwise `kind`. `content = content.trim() || file.name`; metadata `{ attachment: { fileId, name: file.name, size: file.size, mime: file.mime, kind: file.kind, ...(durationMs ? { durationMs } : {}) } }`. Ignore any client-supplied attachment/url/name fields (zod strict rejects unknown keys).
  - After inserting message: update file `status: "attached", messageId, completedAt`. Idempotency: on `(roomId, clientId)` conflict return existing message with 200.
- [x] **1.5 File streaming/download route — new `app/api/files/[id]/route.ts`.** `GET`: uuid validate; load file + room; require room active; file status must be `attached` or `ready` (pending → 404); `disposition` query default `attachment`, `inline` only if `isInlineSafeMime(file.mime)`; call `createDownloadUrl`; return `NextResponse.redirect(url, 302)` with `Cache-Control: private, no-store` (signed URLs short-lived, do not cache). For inline, set `ContentType` only if inline-safe, else `application/octet-stream` + attachment. This route has no `userId` requirement because `<img>/<audio>/<video>` cannot send one; the unguessable room code + file UUID and active-room check are the access boundary (same as message API).
- [x] **1.6 Retire old upload path (after task 3.10 migrates `/share`).** `app/share/page.tsx` is the last caller of `/api/files/upload`; keep the old route until 3.10 ships. Then delete `app/api/files/upload/route.ts`, `app/api/files/presign/route.ts` (unused), and `lib/storage/catbox.ts` after confirming no imports (`grep -r "files/upload\\|uploadToCatbox\\|files/presign"`). Upgrade `/api/download/route.ts`: HTTPS-only, exact host allowlist (`hostname === "catbox.moe" || hostname.endsWith(".catbox.moe")`, same for `catbox.to`), respond 302 for legacy links only, never proxy. `MessageBubble` legacy downloads use this route; new attachments use `/api/files/[id]?disposition=attachment`.
- [x] **1.7 Upload queue hook — new `hooks/use-upload-queue.ts`.** State machine per item: `queued → requesting → uploading → finalizing → sent` | `error` | `canceled`. API:
  ```ts
  interface UploadItem {
    clientId: string; file: File; kind: AttachmentKind;
    previewUrl: string | null; progress: number;
    status: "queued" | "requesting" | "uploading" | "finalizing" | "error" | "canceled";
    error?: string; durationMs?: number; replyToId?: string | null;
    requestType?: "voice";
  }
  function useUploadQueue(opts: {
    roomCode: string; userId: string | null;
    onSent: (item: UploadItem, message: MessageDTO) => void;
  }): {
    items: UploadItem[];
    enqueue: (input: { file: File; durationMs?: number; requestType?: "voice"; replyToId?: string | null }[]) => string[];
    cancel: (clientId: string) => void;
    retry: (clientId: string) => void;
    dismiss: (clientId: string) => void;
  };
  ```
  - Validate size (`MAX_FILE_SIZE`) and non-empty before enqueue; cap concurrency at 2; run queue from `useEffect`.
  - Per item: POST `/files` → XHR PUT → POST `/messages` with `{ userId, clientId, type, content: "", replyToId, fileId, durationMs }` → call `onSent` and remove item after a short success state. On `403` presign expiry or retryable upload failure, retry once from presign; on failure mark `error` with human message; `retry` resets to `queued` with a fresh `clientId` only if the PUT never started, otherwise re-uses the same `clientId`/new presign (safe due to idempotency). `cancel` aborts XHR; keep item recoverable until dismissed; revoke `previewUrl` on removal/unmount. Create preview URL only for images/videos/audio.
  - Note: `File` from a recorded Blob is created as `new File([blob], name, { type: mime })`.
- [x] **1.8 Voice recorder — new `hooks/use-voice-recorder.ts` and `components/chat/VoiceRecorder.tsx`.**
  - Pick `MediaRecorder.isTypeSupported` in order: `audio/webm;codecs=opus`, `audio/webm`, `audio/mp4`, `audio/ogg;codecs=opus`; extension mapping (`webm`, `m4a`, `ogg`). Request mic only on user gesture; handle `NotAllowedError`/`NotFoundError` with inline message and a "Choose audio file instead" fallback. Collect chunks, `timeslice = 1000`, max duration 5 min (auto-stop), elapsed timer, cleanup all tracks on stop/cancel/unmount. Expose `{ status, elapsedMs, start, stopAndSend, cancel, error }`.
  - UI: composer mic button when input empty; during recording a compact bar replaces the textarea (red pulse dot, `0:12`, Cancel, Send). Blob → `new File([blob], \`voice-${Date.now()}.${ext}\`, { type })`, enqueue with `requestType: "voice"`, `durationMs: elapsedMs`, current reply target applied immediately. Enforce `MAX_FILE_SIZE`.
- [x] **1.9 Attachment UI components (pure presentation, used by bubbles in Phase 3).** `components/chat/attachments/AttachmentView.tsx`:
  - `ImageAttachment`: thumbnail `max-h-72 max-w-full rounded-xl object-cover`, `loading="lazy"`, click opens lightbox (Radix Dialog, Esc/backdrop close, focus trap, download button). `src = /api/files/${fileId}?disposition=inline` for canonical; legacy URL for legacy.
  - `VideoAttachment`: native `<video controls playsInline preload="metadata" className="max-h-80 w-full rounded-xl bg-black">` with source inline route; download button below.
  - `AudioAttachment`: native `<audio controls preload="metadata" className="h-10 w-full">` inside a styled card with icon, name, size; works for mp3/wav/ogg/m4a/aac/webm; `VoiceAttachment` uses same player with "Voice message · 0:12" label and compact width.
  - `FileCard`: type icon by kind/extension, truncated name (middle ellipsis or `line-clamp-1` + title), size (`formatBytes`), prominent 44 px Download button linking to `/api/files/${fileId}?disposition=attachment` (canonical) or `/api/download?...` (legacy), opens new tab with `rel="noopener noreferrer"`. Extension badge for unknown files (e.g. `ZIP`, `PDF`, `DOCX`).
  - All buttons `type="button"`, accessible labels, no nested interactive elements, light/dark tokens only.
- [x] **1.10 Cleanup route — new `app/api/cron/cleanup/route.ts`.** Verify `Authorization: Bearer ${CRON_SECRET}` (401 otherwise). Mark expired rooms `status = "ended"`. Select files of expired rooms plus `status = "pending"` older than 2 h; delete R2 objects in batches via `deleteObjects`, then delete `files` rows; return counts. Add `vercel.json` cron (daily) only if deploying on Vercel; document manual curl for other hosts. Do not delete rooms/messages so `/ended` stats and export still work.
- [x] **1.11 Tests.** Reducer/helper tests for classify/sanitize/content-disposition; queue hook test with mocked XHR/fetch (progress, cancel, retry once, finalize payload, no duplicate message on idempotent replay); voice recorder logic tests for MIME selection with mocked `MediaRecorder` (if feasible); API route unit tests for size/membership checks using mocked R2 helpers.

**Phase 1 acceptance**
- A 150–200 MB `.zip` or `.mp4` uploads directly to R2 in Chrome with smooth progress, can be cancelled mid-flight (no message created), retried after simulated network loss, and downloaded with original filename (`Content-Disposition: attachment`).
- Images, video, mp3, m4a, wav, ogg, pdf, zip, docx, and an arbitrary `.bin` all render as the correct card/player and download intact (byte-for-byte compare for a small binary).
- Voice note records in Chrome (webm) and Safari/iOS (mp4 fallback), plays inline for other participants, and respects cancel/5-minute cap.
- No network request to Next.js carries file bytes; no `catbox` or `r2.dev` public URL is generated for new uploads.
- 0-byte and >200 MB files are rejected client-side and server-side; non-member userId gets 403; expired room gets 410.

---

### Phase 2 — Sync, Message APIs, and Chat Actions

**Outcome:** All chat mutations work with validation and membership checks, other participants see updates within ~1.5 s without SSE, and failed/duplicate sends are recoverable. UI is rebuilt in Phase 3 against these endpoints.

- [x] **2.1 Sync endpoint — new `app/api/rooms/[code]/sync/route.ts`.**
  - `GET`: `requireActiveRoom(code)`; require `userId` query and `requireActiveMember`; validate `after` ISO if present (400 otherwise).
  - Presence touch: if `user.lastSeenAt` is null or older than 10 s, update `users.lastSeenAt = now()` before reading users.
  - Message delta: if `after` present, `where roomId = room.id AND updatedAt >= after - 2s ORDER BY updatedAt ASC, id ASC LIMIT 200`; if absent, latest 50 live messages ascending. Live rows serialize via `toMessageDTO` (with reply target snippets loaded in one batched query for `replyToId`s). Soft-deleted rows return tombstones `{ id, updatedAt, deletedAt }` only (content/metadata/reactions are already cleared).
  - Cursor: `serverTime = new Date().toISOString()` after the query. If 200 delta rows were returned, set `cursor` to the last row's `updatedAt` (so the next poll drains continuously); otherwise `cursor = serverTime`. Echo `after` when no rows and no cursor advancement needed.
  - Users: active as defined in §3.4, ordered by `joinedAt`; return `{ id, nickname, lastTypingAt }`. Room: `{ status, expiresAt }`. Header: `Cache-Control: no-store`.
  - Add `clientId: string | null` to `MessageDTO`/serializer (needed to reconcile optimistic sends).
  - Tests for cursor window overlap, tombstones, reply hydration, and 403 non-member.
- [x] **2.2 Rewrite message collection route — `app/api/rooms/[code]/messages/route.ts`.**
  - `GET`: `requireActiveRoom`; parse `before`/`limit` (`limit` default 50, max 50); query live, non-expired messages (`deletedAt IS NULL`, `expiresAt IS NULL OR expiresAt > now()`), `createdAt < before` when given, order `createdAt DESC, id DESC`, take `limit + 1`, reverse; hydrate replies; return `{ messages, hasMore, nextBefore: oldest.createdAt }`. Remove the old "latest 100 with userCount" response and client userCount logic.
  - `POST`: `requireActiveRoom`; parse `createMessageSchema`; `requireActiveMember`; if `clientId` already exists for room, return existing DTO with `200` (idempotent retry); when `fileId` present run the Phase 1.4 attachment verification/hydration; for text require non-empty trimmed content; verify `replyToId` belongs to same room and is not deleted (400 `INVALID_REPLY`); derive `metadata` server-side (`null` for text); `senderName = member.nickname`; insert with `updatedAt = now()`; on unique `(roomId, clientId)` race fetch existing and return 200; update file row `attached`/`messageId` if attachment; return `201 MessageDTO`. No broadcaster call.
  - `DELETE`: remove collection handler (moved to 2.3).
- [x] **2.3 Message item routes.**
  - **New `app/api/rooms/[code]/messages/[id]/route.ts`** `DELETE`: read `userId` query (zod uuid); active room + member; load message scoped to room + not deleted; allow only `message.userId === userId` (403 `NOT_YOUR_MESSAGE` otherwise); set `deletedAt = now()`, `updatedAt = now()`, `content = ""`, `metadata = null`, `reactions = {}`, `pollOptions = null`, `isPinned = 0`, `replyToId = null`; if the message had `files.messageId = id`, best-effort delete R2 object + `files` row; return `{ id, deletedAt }`. Client uses this route only; sync picks up tombstones.
  - **React** (`.../[id]/react/route.ts`): require active room/member/message-live; `emoji.trim()` 1–16 chars; use `toggleReaction` pure helper; set `reactions`, `updatedAt = now()`; return DTO. Remove broadcaster.
  - **New pin route** (`.../[id]/pin/route.ts`): `{ userId, pinned }`; active room/member/message-live; set `isPinned = pinned ? 1 : 0`, `updatedAt`; return DTO. Multiple pins allowed; UI shows a pinned strip with the most recently pinned/updated pinned message.
  - **View** (`.../[id]/view/route.ts`): require active room/member; increment `viewCount`, set `updatedAt`; when `maxViews > 0 && currentViews >= maxViews`, soft-delete + tombstone (and clean attachment file as in DELETE); return `{ deleted, views }`.
  - **Vote** (`.../[id]/vote/route.ts`): require active room/member and poll message live; validate `optionId`; toggle/replace vote using existing semantics, set `updatedAt`; return DTO. (API remains for completeness; poll creation is out of scope and no new composer poll UI is added.)
  - **Typing** (`.../typing/route.ts`): replace stub with `{ userId }` → active room/member → set `lastTypingAt = now()`; `204`. 60 s DB-level guard unnecessary; client throttles.
  - **Leave** (new `.../leave/route.ts`): `{ userId }` → active member → set `leftAt = now()`; `204`. Called only on explicit Leave, not on `pagehide` (avoids false leaves on reload/bfcache); stale presence expires by TTL.
- [x] **2.4 Remove SSE implementation.** Delete `app/api/rooms/[code]/stream/route.ts`, `lib/broadcaster.ts`, `hooks/use-sse.ts`; remove imports and SSE event types; grep for `broadcaster|useSse|use-sse|/stream` returns nothing. Remove `app/api/rooms/validate/route.ts` if join page was its only caller after Phase 4.
- [x] **2.5 Client sync hook — new `hooks/use-room-sync.ts`.**
  ```ts
  export type SyncStatus = "online" | "reconnecting" | "offline";
  export interface RoomSync {
    messages: MessageDTO[];
    users: PresenceUser[];
    typingUsers: PresenceUser[]; // users with lastTypingAt within TYPING_TTL_MS, excluding self
    room: { status: string; expiresAt: string } | null;
    status: SyncStatus;
    hasMore: boolean;
    isLoadingOlder: boolean;
    applyMessage(dto: MessageDTO): void;
    applyTombstone(id: string, deletedAt: string): void;
    patchMessage(id: string, patch: Partial<MessageDTO>): void;
    loadOlder(): Promise<void>;
    refresh(): void;
  }
  export function useRoomSync(args: {
    roomCode: string; userId: string | null;
    initialMessages: MessageDTO[]; initialCursor: string;
    enabled: boolean; onExpired: () => void; onNotFound: () => void;
  }): RoomSync;
  ```
  - Merge: keep `Map<id, MessageDTO>` in state; apply incoming live message only if `updatedAt >= existing.updatedAt`; tombstone removes the entry and any local `replyTo` references show unavailable snippet; resort by `(createdAt, id)`. Never replace a newer local optimistic patch with an older response.
  - Poller: recursive `setTimeout` (no overlapping requests), `AbortController` per request. Visible/focused tab interval `1500 ms`; hidden tab `10_000 ms`; immediate poll on `visibilitychange` → visible, `window.online`, and `refresh()`. On network error set `reconnecting`, back off 1.5 s → 3 s → 6 s → 10 s; success resets to `online`. `navigator.onLine === false` → `offline` until `online` event. Stop and abort on unmount/disabled.
  - Request uses `after = new Date(Date.parse(cursor) - 2000).toISOString()` (skip negative), merges all `messages`; if response had exactly 200 rows, immediately poll again with new cursor. On 410 call `onExpired`; 404 → `onNotFound`; 403 → stop and surface identity error (ChatRoom shows JoinGate).
  - `loadOlder()` fetches `GET /messages?before=<oldest createdAt>&limit=50`, prepends via merge, sets `hasMore = response.hasMore`; guard against concurrent calls.
  - On mount uses `initialMessages` and `initialCursor`; `initialCursor` from SSR is an ISO timestamp captured server-side after loading messages.
  - Hook tests with fake timers and mocked fetch: no overlapping polls, backoff, visibility interval switch, merge/tombstone/order, loadOlder.
- [x] **2.6 Chat mutations hook — new `hooks/use-chat-actions.ts`.**
  ```ts
  export interface PendingText {
    clientId: string; content: string; replyToId: string | null;
    status: "sending" | "failed"; error?: string;
  }
  export function useChatActions(args: {
    roomCode: string; userId: string; userNickname: string;
    sync: RoomSync; onRoomEnded: () => void;
  }): {
    pending: PendingText[];
    sendText(content: string, replyToId?: string | null): void;
    retryText(clientId: string): void;
    dismissPending(clientId: string): void;
    toggleReaction(message: MessageDTO, emoji: string): void;
    deleteMessage(message: MessageDTO): Promise<boolean>;
    togglePin(message: MessageDTO): void;
    notifyTyping(): void; // internally throttled to once per 2 s
    leave(): Promise<void>;
    markViewed(messageId: string): Promise<void>;
    vote(messageId: string, optionId: string): Promise<void>;
  };
  ```
  - `sendText`: trim, max 4000, generate `clientId = crypto.randomUUID()`, append pending, POST with `type: "text"`; on success `sync.applyMessage(dto)`, remove pending (also remove pending automatically when sync receives a message with the same `clientId`); on 4xx mark failed with server message; on network/5xx mark failed and retry uses the **same** `clientId` (idempotent).
  - `toggleReaction`: optimistic `sync.patchMessage` using `toggleReaction` helper; POST; on success `applyMessage(dto)`; on failure restore previous `reactions` and toast error.
  - `deleteMessage`: POST? no—DELETE; on success `sync.applyTombstone(id, deletedAt)`; return boolean for dialog closing; handle 403/404 with toast. `togglePin`: optimistic flip, rollback on error. `markViewed` / `vote`: call route, apply returned DTO/tombstone.
  - `leave`: `fetch('/leave', { method:'POST', keepalive:true, ... })` best-effort, `clearRoomIdentity(roomCode)`, navigate `/`.
  - Uses `fetch` wrapper `lib/client/api.ts` (`apiFetch<T>` throwing typed `ApiClientError`).
- [x] **2.7 Wire export compatibility.** Update `app/api/rooms/[code]/export/route.ts` to use `MessageDTO` attachment names/sizes and tombstone-free live messages; exclude deleted; keep JSON/TXT shape documented in README. No auth change (code is the capability), rate limit not required.

**Phase 2 acceptance:** Two browsers on the same room exchange text within 2 s; reactions/pins/deletes/typing/presence converge in both tabs; sending the same `clientId` twice creates one row; non-members get 403 on every mutation; expired rooms get 410; a browser going offline shows reconnecting and catches up on reconnect with no duplicates or lost messages.

---

### Phase 3 — Chat UI Rebuild

**Outcome:** A coherent, accessible, memoized chat UI built around the contracts from §3, replacing the 827-line client page and the 743-line bubble. All visible controls work; dead controls and duplicate components are removed.

- [x] **3.1 Design tokens and shared UI.** Audit `app/globals.css` / `tailwind.config.ts`; standardize on the existing shadcn-style HSL CSS variables (`background`, `foreground`, `card`, `card-foreground`, `muted`, `muted-foreground`, `border`, `input`, `ring`, `primary`, `destructive`) with light values as default and `.dark` overrides. Chat components use semantic classes only (`bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`) — no `text-white`, `bg-white/10`, gradient bubbles, or `bg-gray-100` hard-coded light-only colors. Add `@radix-ui/react-dropdown-menu` and `@radix-ui/react-popover` (Radix Dialog already installed). Add `lib/client/settings.ts` for sound/compact/theme settings (`localStorage["tempchat:settings"]`) and apply the theme class in a tiny client `ThemeSync` mounted in `app/layout.tsx` (or scoped to chat via `data-theme`); `color-scheme` follows theme.
- [x] **3.2 Server-rendered chat bootstrap.**
  - Replace `app/chat/[code]/page.tsx` with a Server Component (`export const dynamic = "force-dynamic"`). Normalize code; invalid → `notFound()`; missing DB → render `ServiceUnavailable` card; no room → `notFound()`; expired/`status === "ended"` → `redirect('/ended?code=' + code)` **during server render** (no `router.push` in render).
  - Add `lib/rooms/bootstrap.ts`: `loadRoomBootstrap(code)` uses `Promise.all` for room + latest 50 live non-expired messages, hydrates reply snippets, returns `{ room: { code, expiresAt, status }, messages: MessageDTO[], cursor: ISO }` where cursor is captured after the query. If any doc >50 messages, `hasMore` starts true when exactly 50 returned.
  - Render `<ChatRoom roomCode={code} expiresAt={...} initialMessages={...} initialCursor={...} />`.
  - Add `app/chat/[code]/loading.tsx` skeleton (header bar + alternating bubble placeholders, `aria-busy`) and `app/chat/[code]/not-found.tsx` friendly "Room not found / expired" with links to Create/Join. Add `error.tsx` for the route with retry.
- [x] **3.3 `components/chat/ChatRoom.tsx` (client orchestrator, target < 220 lines).**
  - On mount read identity with `getRoomIdentity(code)` (in `useEffect` to avoid hydration mismatch); while resolving show neutral shell; if absent render `<JoinGate roomCode expiresAt onJoined={saveRoomIdentity + setIdentity}/>` (Phase 4.4) instead of the chat. Once identity exists, enable sync and actions.
  - Own: reply target (`MessageDTO | null`), panel state (`invite`, `files`, `settings`, `export`, `menu`), image lightbox message, expired modal/redirect, compact/sound/theme settings, pending reactions/toasts. Auto-open InviteSheet when URL has `?share=1` (creator path) exactly once, then `router.replace('/chat/CODE')` to clean the URL.
  - Compose `useRoomSync`, `useChatActions`, `useUploadQueue` (onSent → `sync.applyMessage(dto)`), `useTimer(expiresAt)`. When `isExpired` or sync 410: stop polling, disable composer, show "Room expired" state briefly and `router.replace('/ended?code=' + code)` (effect, once). 404 during sync → show not-found state.
  - Layout: `div className="flex h-[100dvh] flex-col overflow-hidden bg-background text-foreground"` (Phase 5 upgrades to `--app-height`); `<ChatHeader/>`, optional `<PinnedBanner/>`/`<ConnectionBanner/>`, `<MessageList/>`, `<UploadQueue/>`, `<ChatInput/>`; all sheets/dialogs mounted conditionally so closed panels cost nothing.
  - Incoming sound: when a new message from another user arrives while enabled and document visible, play a short WebAudio beep (guard `AudioContext` creation in a user-gesture-resumed context; ignore failures). Respect `prefers-reduced-motion` and sound setting off by default on mobile? Default on after first interaction; keep simple and failure-tolerant.
- [x] **3.4 Header, invite, menu — `ChatHeader.tsx`, new `InviteSheet.tsx`, `RoomMenu` in ChatRoom or `ChatMenu.tsx`.**
  - `ChatHeader` props: `roomCode, expiresAt, userCount, users, connectionStatus, onInvite, onOpenFiles, onOpenMenu`. Height `h-14`, `border-b bg-card/95 backdrop-blur`, left: compact brand/back-to-home icon (or leave action inside menu), room code pill button (`ABC-123` mono, copy on click, check feedback, `aria-label="Copy room code"`), timer (`useTimer`; compact `1h 59m`/`45m`/`2d`, urgent red only under 5 min, hidden text on narrowest screens? keep icon + text `text-xs tabular-nums`), right: presence avatars stack max 3 + count (from active `users`), Invite primary button (icon + "Invite" label on `sm+`, icon-only with aria-label below), overflow `⋯` menu button (44 px). Connection status dot with `title`/sr-only text when reconnecting/offline.
  - InviteSheet (Radix Dialog, bottom sheet on mobile): formatted code, copy code, share URL `${origin}/join?code=${CODE}`, copy link, native Share button when `navigator.share` exists, QR via `QRCodeSVG` rendered only when open (`size=180`, white quiet zone) and only download/hide on request (optional), hint "Anyone with this link and code can join until [time]". Uses `aria-labelledby`.
  - Menu (Radix DropdownMenu): Invite people, Shared files (badge count of attachments), Export chat (opens existing `ExportDialog` controlled), Settings, Leave room (confirm dialog on mobile? simple confirm in dialog). All items 44 px row targets.
  - Delete/rewrite old `ChatHeader.tsx` props; remove timer/users/settings clutter.
- [x] **3.5 Message list and scrolling — new `components/chat/MessageList.tsx`, `hooks/use-sticky-scroll.ts`.**
  - Props: `messages, currentUserId, pending, onReact, onReply, onDelete, onPin, onRetryPending, onDismissPending, onLoadOlder, hasMore, isLoadingOlder, typingUsers, onReveal`, plus `scrollToMessageId` ref/callback. Wrap in `React.memo` with stable callbacks from ChatRoom/actions.
  - Grouping: day dividers (`Today`, `Yesterday`, localized date); consecutive same-sender messages within 5 minutes grouped (avatar/name shown on first group message for others; own messages no name/avatar; timestamp on group end); system messages centered pill; deleted messages never in list.
  - Render `<MessageBubble>` for each; pending text as own bubble with spinner/"Sending…" or "Failed · Retry/Dismiss" (stable temp key `pending-${clientId}`); typing indicator as a subtle left bubble with three bouncing dots + "Alice is typing…" (multiple names → "Alice and Bob are typing…"), `aria-live="polite"`.
  - Scroll logic (`use-sticky-scroll`): container ref; track `atBottom = scrollHeight - scrollTop - clientHeight < 80`; on first mount jump to bottom (`behavior:"auto"`); on own new message always scroll; on others' new message scroll only if `atBottom` (or was at bottom before update), else show floating "New messages ↓" button with count; clicking scrolls smooth. Prepend older history preserves `scrollHeight - scrollTop` offset via `useLayoutEffect`. No `scrollIntoView` on body.
  - History: top of list shows "Load earlier messages" button when `hasMore`, disabled spinner while loading; infinite-scroll optional via IntersectionObserver (sentinel near top); initial empty state uses single `EmptyState` (remove duplicate from MessageBubble) with invite CTA.
  - `role="log" aria-label="Messages" aria-live="off"` on list (typing/announcer handles SR); visually hidden announcer for new incoming messages while scrolled up.
- [x] **3.6 Message bubble and markdown — rewrite `components/chat/MessageBubble.tsx` (target < 300 lines) + new `components/chat/MarkdownContent.tsx`, `lib/client/emojis.ts` (or rely on picker).**
  - `React.memo` component with minimal props (`message, isOwn, showMeta, isPinned, currentUserId, onReact, onReply, onDelete, onPin, onOpenAttachment`). Use `content-visibility: auto` optional; no giant emoji array embedded.
  - Bubble styles via tokens: own `bg-primary text-primary-foreground`, others `bg-card border border-border text-card-foreground`, max-w `85%` mobile / `70%` desktop, rounded-2xl with small corner variation, no heavy gradients/shadows. System handled separately.
  - Content: own/others text; if attachment render `<AttachmentView attachment=... />`; caption below if content differs from file name; voice uses `VoiceAttachment`. Time (`Intl.DateTimeFormat` with hour/minute) + pin icon; edited not supported. Reply quote block: sender + truncated content or attachment type, click scrolls to original (`onJumpToMessage`); if reply target missing show "Original message unavailable".
  - Reactions: list from `message.reactions` entries; each pill shows emoji + count, `aria-pressed={users.includes(currentUserId)}`, `title` of users; click toggles; trailing smile button opens lazy `<EmojiPicker>` popover (adds reaction). Reaction pills min-height 32 px with 8px padding (44px touch wrapper if needed).
  - Actions: desktop toolbar visible on hover/focus-within (`opacity-0 group-hover:opacity-100 group-focus-within:opacity-100` but still focusable); touch (`@media (hover: none)` or pointer check via CSS variant) show a single persistent `⋯` button opening a DropdownMenu/ActionSheet (React, Reply, Pin/Unpin, Copy text, Delete if own). This avoids hover-only actions. Use `aria-label`s.
  - Markdown (`MarkdownContent` memoized by content): `react-markdown` + `remark-gfm`, `skipHtml`, custom `a` (`target=_blank rel="noopener noreferrer nofollow"`), `code` inline vs block; code blocks highlight with `highlight.js` only for detected/valid language and memoize? Wrap the whole component; lazy-load highlight.js? Keep simple: use `highlight.js/lib/core` with common languages registered in `lib/client/highlight.ts` and render highlighted HTML via `dangerouslySetInnerHTML` only on the escaped highlight result (highlight.js escapes input). Cap code block height with overflow-auto. No raw HTML from users.
  - Delete own message shows confirm dialog (`components/ui/dialog`) then calls `onDelete`; pin toggles; copy uses clipboard with toast. View/burn behavior: if message has `maxViews > 0` and is blurred, render "Tap to reveal" button calling `markViewed` once, then show content or tombstone (`onReveal`); if this flow is not present in existing composer, hide blurred flag UI and leave data intact (do not ship half-working controls). Poll rendering messages that already exist (from earlier feature) renders options using `message.pollOptions` with vote bars/buttons calling `vote`; no new poll creation UI.
  - Remove old mood picker, hidden file inputs, burn toggles, and any other dead controls from ChatRoom; keep functionality only where wired end-to-end.
- [x] **3.7 Composer, attach sheet, upload queue, emoji, voice — rewrite `ChatInput.tsx`; new `UploadQueue.tsx`, `EmojiPicker.tsx`, `AttachSheet.tsx`; keep `VoiceRecorder` from Phase 1.**
  - `ChatInput` owns its `text` state locally (so typing never re-renders message list); props: `onSend(text)`, `onTyping()`, `onPickFiles(files)`, `onOpenAttach`, `onSendVoice(file, durationMs)`, `replyTo`, `onCancelReply`, `disabled`, `compact`, `recording` state from `useVoiceRecorder` or compose VoiceRecorder inside. Auto-grow `<textarea rows=1>` max ~6 lines (measure `scrollHeight`, reset on send), maxLength 4000, `text-base` (16 px) on mobile, `enterKeyHint="send"`. Desktop: Enter sends, Shift+Enter newline; coarse pointer: Enter inserts newline and send button sends (detect pointer with `matchMedia("(pointer: coarse)")` once).
  - Controls: `+` attach button (44 px) opens AttachSheet (bottom sheet on mobile / popover desktop) with "Photos & files" (hidden `<input type=file multiple>` no `accept`), "Take photo/video" (`capture="environment"` input `accept="image/*,video/*"`), and "Voice note" hint; emoji button (44 px) toggles lazy `<EmojiPicker>` (use `next/dynamic` importing `emoji-picker-react`, render in bottom sheet on mobile / popover desktop; picking appends at cursor); send button (disabled when empty/disabled, 44 px) or mic button (when text empty and recorder supported) starts recording. Reply preview bar above row with sender, snippet, cancel `X`; Esc cancels reply.
  - Paste images/files from clipboard (`onPaste` files) and desktop drag/drop on ChatRoom root with a full-area drop overlay "Drop files to send" (hidden on touch devices). Any dropped/picked file goes to `uploadQueue.enqueue` with current `replyToId`; reset input value so same file can be picked again. Oversized/0-byte files show inline toast immediately (queue validates too).
  - `UploadQueue`: renders items in statuses queued–finalizing in a compact `max-h-44 overflow-y-auto` region between list and composer (never overlapping), each row: 40 px thumbnail/icon, truncated name, progress bar (`aria-valuenow`), percent/status ("Uploading…", "Finalizing…"), cancel button while active, Retry/Dismiss on error with error text. Completed items disappear into the message list (`onSent`), errors remain until dismissed/retried. On mobile show max 2 rows + "N more" expansion; all action buttons 44 px hit targets. Image/voice preview uses object URL; revoked on removal.
  - Voice: mic tap opens recording bar in place of textarea; timer `m:ss`, red dot, Cancel (discard) and Send; max 5:00; on stop blob → `uploadQueue.enqueue([{file, requestType:"voice", durationMs, replyToId}])`; recording errors shown inline with fallback "Choose audio file".
- [x] **3.8 Unified FilePanel, Settings, Export wiring.**
  - Delete both old `components/chat/FilePanel.tsx` and `components/chat/file-panel.tsx` (use `git rm` to handle case collision; verify `git ls-files components/chat` lists only the new file). Create one `components/chat/FilePanel.tsx`: props `{ open, onClose, messages, onJumpToMessage }`; derives attachments (canonical + legacy) sorted newest first; tabs All / Images / Audio / Files; rows show thumbnail/icon, name (truncated, title), size, sender/time, Download button (`/api/files/[id]?disposition=attachment` or legacy route); clicking a row closes panel and scrolls/opens corresponding message/lightbox; empty state "No files shared yet". Desktop: right-side drawer (`sm:inset-y-0 sm:right-0 sm:max-w-sm sm:rounded-l-2xl`), mobile: bottom sheet (`inset-x-0 bottom-0 max-h-[80dvh] rounded-t-2xl`), via Radix Dialog with focus trap. Loaded messages only (no extra API), includes pending uploads? No—only confirmed.
  - Rewrite `SettingsPanel.tsx` as sheet: Sound (toggle, plays test beep), Compact mode (toggle → ChatRoom passes `compact` to MessageList spacing), Theme (Light / Dark / System segmented control), and "Expire room now"? No leave is in menu; show room info (code, created expiry) + link to Help. Remove fontFamily/fontSize/bubbleStyle props and decorative controls that did nothing. Persist via `lib/client/settings.ts`; apply immediately.
  - Wire `ExportDialog` (existing component) from room menu; fix its button/icon colors for tokens; verify JSON/TXT download uses new export route. ExportDialog open state controlled by ChatRoom so menu closes before dialog opens.
  - Delete unused `components/chat/LoadingState.tsx` (replaced by route loading skeleton) and clean `components/chat/index.ts` exports. Keep `EmptyState.tsx` used by MessageList.
- [x] **3.9 Accessibility and rendering polish.**
  - All icon-only buttons have `aria-label`; dialogs have `DialogTitle`; menus keyboard-navigable via Radix; visible `focus-visible:ring-2` styles; color contrast ≥ 4.5:1 for text (check primary bubble text against primary); `aria-live` announcer for new messages, typing, connection lost/restored; `prefers-reduced-motion` disables bounce/pulse animations (Tailwind `motion-safe:`).
  - Memoization audit: MessageList + MessageBubble memoized; callbacks stable via `useCallback`; pending text passed separately from confirmed messages; upload progress isolated in UploadQueue so progress ticks don't re-render list; emoji picker, QR code, ExportDialog, FilePanel lazy-loaded via `next/dynamic` (`ssr:false`) where closed by default; MarkdownContent memoized. Confirm with React DevTools profiler: typing in composer causes zero MessageBubble renders; upload progress causes zero MessageBubble renders; incoming message renders only new bubble.
  - Empty/loading/error/expired states styled consistently; no layout shift when panels open (Dialog portal).

**Phase 3 acceptance:** Chat page shows server-rendered last messages immediately; composer works and scroll behaves (auto-scroll only at bottom); markdown/code/replies/reactions/pin/delete/typing/presence/lightbox/audio/video/file downloads all work from the UI; FilePanel, Invite, Settings, Export all open from the header; no dead buttons remain; keyboard-only navigation can send, react, reply, delete, and open/close every dialog; typing and upload progress do not re-render the message list.

- [x] **3.10 Migrate TempShare (`/share`) to R2 direct uploads (execute before 1.6 deletes the old upload route).**
  - Add `share_files` table (second additive migration): `id uuid pk defaultRandom`, `key text unique not null`, `name text`, `size integer`, `mime varchar(255)`, `kind varchar(20)`, `status varchar(20) default 'pending'` (`pending|ready`), `createdAt`, `completedAt`, `expiresAt` (default `now() + interval '7 days'`). Export `ShareFile`.
  - New routes: `POST /api/share/files` (`{name,mime,size}` → validate size 1..`MAX_FILE_SIZE`; insert pending; presign R2 PUT; return `{ id, uploadUrl, headers, expiresAt }`); `POST /api/share/files/[id]/complete` (HEAD R2 object, verify size, mark `ready`, return `{ id, name, size, mime, kind, downloadUrl: "/s/<id>", previewUrl: "/api/share/files/<id>?disposition=inline", expiresAt }`); `GET /api/share/files/[id]` (ready + not expired else 404/410; 302 to 300 s signed GET with `disposition` default `attachment`, inline only if safe); `GET /s/[id]` (thin alias → attachment download; used as the user-facing share link).
  - Rewrite upload portion of `app/share/page.tsx`: use `putFileWithProgress` + `createUploadTarget` endpoints (no fake `setInterval`, no `/api/files/upload`), show real progress, cancel, retry, and finalizing state. Store returned `{ id, name, size, mime, previewUrl, downloadUrl }`; copy/share/WhatsApp/Telegram share the absolute `${origin}/s/<id>` link; download uses `/s/<id>`. Replace `FilePreview` URL with `previewUrl` (inline) and `isPreviewable` from `classifyMime`. Render QR locally with `QRCodeSVG` pointing at the absolute share link instead of calling `/api/qr`; delete `app/api/qr/route.ts` if nothing else uses it.
  - Extend cron cleanup to delete `share_files` rows/objects that are expired or pending > 2 h.
  - Tests: share presign/complete validation, expiry 410, inline MIME downgrade for `text/html`/`image/svg+xml`.

**Phase 3.10 acceptance:** `/share` uploads a 150 MB file with real progress and cancel/retry, shows preview for safe media/text/PDF, and produces a `/s/<id>` link that downloads with the original filename until 7-day expiry. `/api/files/upload` and Catbox now have zero callers and can be deleted per 1.6.

---

### Phase 4 — Faster Room Creation and Joining

**Outcome:** Create and join each require one POST and one navigation, with no interstitial click, no validate→join sequence, no artificial delays, no fabricated identities, and the creator can share from inside the chat.

- [x] **4.1 Rewrite `POST /api/rooms/create` (single-statement room + user).**
  - Validate with `createRoomSchema` (nickname trimmed default `"Guest"`, expiry from allowed values, maxUsers 2..31).
  - Loop up to 5 attempts: execute one parameterized SQL statement (Drizzle `sql` template) that inserts the room with `ON CONFLICT (code) DO NOTHING RETURNING` and, in the same CTE, inserts the user selecting from the new room, returning `{ code, user_id, nickname, expires_at, max_users }`. A single statement is atomic (no orphan room if user insert fails) and one DB round trip. Use existing uuid defaults/`gen_random_uuid()`? `users.id` default comes from column default; in raw insert omit id so `defaultRandom()` applies. If no row is returned, retry with a new code; after 5 failures return 500 `CODE_GENERATION_FAILED`.
  - Return `201 { code, userId, nickname, expiresAt, maxUsers }`. Remove the misleading `roomId: room.code` field. Add `Cache-Control: no-store`.
- [x] **4.2 Rewrite `POST /api/rooms/join` (single-statement validate + capacity + insert).**
  - Body `{ code, nickname }` validated by `joinRoomSchema`; normalize code.
  - One SQL statement with `WITH joined AS (INSERT INTO users (room_id, nickname, last_seen_at) SELECT r.id, $nickname, now() FROM rooms r WHERE r.code = $code AND r.expires_at > now() AND r.status <> 'ended' AND (SELECT count(*) FROM users u WHERE u.room_id = r.id AND u.left_at IS NULL) < r.max_users RETURNING id, nickname, room_id) SELECT ... JOIN rooms ...`. Lock the room row (`FOR UPDATE` on the rooms select) to serialize concurrent joins against `maxUsers`.
  - If no row: run a diagnostic lookup and return 404 `ROOM_NOT_FOUND`, 410 `ROOM_EXPIRED`, or 403 `ROOM_FULL` with `{ error }`. Success returns `200 { code, userId, nickname, expiresAt, maxUsers }`.
  - Keep `POST /api/rooms/validate` only if another caller exists; otherwise delete it and its unused schema.
- [x] **4.3 Simplify creator flow — `app/create/page.tsx` + new `lib/client/identity.ts` usage.**
  - Remove `step === "waiting"` state, QR generation, share inputs, join-now click, and all imports used only by that screen.
  - On submit: POST `/api/rooms/create`; on success `saveRoomIdentity(code, { userId, nickname, expiresAt })`; `router.replace('/chat/' + code + '?share=1')`. On error show inline message and re-enable button. No `setTimeout`; button shows spinner while pending and is disabled against double submit.
  - Keep form fields (nickname optional, duration, max participants) with responsive tweaks deferred to Phase 5. Creator lands directly in the room with messages/empty state; ChatRoom auto-opens InviteSheet on `?share=1`.
- [x] **4.4 Simplify joiner flow — `app/join/page.tsx` + new `components/chat/JoinGate.tsx`.**
  - Delete the `/api/rooms/validate` fetch; after basic local validation (6 chars) send one `POST /api/rooms/join`. On success `saveRoomIdentity`, `router.replace('/chat/' + code)`. Remove `setTimeout(..., 100)` focus hacks where possible (autofocus first empty input via ref effect once).
  - If `getRoomIdentity(code)` already exists for the code when the page loads (including `?code=` prefill), show "Continue as <nickname>" that does `router.replace('/chat/' + code)` without calling join; user can still choose to join as a new guest via a secondary link if desired.
  - `JoinGate` (used inside ChatRoom for direct `/chat/CODE` links with no identity): modal/full-screen card with room code, nickname input, Join button → POST `/api/rooms/join` → `saveRoomIdentity` → call `onJoined(identity)`; show 403 room full / 410 expired inline; on expired call router `/ended?code=`. Do not refetch messages (ChatRoom already has SSR bootstrap). Handle nickname 1–50 chars; button disabled while submitting.
  - Navigation loading: Phase 3.2 `loading.tsx` gives immediate skeleton while chat RSC streams; optionally `router.prefetch('/chat/' + normalizedCode)` on code complete (cheap, no data leak beyond code holder).
- [x] **4.5 Remove old global identity behavior.** Grep for `localStorage.*userId` and ensure only `lib/client/identity.ts` remains. Chat page no longer creates random IDs; if sync returns 403 (e.g., stale/deleted user), ChatRoom clears identity and shows JoinGate.
- [x] **4.6 Tests.** Route tests for create collision retry (mock first insert returns no rows), join capacity/expiry errors, and response shapes; component tests for create redirect (mocked router) and JoinGate success; verify create/join pages make exactly one POST on happy path (mock fetch call count).

**Phase 4 acceptance:** Clicking Create lands in `/chat/CODE` with the invite sheet open after one POST and one navigation — no second click and no waiting screen. Joining from `/join?code=...` makes one POST (not two) and lands in chat. Direct `/chat/CODE` without identity shows the join gate, then enters without reload and without creating bogus user IDs. Manual timing on a warm local server: create click → chat interactive < 1.5 s; join click → chat interactive < 1.5 s (record actual numbers in PR).

---

### Phase 5 — Mobile Responsiveness and Touch Polish

**Outcome:** Every page is usable at 320 px wide, chat behaves like a native app on phones (fixed viewport, keyboard-aware, safe areas), and touch targets/controls replace hover/drag assumptions.

- [x] **5.1 Viewport and global CSS.**
  - In `app/layout.tsx`, export `viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#0b0f19" }] }` (do not disable zoom / maximumScale).
  - `app/globals.css`: `html, body { height: 100%; }`; avoid horizontal overflow on body (`overflow-x: hidden` only on marketing pages if needed, preferably fix offending elements); add utilities: `.safe-top { padding-top: env(safe-area-inset-top); }`, `.safe-bottom { padding-bottom: max(0.5rem, env(safe-area-inset-bottom)); }`, `.pb-safe` etc., `@media (prefers-reduced-motion: reduce)` neutralizer for decorative animations; `-webkit-tap-highlight-color: transparent` on interactive elements; `touch-action: manipulation` on buttons.
  - Replace `h-screen`/`min-h-screen` across app pages with `min-h-dvh` (`h-dvh` for chat). Tailwind 3.4 includes `dvh` utilities; for browsers lacking `dvh`, acceptable fallback via `supports` or `min-h-screen min-h-dvh` ordering.
- [x] **5.2 Keyboard-aware chat viewport — new `hooks/use-mobile-viewport.ts`.**
  - Sets `document.documentElement.style.setProperty('--app-height', vv.height + 'px')` from `window.visualViewport` on `resize` and `orientationchange` (rAF-throttled; use `vv.height` and offsetTop correction if needed); cleanup listener and variable. Apply `h-[var(--app-height,100dvh)]` on ChatRoom root plus `safe-top` padding. When keyboard opens, message list shrinks and composer stays visible; when closed, list regains height; if user was at bottom, keep them at bottom.
  - Focused input scroll: when composer textarea focuses, scroll message list to bottom only if previously near bottom (avoid jumping while reading); `enterKeyHint="send"`.
- [x] **5.3 Mobile chat layout.**
  - Header: `h-14`, `px-2 sm:px-4`, gap-1 on mobile; room code stays visible, timer compact (`text-xs`), hide Invite label below `sm` (icon button 44 px), user avatars max 2 below `sm`; no wrapping/overflow at 320 px. Use `min-w-0 flex-1` and `truncate` where needed.
  - Composer: container `border-t bg-card px-2 pt-2 sm:px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]`; textarea `text-base` (16 px) to prevent iOS zoom, `max-h-32 sm:max-h-40`; buttons 44×44 on touch (`h-11 w-11`), send button 44 px; upload queue as flex sibling with max height 30dvh and internal scroll; reply bar wraps/truncates; voice recording bar fits 320 px (cancel, timer, waveform/dot, send).
  - Message list: `px-3 sm:px-4`, bubble `max-w-[85%] sm:max-w-[70%]`, images `max-h-[60dvh] w-auto max-w-full`, video `max-h-[55dvh]`, audio player full width of bubble (min 220 px, max 320 px; use `min-w-0`). File cards wrap with download button never clipped (`min-w-0 flex-1`, truncate).
  - Touch actions: message action `⋯` button always visible/tappable (`opacity-70`, 44 px hit area via padding, visible icon 18 px); do not rely on hover. Reaction pills min-height 32 px; emoji picker bottom sheet `h-[45dvh]` on `<sm`, popover on desktop. Drag-drop overlay disabled on coarse pointers; AttachSheet opened from `+` is the mobile path.
  - Sheets/drawers: shared `SheetContent` styling (new `components/ui/sheet.tsx` built on Radix Dialog): mobile `fixed inset-x-0 bottom-0 max-h-[85dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]`, desktop `sm:inset-y-0 sm:right-0 sm:left-auto sm:max-w-md sm:rounded-l-2xl`; internal flex column with sticky header and scrollable body. Use for Invite, Files, Settings, AttachSheet, EmojiSheet, bubble action sheet. Lightbox full-screen with close button in safe area.
  - JoinGate: card `w-full max-w-sm mx-4`, respects viewport height with `max-h-[calc(var(--app-height,100dvh)-2rem)] overflow-y-auto`, inputs `text-base h-12`, button 48 px.
- [x] **5.4 Fix join/create/marketing pages at 320 px.**
  - `app/join/page.tsx`: code inputs in `grid grid-cols-6 gap-1.5 w-full max-w-xs mx-auto`; each `w-full min-w-0 h-14 px-0 text-center text-xl font-mono` (no fixed `w-12`); paste still works; error text wraps; nickname and button `h-12`, button full width; page `min-h-dvh p-4`.
  - `app/create/page.tsx`: duration options `grid grid-cols-3 gap-2` with `p-2.5 sm:p-4` and `text-xs sm:text-sm`; participants stepper uses 44 px buttons; card `p-4 sm:p-6`; page `min-h-dvh p-4`; long error text wraps.
  - `app/page.tsx`: hero headings scale (`text-3xl sm:text-5xl`), CTA buttons stack full-width below `sm`, feature grids `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`, nav links usable at 320 (no overflow); check screenshots.
  - `app/share/page.tsx`: single column, upload drop area `p-6 sm:p-12` with tap-to-choose on touch, buttons stack, share link box wraps (`break-all`), QR modal fits `max-w-[90vw]`; `min-h-dvh`. `components/file-preview.tsx` previews responsive (`max-h-[70dvh]`, controls wrap on 320).
  - `app/ended/page.tsx` and legal/help pages: `min-h-dvh`, responsive padding, grids stack; ensure no fixed-width elements overflow.
- [ ] **5.5 Touch and accessibility QA.** Verify all interactive targets ≥ 44×44 CSS px on mobile (buttons, reaction pills may use 32 visual + padded hit area, menu rows, file download, dialog close); run axe/Lighthouse accessibility checks; check focus order and dialog focus return; ensure bottom sheets scroll internally and lock background scroll (Radix handles).
- [ ] **5.6 Device/viewport test matrix (manual, documented in PR).** 320×568 (small phone, browser + keyboard), 360×640, 390×844 (iPhone Safari), 412×915 (Android Chrome), 768×1024 (tablet/portrait), 1440×900 (desktop). For each: `/`, `/create`, `/join?code=...`, `/chat/CODE` (empty, 50 messages, attachments, voice recording, keyboard open, invite sheet, file panel, settings, emoji, lightbox), `/share`, `/ended`. Verify no horizontal scroll (`document.documentElement.scrollWidth <= innerWidth`), composer visible with keyboard open, header fits, no clipped buttons.

**Phase 5 acceptance:** At 320 px every page has no horizontal overflow; chat composer/header remain usable with the mobile keyboard open; sheets are bottom sheets on phones and side drawers/popovers on desktop; all actions work by tap without hover or drag; storage/attachment controls meet 44 px targets; iOS does not auto-zoom inputs.

---

### Phase 6 — Cleanup, Documentation, Verification, and Release

**Outcome:** No dead/duplicate code or stale docs, all checks pass, and the rollout is safe/reversible.

- [x] **6.1 Dead-code removal and import audit.**
  - Deleted files expected by the end: `app/api/rooms/[code]/stream/route.ts`, `lib/broadcaster.ts`, `hooks/use-sse.ts`, `hooks/use-chat.ts` (replaced by `use-room-sync`/`use-chat-actions`), `app/api/files/upload/route.ts`, `app/api/files/presign/route.ts`, `lib/storage/catbox.ts`, `components/chat/file-panel.tsx`, old `components/chat/FilePanel.tsx` (replaced by the single new file), `components/chat/LoadingState.tsx`, `app/api/rooms/validate/route.ts` (if unused), `app/api/qr/route.ts` (if unused after 3.10).
  - Run `grep -rn "broadcaster\\|useSse\\|use-sse\\|/stream\\|files/upload\\|files/presign\\|uploadToCatbox\\|localStorage.*userId\\|router.push" app components hooks lib` and resolve every stale reference. `router.push` during render must have zero matches; navigation happens only in handlers/effects.
  - Verify `git ls-files components/chat` has no case-colliding names; verify `components/chat/index.ts` exports only current components; remove unused deps only if truly unused (`emoji-picker-react` is used; keep `qrcode`/`qrcode.react` as needed by share/invite).
- [x] **6.2 Documentation.**
  - Update `README.md`: accurate feature list (all file types up to 200 MB, voice notes, R2 direct upload, 1.5 s polling sync, reactions/replies/pin/delete/files/export, mobile), architecture diagram (text), local setup, test commands, limitations (no E2E encryption, code-based access, room expiry, 7-day TempShare).
  - Update `SETUP.md`: required env vars (`DATABASE_URL`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `NEXT_PUBLIC_APP_URL`, `CRON_SECRET`); remove Catbox/R2 public URL as required values (legacy links only); step-by-step R2 private bucket + CORS (`scripts/r2-cors.json`), migration commands, cron setup, troubleshooting (403 CORS, 503 storage not configured, 410 expired, signed URL expiry). Update `.env.example` accordingly.
  - Update `app/help/page.tsx` FAQ copy for file types/size, voice recording, 200 MB, sync/reconnect, and remove claims of unsupported features; review `app/privacy/page.tsx`/`terms/page.tsx` wording about storage provider (Cloudflare R2) and retention/cleanup windows.
- [ ] **6.3 Automated verification.**
  - Commands: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` — all must pass with no new warnings. Add scripts if needed (`test` already added in 0.1).
  - Unit/component coverage: `lib/files`, `lib/messages`, `lib/validation`, `lib/client/identity`, `hooks/use-room-sync`, `hooks/use-upload-queue`, `hooks/use-chat-actions`, `JoinGate`, `ChatInput` keyboard behavior, `UploadQueue` states, create/join pages call counts. Target ≥ 80% on new pure logic/hooks (not a vanity gate for untouched legacy UI).
  - API smoke via curl against local dev + Neon branch: create → join second user → send text → sync delta → reaction → pin → file presign/upload via `curl -X PUT` → message finalize → download redirect → delete tombstone → leave; share presign/complete/download; cron with/without secret (401 vs 200).
- [ ] **6.4 Manual end-to-end matrix (two browser contexts + one phone).**
  - **Room lifecycle:** create (no waiting screen, invite auto-opens) → copy link/share → second user joins from link (one request) → both chat within 2 s → presence count updates → creator leaves (count drops) → expiry countdown → expired redirects `/ended?code=`.
  - **Files:** upload simultaneously from both users (2 concurrent per client); image lightbox; video/audio inline playback; PDF/zip/docx/binary cards + download; voice note record/cancel/send/play; 200 MB boundary (or largest feasible test file, assert R2 direct request) and >200 MB rejection; cancel mid-upload leaves no message; retry after offline; legacy Catbox message still renders/downloads.
  - **Chat controls:** markdown/long text/code block/links; reply chain; reaction toggle + sync; add reaction via emoji picker; pin/unpin; delete own only (no delete action on others); copy; load older history; export JSON/TXT; file panel filter/download; settings theme/compact/sound; invite QR scans to `/join?code=`.
  - **Failure modes:** offline banner/catch-up; two tabs same user (reaction/pin converges); expired token/reload; direct `/chat/CODE` without identity (JoinGate); invalid/expired/full room; database not configured; R2 not configured; clipboard unavailable.
  - **Mobile:** matrix from 5.6; real iOS Safari voice recording and keyboard; Android Chrome keyboard; safe areas on notched device.
  - Record results in the PR description with device/browser versions.
- [ ] **6.5 Performance checks.**
  - Measure create and join: browser Network shows one POST + one RSC navigation; no second click; report local/Neon timings. Target warm API p50 < 300 ms, click → interactive chat < 1.5 s on broadband desktop and < 2.5 s on 4G mobile.
  - Verify SSR HTML for `/chat/CODE` includes initial message text (view source / curl).
  - React Profiler: typing in composer and upload progress produce zero MessageBubble renders; incoming single message renders one new bubble; opening emoji/panel lazily loads its JS chunk (check Network).
  - Lighthouse mobile on `/`, `/create`, `/join` (and chat with seeded messages): Accessibility ≥ 95, no horizontal overflow, no layout shift from header/composer; aim Performance ≥ 85 on static pages.
- [ ] **6.6 Rollout and rollback.**
  - Prerequisites before deploying: R2 bucket created private, CORS applied for production + localhost origins, all env vars set in hosting provider, migration applied to production DB, `CRON_SECRET` configured, cron scheduled (if supported). Keep the old Catbox upload route only until the R2 build is verified in preview; then deploy 1.6 removal.
  - Deploy phases as separate PRs/commits mapped to Phases 0–6 (or one PR with phase commits); run smoke 6.3 against the preview deployment (Neon branch or staging room).
  - Rollback: application revert only; schema changes are additive and nullable/defaulted so prior code continues to read the tables (prior code ignores new tables/columns). Keep `files`/`share_files` rows; objects in R2 remain reachable via DB if needed. If cron causes issues, disable cron without affecting chat.

---

## 5. File Change Map (summary)

### New files
- Client libs: `lib/client/identity.ts`, `lib/client/api.ts`, `lib/client/upload.ts`, `lib/client/settings.ts`
- Shared libs: `lib/api/errors.ts`, `lib/api/room-auth.ts`, `lib/api/http.ts`, `lib/api/serialize.ts`, `lib/rooms/bootstrap.ts`, `lib/files/classify.ts`, `lib/files/name.ts`, `lib/messages/normalize.ts`, `lib/messages/reactions.ts`, `lib/client/highlight.ts`
- Hooks: `hooks/use-room-sync.ts`, `hooks/use-chat-actions.ts`, `hooks/use-upload-queue.ts`, `hooks/use-voice-recorder.ts`, `hooks/use-sticky-scroll.ts`, `hooks/use-mobile-viewport.ts`
- Chat UI: `components/chat/ChatRoom.tsx`, `components/chat/MessageList.tsx`, `components/chat/MarkdownContent.tsx`, `components/chat/InviteSheet.tsx`, `components/chat/ChatMenu.tsx`, `components/chat/JoinGate.tsx`, `components/chat/UploadQueue.tsx`, `components/chat/EmojiPicker.tsx`, `components/chat/AttachSheet.tsx`, `components/chat/VoiceRecorder.tsx`, `components/chat/attachments/AttachmentView.tsx`
- UI primitives: `components/ui/sheet.tsx` (built on Radix Dialog)
- Routes: `app/api/rooms/[code]/sync/route.ts`, `app/api/rooms/[code]/typing/route.ts`, `app/api/rooms/[code]/leave/route.ts`, `app/api/rooms/[code]/messages/[id]/route.ts`, `app/api/rooms/[code]/messages/[id]/pin/route.ts`, `app/api/rooms/[code]/files/route.ts`, `app/api/files/[id]/route.ts`, `app/api/share/files/route.ts`, `app/api/share/files/[id]/route.ts`, `app/api/share/files/[id]/complete/route.ts`, `app/s/[id]/route.ts`, `app/api/cron/cleanup/route.ts`
- Route states: `app/chat/[code]/loading.tsx`, `app/chat/[code]/not-found.tsx`, `app/chat/[code]/error.tsx`
- Tests/config: `vitest.config.ts`, `vitest.setup.ts`, tests under `lib/**/__tests__`, `hooks/__tests__`, `components/**/__tests__`, route tests

### Modified files
- `lib/db/schema.ts` (+ migration files), `lib/r2/client.ts`, `lib/r2/presign.ts`, `lib/code-generator.ts`, `lib/validation.ts`, `lib/constants.ts`, `types/message.ts`
- Routes: `app/api/rooms/create/route.ts`, `app/api/rooms/join/route.ts`, `app/api/rooms/[code]/messages/route.ts`, `app/api/rooms/[code]/messages/[id]/react/route.ts`, `.../view/route.ts`, `.../vote/route.ts`, `app/api/rooms/[code]/export/route.ts`, `app/api/download/route.ts`, `scripts/r2-cors.json`
- Pages: `app/chat/[code]/page.tsx` (replaced with server component), `app/create/page.tsx`, `app/join/page.tsx`, `app/share/page.tsx`, `app/ended/page.tsx`, `app/page.tsx`, `app/layout.tsx`, `app/help/page.tsx`, `app/globals.css` (plus small responsive passes on legal pages)
- Components/hooks: `components/chat/ChatHeader.tsx`, `components/chat/ChatInput.tsx`, `components/chat/MessageBubble.tsx`, `components/chat/EmptyState.tsx`, `components/chat/SettingsPanel.tsx`, `components/chat/FilePanel.tsx` (canonical rewrite), `components/chat/export-dialog.tsx`, `components/chat/index.ts`, `components/file-preview.tsx`
- Docs/config: `package.json`, `README.md`, `SETUP.md`, `.env.example`, `vercel.json` (if Vercel)

### Deleted files
- `app/api/rooms/[code]/stream/route.ts`, `lib/broadcaster.ts`, `hooks/use-sse.ts`, `hooks/use-chat.ts`, `app/api/files/upload/route.ts`, `app/api/files/presign/route.ts`, `lib/storage/catbox.ts`, `components/chat/file-panel.tsx`, `components/chat/LoadingState.tsx`, `app/api/rooms/validate/route.ts` (if unused), `app/api/qr/route.ts` (if unused)

---

## 6. Assumptions, Risks, and Open Decisions

- **Assumption — serverless/multi-instance deployment (Vercel-style).** That is why the plan drops SSE for DB polling and moves uploads off the Next.js server. If production is instead a single long-lived Node server, polling still works; SSE can be revisited as a future enhancement without changing API contracts.
- **Assumption — Cloudflare R2 is configured.** Uploads return 503 with a clear UI message until R2 env vars exist. Catbox is not a fallback for new uploads because it cannot satisfy 200 MB/serverless requirements.
- **Risk — R2 CORS misconfiguration.** Most common failure (`PUT` blocked before upload). Mitigate with the SETUP checklist, explicit allowed headers (`content-type`), and preview smoke test; error copy in UploadQueue should mention storage/CORS when XHR status is 0.
- **Risk — polling load on Neon.** Each visible client polls every 1.5 s; each poll is indexed by `(room_id, updated_at)` and returns small deltas. Hidden tabs slow to 10 s. If usage grows, batch multiple rooms per sync or move to Postgres LISTEN/NOTIFY/WebSocket pub-sub without changing client contracts.
- **Risk — anonymous abuse of uploads.** Presign requires active member; per-user rate/pending caps limit chat abuse. TempShare is anonymous by design — add edge rate limiting/Turnstile if public traffic is abused; cron cleans expired objects. Mention in SETUP.
- **Security notes:** No raw HTML markdown, inline download only for safe MIME types, strict legacy host allowlist, signed URLs short-lived, filename sanitization for R2 keys and Content-Disposition, no file bytes through serverless, membership checks on all mutations, no client-supplied attachment URLs/sizes trusted.
- **Experience decisions baked into this plan:** direct redirect after create/join (no waiting screen; invite sheet replaces it); polling sync instead of SSE; light-first semantic theme with optional dark mode; remove unwired mood/burn/poll-creation controls from the composer while keeping data fields and existing poll rendering/voting; voice notes capped at 5 minutes; TempShare links expire after 7 days; share URL format `/join?code=CODE`, TempShare `/s/<id>`.
- **No blocking open questions** — if product prefers a specific brand palette, different polling interval, or public share expiry, adjust tokens/constants (`SYNC_INTERVAL_MS`, share `expiresAt`) without changing contracts.

---

## 7. Suggested Execution Order and Effort

| Phase | Content | Estimate |
|---|---|---|
| 0 | Schema, guards, validation, test harness | 0.5–1 day |
| 1 | R2 upload/download, upload queue, voice, cleanup | 2–3 days |
| 2 | Sync endpoint, message routes, client hooks | 1.5–2 days |
| 3 (+3.10) | Chat UI rebuild, TempShare migration | 3–4 days |
| 4 | Fast create/join, identity, JoinGate | 0.5–1 day |
| 5 | Mobile/responsive pass | 1–2 days |
| 6 | Cleanup, docs, QA, release | 1 day |

**Total:** ~9–13 focused engineering days. Phases 4 and 5 can start in parallel only after Phase 0 contracts; Phase 3 depends on Phases 1–2 hooks/endpoints.

## 8. Definition of Done (mapped to requirements)

- [x] **All file types transfer:** any MIME/extension up to 200 MB goes browser → R2 via presigned PUT with real progress/cancel/retry; images/video/audio (mp3, wav, ogg, m4a, aac, flac, webm), PDFs, documents, archives, and arbitrary binaries display appropriately and download with original name; voice notes record and play inline; TempShare also uses R2.
- [x] **Proper chat UI:** single coherent light-first tokenized design (optional dark), SSR initial messages, sticky scrolling + history loading, grouped bubbles, markdown/code, replies, reactions, pins, own-message delete, typing/presence, file panel, invite/QR, settings, export, attachments lightbox/players, join gate, connection/expiry states; no dead controls; no duplicate/case-colliding components.
- [x] **Faster room creation:** create = one POST + direct navigation, invite sheet auto-opens; join = one POST (validate merged), direct navigation; direct chat links join in place; no artificial delays/waiting screen; SSR chat removes client fetch waterfall.
- [ ] **Mobile-responsive:** works with no horizontal overflow from 320 px up; `dvh`/visualViewport keyboard handling, safe areas, bottom sheets, 44 px touch targets, 16 px inputs, no hover-only actions, touch file/camera/voice paths; all pages pass the Phase 5 matrix.
- [ ] **Quality gates:** `typecheck`, `lint`, `test`, and `build` pass; Phase 6 manual matrix recorded; docs/env/CORS/cron instructions updated; migration additive and rollback documented.

