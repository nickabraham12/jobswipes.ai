# Deployment & Operations

How the Job Swipe App is built, shipped, and configured. Infra is defined in
`infra/` (Terraform) but **not yet provisioned** - this documents the intended
model, which mirrors the team's Leadbird / LeadGen OS stack.

## 1. Where it runs

| Thing | Value |
|---|---|
| Region | `us-east-2` |
| Hosting | ECS Fargate, two services behind an ALB |
| Services | `jobswipe-web` (Next.js server + API) and `jobswipe-worker` (pg-boss) |
| Image | one Docker image, two commands (`node server.js` / `node dist/worker.cjs`) |
| Database | RDS Postgres `jobswipe-db` (private subnet) |
| Files | S3 private bucket (resume / LinkedIn PDFs), reached via the task role |
| Auth | Cognito user pool (email + Google + Microsoft) |
| Secrets | AWS Secrets Manager (`jobswipe/app` JSON + `jobswipe/database-url`) |
| IaC | Terraform in `infra/` (ignores `task_definition` drift on services) |

The browser only ever calls our API. Sending + webhooks go through Unipile;
every pull and enrichment step runs in the worker, which writes ready cards to
Postgres.

## 2. Build

```bash
docker build -t jobswipe .
```

One image contains the Next standalone server, the esbuild worker bundle
(`dist/worker.cjs`), and the SQL schema (`db/`). The web service runs
`node server.js`; the worker service overrides the command with
`node dist/worker.cjs`.

## 3. Deploy model

1. Build for `linux/amd64`, push to ECR as `:<git-short-sha>` and `:latest`.
2. Register a new task-definition revision per service pinned to the SHA tag.
3. `update-service` each service, wait for `rolloutState == COMPLETED`, smoke test.

Prod pins the **SHA tag**, never `:latest`. Terraform manages the cluster/
services/roles but ignores `task_definition` changes, so out-of-band deploys are
not reverted by the next `apply`. CI (`.github/workflows/deploy.yml`) builds and
pushes the image; the register/update steps are wired once the services exist.

## 4. Configuration

- `USE_MOCKS=false` in production. Every provider key lives in the
  `jobswipe/app` secret and is injected per key into the task definition.
- `INLINE_JOBS=false` on the **web** service so it enqueues jobs; the **worker**
  runs them. (Locally both default to inline so `npm run dev` works alone.)
- `DATABASE_URL` comes from the `jobswipe/database-url` secret.

> Secrets caveat (learned from LeadGen OS): make sure every `valueFrom` key that
> the task definition references actually exists in the `jobswipe/app` secret
> JSON. A missing key (e.g. a provider added to the task def before the secret)
> crash-loops the task at startup with a "secret did not contain json key"
> error. Add the key to the secret first, then register the revision.

## 5. Database schema

The schema is hand-written SQL in `db/schema-*.sql` (the source of truth).
Apply it before deploying code that depends on it:

```bash
npm run db:schema      # applies schema-core, schema-matching, schema-messaging
```

## 6. Local development

```bash
cp .env.example .env.local
docker compose up -d
npm install
npm run db:schema && npm run db:seed
npm run dev           # web + API on :3000, inline jobs
npm run worker        # optional locally; required in prod
```

With `USE_MOCKS=true` (the default), the app runs the full flow - signup,
onboarding, campaign pull, swipe-to-send, inbox reply, "They replied!" - on
deterministic mock data with no external credentials.
