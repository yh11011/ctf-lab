FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_OUTPUT=standalone
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN DATABASE_URL=file:./build.db \
    SESSION_SECRET=build-time-secret-not-used-at-runtime-000000 \
    RUNNER_TOKEN=build-time-runner-token-not-used-at-runtime-000000 \
    PUBLIC_BASE_URL=http://localhost:3000 \
    COOKIE_SECURE=false \
    npx prisma generate && \
    DATABASE_URL=file:./build.db \
    SESSION_SECRET=build-time-secret-not-used-at-runtime-000000 \
    RUNNER_TOKEN=build-time-runner-token-not-used-at-runtime-000000 \
    PUBLIC_BASE_URL=http://localhost:3000 \
    COOKIE_SECURE=false \
    npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
RUN apk add --no-cache sqlite
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
EXPOSE 3000
CMD ["npm", "run", "start:docker"]
