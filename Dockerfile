# syntax=docker/dockerfile:1
# Raven production image: `docker compose up --build app` (see docker-compose.yml).
# Node ≥ 22.18 runs scripts/serve.ts directly (type stripping), so no build step for the server.

FROM node:22.20-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH HUSKY=0 CI=1
RUN corepack enable
WORKDIR /app

# All dependencies, for the build.
FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm build

# Runtime dependencies only. Scripts are skipped: `prepare` runs husky, a dev tool.
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod --ignore-scripts

FROM node:22.20-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=3000 DATABASE_URL=file:/data/raven.db
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY drizzle ./drizzle
COPY scripts/serve.ts ./scripts/serve.ts
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=10 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "scripts/serve.ts"]
