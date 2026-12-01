# The one atlas-infra image on the company k3s cluster (namespace raxmatjon-personal, deploy/k8s), built
# by the app template's image:build (ci/app.gitlab-ci.yml) from the repo root. It runs as:
#   atlas-infra          node dist/main.js                       (NestJS api, port 4001)
#   atlas-infra-migrate  kysely migrations + seed + grant-app.sql (Job, before the rollout)
#   atlas-infra-web      nginx -c /etc/nginx/atlas-infra.conf     (the SPA, port 8080)
# The SPA calls the api on the same origin (/api), so it needs no build-time settings.
# Node 22 on Alpine, pinned by tag and digest (the same pin as kitopia); nginx from the same Alpine
# release, pinned by package version.
ARG NODE_IMAGE=node:22-alpine@sha256:fe4f6d74e20370acb04ad889077d14d0f64a9c8ea6a42bc60cddf1e844699914

FROM ${NODE_IMAGE} AS build
RUN npm install -g --no-audit --no-fund pnpm@10.30.3
WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @atlas/shared build && pnpm --filter @atlas/api build && pnpm --filter @atlas/web build
# The api with its production dependencies only; @atlas/shared comes in as a real copy.
RUN pnpm --filter @atlas/api deploy --prod --legacy /out/api \
  && rm -rf /out/api/node_modules/@atlas/shared/dist \
  && cp -r packages/shared/dist /out/api/node_modules/@atlas/shared/dist \
  && rm -rf /out/api/src /out/api/dist/test

FROM ${NODE_IMAGE} AS runtime
RUN apk add --no-cache tini nginx=1.30.6-r0 && rm -f /etc/nginx/http.d/default.conf
ENV NODE_ENV=production HOME=/tmp
WORKDIR /app
COPY --from=build /out/api ./
COPY deploy/postgres/grant-app.sql ./deploy-sql/grant-app.sql
COPY deploy/docker/run-sql.cjs ./deploy-sql/run-sql.cjs
COPY deploy/docker/entrypoint.sh /usr/local/bin/atlas-infra-entrypoint
COPY deploy/nginx/atlas-infra.conf /etc/nginx/atlas-infra.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/web
# uid/gid 1000 (node): every pod runs as this user with a read-only root filesystem.
USER node
EXPOSE 4001 8080
ENTRYPOINT ["/sbin/tini", "--", "atlas-infra-entrypoint"]
CMD ["node", "dist/main.js"]
