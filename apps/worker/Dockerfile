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
RUN pnpm install --frozen-lockfile --filter @dispatchr/worker...

FROM deps AS build
COPY packages/db packages/db
COPY packages/providers packages/providers
COPY packages/webhooks packages/webhooks
COPY apps/worker apps/worker
RUN pnpm --filter @dispatchr/db build \
 && pnpm --filter @dispatchr/providers build \
 && pnpm --filter @dispatchr/webhooks build \
 && pnpm --filter @dispatchr/worker build

FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/db/package.json packages/db/package.json
COPY packages/providers/package.json packages/providers/package.json
COPY packages/webhooks/package.json packages/webhooks/package.json
COPY packages/sdk/package.json packages/sdk/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/dashboard/package.json apps/dashboard/package.json
RUN pnpm install --frozen-lockfile --prod --filter @dispatchr/worker...

FROM base AS runner
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/package.json ./package.json
COPY --from=prod-deps /app/packages/db/package.json ./packages/db/package.json
COPY --from=prod-deps /app/packages/db/node_modules ./packages/db/node_modules
COPY --from=build /app/packages/db/dist ./packages/db/dist
COPY --from=build /app/packages/db/drizzle ./packages/db/drizzle
COPY --from=prod-deps /app/packages/providers/package.json ./packages/providers/package.json
COPY --from=prod-deps /app/packages/providers/node_modules ./packages/providers/node_modules
COPY --from=build /app/packages/providers/dist ./packages/providers/dist
COPY --from=prod-deps /app/packages/webhooks/package.json ./packages/webhooks/package.json
COPY --from=prod-deps /app/packages/webhooks/node_modules ./packages/webhooks/node_modules
COPY --from=build /app/packages/webhooks/dist ./packages/webhooks/dist
COPY --from=prod-deps /app/apps/worker/package.json ./apps/worker/package.json
COPY --from=prod-deps /app/apps/worker/node_modules ./apps/worker/node_modules
COPY --from=build /app/apps/worker/dist ./apps/worker/dist

CMD ["node", "apps/worker/dist/index.js"]
