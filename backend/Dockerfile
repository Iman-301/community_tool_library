# syntax=docker/dockerfile:1

# ---- Stage 1: install deps & build ----
# Use full node image (includes python3/make/g++ for better-sqlite3 native build)
FROM node:20-bookworm AS builder

WORKDIR /app

# Install all deps (including dev) for the build
COPY package*.json ./
RUN npm ci

# Copy source and build
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Copy schema.sql into dist (tsc doesn't copy non-ts files)
RUN cp src/db/schema.sql dist/db/schema.sql

# Prune dev dependencies for production node_modules
RUN npm prune --omit=dev


# ---- Stage 2: runtime ----
FROM node:20-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production

# Non-root user
RUN groupadd --system app && useradd --system --gid app --home /app app

# Copy production node_modules and compiled output from builder
COPY --from=builder --chown=app:app /app/node_modules ./node_modules
COPY --from=builder --chown=app:app /app/dist ./dist
COPY --from=builder --chown=app:app /app/package.json ./

# Create data dir for SQLite (will be volume-mounted)
RUN mkdir -p /app/data && chown app:app /app/data

USER app

ENV PORT=4000
ENV DATABASE_PATH=/app/data/tool-library.db

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://localhost:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/index.js"]
