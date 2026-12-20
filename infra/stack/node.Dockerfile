FROM docker.io/library/node:22-bookworm-slim AS base
WORKDIR /srv
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/ai-client/package.json packages/ai-client/
RUN npm install -g "$(node -p 'require("./package.json").packageManager')" && pnpm install --frozen-lockfile
COPY packages/shared/tsconfig.json packages/shared/
COPY packages/shared/src packages/shared/src
COPY packages/ai-client/tsconfig.json packages/ai-client/
COPY packages/ai-client/src packages/ai-client/src

FROM deps AS api-build
COPY apps/api/tsconfig*.json apps/api/nest-cli.json apps/api/prisma.config.ts apps/api/
COPY apps/api/prisma apps/api/prisma
COPY apps/api/src apps/api/src
RUN pnpm --filter api build

# Keep CLI dependencies separate from the API build and the web toolchain.
FROM base AS migrate-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/migrate/package.json packages/migrate/
RUN npm install -g "$(node -p 'require("./package.json").packageManager')" && pnpm --filter @lumikids/migrate install --prod --frozen-lockfile

FROM base AS migrate
COPY --from=migrate-deps /srv/node_modules ./node_modules
WORKDIR /srv/packages/migrate
COPY --from=migrate-deps /srv/packages/migrate/ ./
COPY apps/api/prisma.config.ts ./
COPY apps/api/prisma ./prisma
RUN ./node_modules/.bin/prisma validate
USER node
CMD ["./node_modules/.bin/prisma", "migrate", "deploy"]

FROM api-build AS api-release
RUN pnpm --filter api deploy --legacy --prod /release

FROM base AS api
ENV NODE_ENV=production
COPY --from=api-release /release/node_modules ./node_modules
COPY --from=api-build /srv/apps/api/dist ./dist
COPY apps/api/package.json .
USER node
CMD ["node", "dist/main.js"]

FROM deps AS web-build
COPY packages/shared/examples/game-content packages/shared/examples/game-content
COPY apps/web/tsconfig.json apps/web/next.config.ts apps/web/
COPY apps/web/src apps/web/src
COPY apps/web/public apps/web/public
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SITE_URL
RUN test -n "$NEXT_PUBLIC_API_URL" && NEXT_STANDALONE=1 pnpm --filter web build

FROM base AS web
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=web-build --chown=node:node /srv/apps/web/.next/standalone ./
COPY --from=web-build /srv/apps/web/.next/static ./apps/web/.next/static
COPY apps/web/public ./apps/web/public
USER node
CMD ["node", "apps/web/server.js"]
