# Docs

Docs is a production-style local-first collaborative document editor built with Next.js 16, React 19, TypeScript, Tailwind CSS, Prisma, PostgreSQL, TipTap, Yjs, Dexie, Socket.IO, and Zod.

## Overview

- Local-first editing: the browser stores the current Yjs document snapshot and a sync queue in IndexedDB with Dexie before any network sync.
- Deterministic conflict resolution: Yjs CRDT updates are merged on both client and server, so concurrent edits converge without overwriting offline work.
- Secure collaboration: JWT auth uses an HttpOnly cookie, passwords are hashed with bcrypt, and role checks are enforced on every protected document route.
- Granular versions: owners can create named snapshots, browse version history, and restore safely with revision bumps and automatic restore backups.
- AI add-on: `/api/ai` supports summarize, improve writing, grammar fix, and continue writing. It calls Gemini with `GEMINI_API_KEY`, and falls back to mock output when the key is missing or the API request fails.

## Architecture

- `app/`
  Contains App Router pages and API routes.
- `components/document/`
  Holds the editor shell, members panel, versions panel, and workspace bootstrapping.
- `lib/documents.ts`
  Centralizes server-side document access, sync merge logic, versions, and error mapping.
- `lib/client/dexie.ts`
  Stores local document snapshots and the offline sync queue in IndexedDB.
- `server.js`
  Runs Next.js with Socket.IO for realtime room-based collaboration.

## Local-first design

The browser is the primary source of truth during editing:

1. Every Yjs update is accepted locally immediately.
2. The latest merged document snapshot is saved into IndexedDB through Dexie.
3. Incremental updates are also queued in IndexedDB for later sync.
4. When online, the app sends queued updates to `/api/documents/[id]/sync`.
5. The server merges updates into the canonical Yjs state, records `SyncEvent` rows, and returns the latest authoritative state.

This avoids blocking the UI on network availability and ensures offline work is never dropped silently.

## Yjs conflict resolution

- TipTap uses the Yjs collaboration extension with a shared `Y.Doc`.
- Local changes create incremental Yjs updates.
- The server applies those updates to the stored document state.
- Yjs updates are commutative and idempotent, so applying them in different orders still converges to the same result.
- Restore operations bump a document revision. Clients detect the higher revision, keep a local backup, and replace the active snapshot safely.

## Offline sync flow

1. User edits while online or offline.
2. Dexie stores the full current snapshot plus queued incremental updates.
3. Socket.IO broadcasts updates in realtime when available.
4. `Sync Now` or automatic online recovery sends queued updates to the server.
5. The server validates payload size, rejects malformed or oversized sync packets, merges valid Yjs updates, and stores them in `SyncEvent`.
6. Periodic sync fetches pull remote state and apply it locally.

## Roles and permissions

- `OWNER`
  Can edit, sync, invite members, change roles, create versions, and restore versions.
- `EDITOR`
  Can edit and sync.
- `VIEWER`
  Can only read. Viewer access is blocked from sync and update APIs as well as websocket editing.

## Security strategy

- Zod validation on every public API route.
- Password hashing with bcrypt.
- JWT session stored in an HttpOnly cookie.
- Prisma queries are scoped by document membership.
- Sync routes reject oversized base64 payloads before decoding them to reduce malformed payload and OOM risk.
- Viewer role is explicitly rejected from document update and sync operations.

## Database models

- `User`
- `Document`
- `DocumentMember`
- `DocumentVersion`
- `SyncEvent`

## Setup

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables:

```bash
cp .env.example .env
```

3. Make sure PostgreSQL is running and `DATABASE_URL` points to it.

4. Generate Prisma client:

```bash
npx prisma generate
```

5. Run migrations:

```bash
npx prisma migrate dev
```

6. Start the development server:

```bash
npm run dev
```

## Deployment

- Provision PostgreSQL.
- Set `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `NEXT_PUBLIC_APP_URL`, and `PORT`.
- Use a strong non-default `JWT_SECRET` in production. The server now fails fast if the default placeholder secret is still configured.
- Set `NEXT_PUBLIC_APP_URL` to the exact public app origin so authenticated Socket.IO connections only accept that origin.
- Run `npx prisma migrate deploy`.
- Build with `npm run build`.
- Start with `npm run start`.

### Docker deployment

A Docker container is provided for production deployment and container-based CI.

Build the image:

```bash
npm run docker:build
```

Run it locally:

```bash
npm run docker:run
```

### GitHub Actions CI

A workflow is already configured at `.github/workflows/ci.yml` to:

- install dependencies with `npm ci`
- generate the Prisma client
- build the Next.js application
- run tests with `npm test`
- lint the repository with `npm run lint`

### Recommended hosting

Because the app uses a custom Node server with Socket.IO, deploy to a Node-friendly host such as Render, Railway, Fly.io, or a Docker-compatible platform. Vercel and Netlify are not ideal for this custom server setup without additional refactoring.

## Testing

- `npm run test`

## Future improvements

- Add model selection and richer Gemini prompt controls per action.
- Add presence cursors and collaborator avatars.
- Add ownership transfer and member removal flows.
- Add E2E coverage with Playwright against the custom realtime server.
