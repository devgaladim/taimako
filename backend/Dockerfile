# Dockerfile Taimako Backend — Node 20 Alpine, multi-stage
# Objectif : image finale petite (~150 Mo), utilisateur non-root, prod-ready.

# ============ Stage 1 : builder ============
FROM node:20-alpine AS builder

# Dépendances système pour node-gyp (bcrypt) et Prisma (openssl)
RUN apk add --no-cache python3 make g++ openssl

WORKDIR /app

# Cache des dépendances : on copie package.json avant le code
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# Copie du code + build TypeScript
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npx prisma generate && npm run build

# ============ Stage 2 : runtime ============
FROM node:20-alpine AS runtime

RUN apk add --no-cache openssl tini

WORKDIR /app

# Utilisateur non-root
RUN addgroup -S taimako && adduser -S taimako -G taimako

# Dépendances de prod uniquement
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npx prisma generate && npm cache clean --force

# Artefacts de build
COPY --from=builder /app/dist ./dist

# Répertoire d'uploads pour le dev local (en prod, tout va sur S3)
RUN mkdir -p /app/uploads && chown -R taimako:taimako /app

USER taimako

# tini = init léger, gère correctement SIGTERM (Render, k8s)
ENTRYPOINT ["/sbin/tini", "--"]

# Applique les migrations puis démarre — safe car Prisma migrate est idempotent
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]

EXPOSE 3000
