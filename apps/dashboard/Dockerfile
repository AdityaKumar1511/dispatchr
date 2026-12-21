FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/db/package.json packages/db/package.json
COPY packages/providers/package.json packages/providers/package.json
COPY packages/webhooks/package.json packages/webhooks/package.json
COPY packages/sdk/package.json packages/sdk/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/dashboard/package.json apps/dashboard/package.json
RUN pnpm install --frozen-lockfile --filter @dispatchr/dashboard...

FROM deps AS build
COPY packages/db packages/db
COPY packages/providers packages/providers
COPY packages/webhooks packages/webhooks
COPY apps/dashboard apps/dashboard
RUN pnpm --filter @dispatchr/db build \
 && pnpm --filter @dispatchr/providers build \
 && pnpm --filter @dispatchr/webhooks build \
 && pnpm --filter @dispatchr/dashboard build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S dispatchr && adduser -S dispatchr -G dispatchr
COPY --from=build --chown=dispatchr:dispatchr /app/apps/dashboard/.next/standalone ./
COPY --from=build --chown=dispatchr:dispatchr /app/apps/dashboard/.next/static ./apps/dashboard/.next/static
COPY --from=build --chown=dispatchr:dispatchr /app/apps/dashboard/public ./apps/dashboard/public
USER dispatchr
EXPOSE 3000
CMD ["node", "apps/dashboard/server.js"]
