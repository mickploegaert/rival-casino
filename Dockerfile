# One container, SQLite on a mounted volume at /data. Serve it behind HTTPS: session cookies are Secure in production.
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production RIVAL_DB=/data/rival.db PORT=3000
COPY --from=build /app/package.json /app/next.config.ts ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
RUN mkdir -p /data && chown node /data
VOLUME /data
EXPOSE 3000
USER node
CMD ["node_modules/.bin/next", "start"]
