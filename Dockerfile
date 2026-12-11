# Single image, two entrypoints (web + worker) - matches the ECS two-service model.
# Build: docker build -t jobswipe .
#   web:    node server.js        (Next standalone)
#   worker: node dist/worker.cjs   (pg-boss worker)

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# --- deps ------------------------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# --- build -----------------------------------------------------------------
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build \
  && npm run build:worker

# --- runtime ---------------------------------------------------------------
FROM base AS runtime
ENV NODE_ENV=production
# RDS enforces TLS (rds.force_ssl=1). Trust the Amazon RDS global CA bundle so
# verified SSL connections work for both the app and the schema runner.
ADD https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/rds-global-bundle.pem
# ADD of a remote file lands as mode 0600 (root-only); make it world-readable so
# the non-root `node` user can load it via NODE_EXTRA_CA_CERTS.
RUN chmod 0644 /app/rds-global-bundle.pem
ENV NODE_EXTRA_CA_CERTS=/app/rds-global-bundle.pem
ENV DATABASE_SSL=true
# Next standalone server + static assets.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# Worker bundle + SQL schema + dependency-free apply runner (db/apply.cjs).
COPY --from=build /app/dist ./dist
COPY --from=build /app/db ./db

# Drop root: the node:22 image ships a non-root `node` user (uid 1000). All
# copied files are world-readable, and the app writes nothing to disk in prod
# (uploads go to S3), so the runtime needs no write access.
USER node

EXPOSE 3000
# Default command is the web server; the worker service overrides it with
# `node dist/worker.cjs` in its ECS task definition.
CMD ["node", "server.js"]
