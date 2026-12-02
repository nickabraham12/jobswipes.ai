# Job Swipe App

Mobile-first responsive web app for the ZoomInfo GTM.AI Builder Contest: a job
seeker swipes through live job posts, each paired with the decision maker and a
ready-to-send email. Swipe right sends from the user's own inbox.

See [docs/Job-Swipe-App-Wireframes-and-Technical-Scope V2.pdf](docs/) for the
full product + technical scope. This file is the quick orientation for agents.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 3.
- Postgres via Drizzle ORM (`lib/db`), hand-written SQL schema in `db/schema-*.sql`.
- `pg-boss` background worker (`worker/`) runs the four backend workflows.
- Auth via Amazon Cognito (token verify with `jose`); a dev session is used
  locally when Cognito is not configured.
- Every external provider (Apify, ZoomInfo, NeverBounce, Unipile, OpenAI) is
  wrapped behind an interface in `lib/providers/*` with a mock + real impl.

## Mock-first

`USE_MOCKS=true` (the default in `.env.example`) makes the whole app run with
**no external credentials**: providers return deterministic fake data and auth
uses a seeded dev user. This is how the shell was built before contest credits
went live. Flip providers to real by setting `USE_MOCKS=false` and supplying the
keys in `.env.local`.

## Local setup

```bash
cp .env.example .env.local
docker compose up -d
npm install
npm run db:schema && npm run db:seed
npm run dev          # web app on :3000
npm run worker       # background worker (separate terminal)
```

## Layout

- `app/` - screens (App Router) and `app/api/*` route handlers (the only thing
  the browser talks to).
- `components/` - shared UI primitives.
- `lib/` - `auth`, `db`, `providers`, `ai`, `queue`, `matching`, `brand`.
- `db/` - SQL schema, apply runner, seed.
- `worker/` - pg-boss worker + the four workflows.
- `infra/` - Terraform (committed, not applied) + see `DEPLOYMENT.md`.

## Conventions

- Never call a provider from the browser; everything sensitive is server-side.
- Every provider call is logged to `provider_calls` with its cost.
- Every user-owned query is scoped to the signed-in user's id.
- Status vocabulary is fixed everywhere: Sent, Replied, Interested, Out of office.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
