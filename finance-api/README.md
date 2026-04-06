# Finance Dashboard API

A backend REST API for a multi-role finance dashboard. Built with **Node.js**, **Express**, **Prisma ORM**, and **SQLite**.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Set up the database (generate client, run migrations, seed test users)
npm run db:setup

# 3. Start the server
npm run dev        # with auto-reload
npm start          # production
```

Server runs at `http://localhost:3000`.

### Test credentials (after seed)

| Email                  | Password     | Role     |
|------------------------|--------------|----------|
| admin@example.com      | admin123     | ADMIN    |
| analyst@example.com    | analyst123   | ANALYST  |
| viewer@example.com     | viewer123    | VIEWER   |

---

## Tech Stack

| Layer       | Choice       | Reason                                             |
|-------------|--------------|----------------------------------------------------|
| Runtime     | Node.js      | Fast, minimal, easy to follow for reviewers        |
| Framework   | Express      | Lightweight — no magic, logic is explicit          |
| ORM         | Prisma       | Type-safe queries, readable schema, easy migrations|
| Database    | SQLite       | Zero setup, swap to Postgres with one env change   |
| Validation  | Zod          | Schema-first validation, clean error messages      |
| Auth        | JWT (jsonwebtoken) | Stateless, standard, no session store needed |
| Passwords   | bcryptjs     | Industry-standard hashing                         |

---

## Project Structure

```
src/
  app.js               Entry point, Express setup, error handler
  routes/
    auth.js            POST /login, POST /register, GET /me
    users.js           Admin-only user management
    records.js         Financial records CRUD
    dashboard.js       Analytics and summary endpoints
  services/
    authService.js     JWT signing, bcrypt, login/register logic
    userService.js     User CRUD, role management
    recordService.js   Record CRUD, filtering, soft-delete
    analyticsService.js Aggregation queries for dashboard
  middleware/
    authenticate.js    JWT verification → req.user
    requireRole.js     Role-based access control guard
    validate.js        Zod schema validation factory
  utils/
    prisma.js          Prisma client singleton
prisma/
  schema.prisma        Data model
  seed.js              Test data seeder
tests/
  api.test.js          Integration tests (Supertest)
  setup.js             Test environment config
```

---

## API Reference

### Authentication

| Method | Path                  | Auth | Description           |
|--------|-----------------------|------|-----------------------|
| POST   | /api/auth/register    | –    | Create account        |
| POST   | /api/auth/login       | –    | Get JWT token         |
| GET    | /api/auth/me          | ✓    | Current user info     |

**Login response:**
```json
{
  "token": "eyJ...",
  "user": { "id": "...", "email": "...", "name": "...", "role": "ADMIN" }
}
```

Use the token as: `Authorization: Bearer <token>`

---

### Financial Records

| Method | Path              | Min Role | Description                         |
|--------|-------------------|----------|-------------------------------------|
| GET    | /api/records      | VIEWER   | List records (filterable, paginated) |
| GET    | /api/records/:id  | VIEWER   | Get single record                   |
| POST   | /api/records      | ANALYST  | Create record                       |
| PATCH  | /api/records/:id  | ANALYST  | Update record (own only for analyst)|
| DELETE | /api/records/:id  | ADMIN    | Soft-delete record                  |

**Query parameters for GET /api/records:**

| Param    | Type   | Description                        |
|----------|--------|------------------------------------|
| type     | string | `INCOME` or `EXPENSE`              |
| category | string | Partial match, case-insensitive    |
| from     | date   | ISO date, e.g. `2024-01-01`        |
| to       | date   | ISO date                           |
| userId   | string | Filter by creator                  |
| page     | number | Default 1                          |
| limit    | number | Default 20, max 100                |

**Create/update body:**
```json
{
  "amount": 1500.00,
  "type": "INCOME",
  "category": "Salary",
  "date": "2024-03-15",
  "notes": "March salary"
}
```

---

### Dashboard

All dashboard endpoints require **ANALYST** or **ADMIN** role.

| Method | Path                          | Description                         |
|--------|-------------------------------|-------------------------------------|
| GET    | /api/dashboard/summary        | Totals, net balance, recent activity |
| GET    | /api/dashboard/trends/monthly | Month-by-month income vs expense    |
| GET    | /api/dashboard/categories     | Spending breakdown by category      |

**GET /api/dashboard/summary** (supports `?from=&to=`):
```json
{
  "totalIncome": 32000,
  "totalExpenses": 12400,
  "netBalance": 19600,
  "incomeCount": 12,
  "expenseCount": 18,
  "byCategory": [
    { "category": "Salary", "type": "INCOME", "total": 30000, "count": 6 }
  ],
  "recentActivity": [...]
}
```

**GET /api/dashboard/trends/monthly** (supports `?year=2024`):
```json
{
  "year": 2024,
  "months": [
    { "month": 1, "income": 5200, "expenses": 1800, "net": 3400 },
    ...
  ]
}
```

**GET /api/dashboard/categories** (supports `?type=EXPENSE&from=&to=`):
```json
[
  { "category": "Rent", "total": 7200, "count": 6, "percentage": 58.06 },
  { "category": "Food", "total": 1400, "count": 6, "percentage": 11.29 }
]
```

---

### Users (Admin only)

| Method | Path           | Description                        |
|--------|----------------|------------------------------------|
| GET    | /api/users     | List all users (paginated)         |
| GET    | /api/users/:id | Get user by ID                     |
| PATCH  | /api/users/:id | Update role, status, name          |
| DELETE | /api/users/:id | Deactivate user (soft delete)      |

---

## Access Control

Role hierarchy: `VIEWER < ANALYST < ADMIN`

| Action                    | VIEWER | ANALYST | ADMIN |
|---------------------------|--------|---------|-------|
| Read records              | ✓      | ✓       | ✓     |
| Create records            | ✗      | ✓       | ✓     |
| Update own records        | ✗      | ✓       | ✓     |
| Update any record         | ✗      | ✗       | ✓     |
| Delete records (soft)     | ✗      | ✗       | ✓     |
| View dashboard/analytics  | ✗      | ✓       | ✓     |
| Manage users              | ✗      | ✗       | ✓     |

Implemented via `requireRole(...roles)` middleware in `src/middleware/requireRole.js`. It uses a numeric level map so "ANALYST or above" is expressed as `requireRole('ANALYST')` — clean and easy to reason about.

---

## Error Handling

All errors return a consistent shape:

```json
{ "error": "Human-readable message" }
```

Validation errors include field detail:
```json
{
  "error": "Validation failed",
  "errors": [
    { "field": "amount", "message": "Amount must be positive" }
  ]
}
```

| Status | When                                     |
|--------|------------------------------------------|
| 400    | Invalid input / validation failure       |
| 401    | Missing, invalid, or expired token       |
| 403    | Authenticated but insufficient role      |
| 404    | Resource not found                       |
| 409    | Conflict (e.g. duplicate email)          |
| 500    | Unexpected server error                  |

---

## Running Tests

```bash
npm test
```

Tests use a separate `test.db` and cover:
- Auth flow (register, login, token validation)
- RBAC enforcement across all roles
- Record CRUD and soft-delete
- Filtering by type, category, date range
- Dashboard calculations
- Validation rejection

---

## Assumptions & Tradeoffs

**Soft delete over hard delete** — Records are marked `isDeleted: true` rather than removed. This preserves audit history and lets admins recover data if needed. Users are similarly deactivated, not deleted.

**Analysts see all records, not just their own** — The assignment describes analysts as able to "view records and access insights". I interpreted this as full read access to all records (useful for a shared dashboard), with write access restricted to their own entries.

**JWT over sessions** — Stateless auth fits a dashboard API well. No session store needed, easier to scale horizontally.

**SQLite for development** — One env var change (`DATABASE_URL="postgresql://..."`) and a `prisma migrate deploy` switches to Postgres. Schema is compatible.

**No rate limiting** — Mentioned as optional. Would add `express-rate-limit` as middleware on auth routes in production.

**Single `amount` field** — Rather than separate debit/credit columns, `type: INCOME | EXPENSE` with a positive `amount` keeps queries simple and the intent explicit.
