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
# Next standalone server + static assets.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# Worker bundle + SQL schema (applied out of band, see DEPLOYMENT.md).
COPY --from=build /app/dist ./dist
COPY --from=build /app/db ./db

EXPOSE 3000
# Default command is the web server; the worker service overrides it with
# `node dist/worker.cjs` in its ECS task definition.
CMD ["node", "server.js"]
