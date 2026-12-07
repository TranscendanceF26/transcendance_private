# Owned by platform. One build for every service: docker compose picks the target.
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mcp/package.json apps/mcp/
COPY packages/contracts/package.json packages/contracts/
COPY packages/engine/package.json packages/engine/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm -r build

FROM build AS api
WORKDIR /repo/apps/api
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "pnpm prisma migrate deploy && pnpm db:seed && node dist/main.js"]

FROM build AS mcp
WORKDIR /repo/apps/mcp
ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "dist/server.js"]

FROM nginx:1.29-alpine AS web
RUN apk add --no-cache openssl
COPY infra/nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY infra/nginx/certs.sh /docker-entrypoint.d/05-certs.sh
RUN chmod +x /docker-entrypoint.d/05-certs.sh
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
