# Community Tool Library

A platform where neighbors share tools and equipment. Built with React + TypeScript (Vite) and Node.js + TypeScript + Express + SQLite.

## Features

- **User accounts** — register, login (JWT-based auth), suspended-user enforcement
- **Tool listings** — name, description, category, condition, neighborhood, optional deposit, optional image
- **Browse & filter** — search by keyword, filter by category / neighborhood / condition / availability
- **Borrow requests** — request tools for date ranges; owners approve, reject, or mark returned; borrowers can cancel pending requests
- **Overdue tracking** — requests past their end date are flagged (visible to both parties and admins)
- **Mutual ratings** — 1–5 stars + comment after a completed borrow; average score and count maintained per user
- **Admin dashboard** — view all users/tools/overdue items, suspend/unsuspend users, remove listings

## Stack

| Layer    | Tech                                                  |
|----------|-------------------------------------------------------|
| Frontend | React 18, TypeScript, Vite, React Router              |
| Backend  | Node.js, Express, TypeScript, Zod (validation)        |
| Database | SQLite (better-sqlite3) with WAL mode + foreign keys  |
| Auth     | bcrypt password hashing, JWT (7-day expiry)           |

## Project structure

```
docker-compose.yml      # one-command startup for the full stack
.env.example            # docker-compose environment template
backend/
  Dockerfile            # multi-stage: builds TS + native deps, runs as non-root
  src/
    db/                 # schema.sql, database.ts, queries.ts (prepared statements), seed.ts
    middleware/         # auth, validate, errorHandler
    routes/             # auth, tools, requests, ratings, users, admin
    types/              # shared TS types
    utils/              # config, errors, auth helpers
    index.ts            # Express entry
frontend/
  Dockerfile            # multi-stage: Vite build → nginx serve
  nginx.conf            # SPA fallback + /api proxy to backend
  src/
    api/                # typed API client
    components/         # Layout, ToolCard, StarRating, Modal, StatusBadge, etc.
    contexts/           # AuthContext
    hooks/              # useAsync
    pages/              # Login, Register, Browse, ToolDetail, MyTools, Requests, Profile, Admin
    types/              # shared TS types (mirrors backend)
```

## Running with Docker (recommended)

The fastest way to run everything with one command:

```bash
# Required: set JWT_SECRET (compose will refuse to start without it)
cp .env.example .env
# Edit .env and set JWT_SECRET to something strong, e.g. `openssl rand -hex 32`

docker compose up --build
```

Then open **http://localhost:8080**.

- Backend runs internally on port 4000, SQLite data persists in the `backend-data` named volume
- Frontend is served by nginx on the host port `FRONTEND_PORT` (default 8080) and proxies `/api` → backend
- Both containers have healthchecks; frontend waits for backend to be healthy before starting

**Seeding sample data** (run once after first start):

```bash
docker compose exec backend node dist/db/seed.js
```

This creates the seed accounts listed [below](#seed-accounts).

**Other useful commands:**

```bash
docker compose down              # stop and remove containers (keeps data volume)
docker compose down -v           # stop and WIPE database
docker compose logs -f backend   # tail backend logs
docker compose exec backend sh   # shell into backend container
```

**Production notes:**

- `JWT_SECRET` is mandatory — docker-compose validates it at startup with `${JWT_SECRET:?...}` and will exit with a clear error if missing
- The SQLite file lives in the `backend-data` volume — back this up
- To expose on a different port: `FRONTEND_PORT=3000 docker compose up`
- The backend runs as a non-root user; the frontend image is based on `nginx:alpine`

---

## Getting started (local development, no Docker)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env   # edit JWT_SECRET for production
npm run seed           # creates data/tool-library.db with sample users + tools
npm run dev            # starts on http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev            # starts on http://localhost:5173 (proxies /api to backend)
```

### Seed accounts
<a id="seed-accounts"></a>

All passwords: `password123`

| Email               | Role  | Neighborhood |
|---------------------|-------|--------------|
| admin@example.com   | admin | Downtown     |
| alice@example.com   | user  | Riverside    |
| bob@example.com     | user  | Oak Hill     |
| carol@example.com   | user  | Riverside    |

## Testing

Both backend and frontend use [Vitest](https://vitest.dev/). Tests are fully isolated — each backend test file creates its own temporary SQLite database.

```bash
# Run all tests (from project root)
cd backend && npm test && cd ../frontend && npm test

# Or individually
cd backend  && npm test          # 33 tests across 3 suites
cd frontend && npm test          # 18 tests across 2 suites

# Watch mode (re-runs on file change)
cd backend  && npm run test:watch
cd frontend && npm run test:watch
```

### Backend tests (Vitest + Supertest)

| Suite | File | Tests | Coverage |
|-------|------|-------|----------|
| Authentication | `src/__tests__/auth.test.ts` | 10 | Register (success, duplicate, invalid email, short password), Login (success, wrong password, unknown email), /me (valid token, no token, bad token) |
| Tools | `src/__tests__/tools.test.ts` | 12 | Create (success, no auth, invalid condition), Search (excludes own, filter by category, keyword search), Pagination (limit, offset, default page size, filters+pagination, offset past end), Delete (non-owner blocked) |
| Borrow requests | `src/__tests__/requests.test.ts` | 11 | Create (success, own tool rejected, invalid dates), Full lifecycle (approve → tool unavailable → non-owner return blocked → return → tool available → rate → duplicate rate blocked → avg updated) |

### Frontend tests (Vitest + jsdom + Testing Library)

| Suite | File | Tests | Coverage |
|-------|------|-------|----------|
| API client | `src/__tests__/api-client.test.ts` | 10 | Token store/clear, auth header injection, error handling (ApiClientError on 401), 204 response, query string building for search, pagination params (limit/offset included/omitted) |
| Components | `src/__tests__/components.test.tsx` | 8 | StatusBadge (all 5 statuses + overdue), StarRating (numeric display + null fallback), ErrorMessage (render + null), Spinner (default + custom label) |

## Production (without Docker)

See [Running with Docker](#running-with-docker-recommended) for the preferred approach. To run bare-metal instead:

**Backend:**

```bash
cd backend
npm ci && npm run build
cp src/db/schema.sql dist/db/schema.sql   # schema is read at runtime
NODE_ENV=production JWT_SECRET=<strong-secret> DATABASE_PATH=/var/data/db.sqlite npm start
```

`JWT_SECRET` is **required** in production (process exits if unset). WAL mode is enabled for concurrent reads. All inputs validated with Zod; all queries use prepared statements.

**Frontend:**

```bash
cd frontend
npm ci && npm run build   # outputs dist/
```

Serve `frontend/dist/` with any static host behind a reverse proxy that forwards `/api` to the backend. Set `VITE_API_BASE` at build time if the API is not on `/api`.

## API overview

| Method | Path                            | Description                         |
|--------|---------------------------------|-------------------------------------|
| POST   | `/api/auth/register`            | Create account                      |
| POST   | `/api/auth/login`               | Get JWT                             |
| GET    | `/api/auth/me`                  | Current user                        |
| GET    | `/api/tools`                    | Search/filter tools (paginated)     |
| GET    | `/api/tools/meta`               | Distinct categories + neighborhoods |
| GET    | `/api/tools/mine`               | My listings                         |
| POST   | `/api/tools`                    | Create listing                      |
| PUT    | `/api/tools/:id`                | Update (owner/admin)                |
| DELETE | `/api/tools/:id`                | Delete (owner/admin)                |
| GET    | `/api/requests/incoming`        | Requests for my tools               |
| GET    | `/api/requests/outgoing`        | Requests I made                     |
| POST   | `/api/requests`                 | Create borrow request               |
| POST   | `/api/requests/:id/approve`     | Owner approves                      |
| POST   | `/api/requests/:id/reject`      | Owner rejects                       |
| POST   | `/api/requests/:id/cancel`      | Borrower cancels (pending only)     |
| POST   | `/api/requests/:id/return`      | Owner marks returned                |
| POST   | `/api/ratings`                  | Rate other party (after return)     |
| GET    | `/api/users/:id`                | Public profile + tools + reviews    |
| GET    | `/api/admin/users`              | All users                           |
| PATCH  | `/api/admin/users/:id/suspend`  | Toggle suspension                   |
| DELETE | `/api/admin/tools/:id`          | Remove listing                      |
| GET    | `/api/admin/overdue`            | All overdue requests                |

## Key design decisions

- **Pagination**: `GET /api/tools` supports `limit` (1–100, default 12) and `offset` (default 0) query parameters. Response includes `{ tools, total }` so the frontend can show "Showing X of Y" and a "Load More" button. The `total` reflects the filtered count, not all tools. When filters or search terms change, the Browse page resets to offset 0.
- **Tool availability**: When a request is approved, `tools.is_available` is set to 0. When marked returned, it's set back to 1. Both happen in a SQLite transaction.
- **Overlap prevention**: Creating or approving a request checks for existing approved requests with overlapping date ranges on the same tool.
- **Rating integrity**: One rating per (request, rater) enforced by unique index. `avg_rating` / `rating_count` recomputed inside the rating-create transaction.
- **Suspension enforcement**: Middleware re-reads the user on every request, so suspension takes effect immediately regardless of token age. Suspended users' tools are hidden from search.
- **Security**: bcrypt (cost 10), Zod validation on all bodies/queries, parameterized queries throughout, admin role re-validated per request.
