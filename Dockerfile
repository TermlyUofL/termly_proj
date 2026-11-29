FROM docker.io/library/node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM docker.io/library/node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/build ./build
COPY --from=build /app/node_modules ./node_modules
COPY package.json ./
# The SvelteKit server proxies /api/* here (src/hooks.server.js).
ENV BACKEND_URL=http://backend:5000
# Behind Cloudflare/a reverse proxy the server sees plain HTTP; set ORIGIN to the public URL
# (e.g. https://termly.darklynx.org) so SvelteKit builds correct URLs and CSRF checks pass.
ENV PORT=3000
EXPOSE 3000
USER node
CMD ["node", "build"]
