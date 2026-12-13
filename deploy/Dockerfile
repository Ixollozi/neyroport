FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Writable log directory for the non-root runtime user.
RUN mkdir -p /var/log/neyroport && chown node:node /var/log/neyroport
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./
COPY --from=builder /app/scripts/ops ./scripts/ops
COPY --from=builder /app/src/generated ./src/generated
COPY --from=builder /app/messages ./messages
USER node
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && npx tsx scripts/ops/bootstrap-admin.mjs; exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3000"]
