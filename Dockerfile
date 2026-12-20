FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# next build lädt src/lib/env.ts, braucht also gültige Werte. Die echten kommen erst beim Start aus .env.
RUN DATABASE_URL=postgres://build@localhost/build \
    BETTER_AUTH_SECRET=platzhalter-nur-fuer-den-build-schritt \
    BETTER_AUTH_URL=http://localhost:3000 \
    npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
CMD ["npm", "start"]
