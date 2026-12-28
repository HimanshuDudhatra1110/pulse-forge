# Backend

Express 5, TypeScript (ESM, `.js` import paths), Drizzle ORM, MySQL 8, Zod.

## Layers

Each layer calls only the one below it.

| Folder | Job |
|---|---|
| `routes/` | URL to middleware and controller |
| `controllers/` | read the request, send the response. No business rules |
| `services/` | business rules and permission checks. No Express |
| `repositories/` | database queries only |
| `models/` | Drizzle tables; `columns.ts` holds the shared columns |

Also: `middlewares/`, `validators/` (Zod), `config/`, `errors/`, `utils/`, `types/`.

## Commands

```
npm run dev          npm test             npm run type-check
npm run lint         npm run format       npm run build && npm start
npm run db:generate  # after changing a model
npm run db:migrate   # apply migrations
```

Tests need MySQL on `127.0.0.1:3306` (root, no password; override with
`TEST_DATABASE_SERVER`). Each file creates and drops its own database.

## Database

- Every entity has `id` (internal) and `pid` (public): 8 lowercase letters and
  digits, 16 for sessions. Join tables need no `pid`. Create pids with
  `insertWithPid`. Lowercase only, because MySQL compares without regard to case.
- Never return a row straight from a table with `id`: select the fields to show.
- The owner's WAMP defaults to MyISAM with strict mode off. `config/migrator.ts`
  forces InnoDB and `config/database.ts` forces strict mode. Run migrations with
  `npm run db:migrate`, not `drizzle-kit migrate`.

## Authentication

| Cookie | Path | Life |
|---|---|---|
| `accessToken` | `/api` | 5 hours |
| `refreshToken` | `/api/auth` | 30 days, fixed from sign-in |
| `deviceId` | `/api/auth` | 400 days, renewed at each sign-in |

- Errors are `{ message, code, action?, errors? }`. `action: "refresh"` means call
  `POST /api/auth/refresh`; `action: "login"` means sign in again.
- A session row keeps the `jti` of its refresh token. Refresh issues only a new
  access token.
- `authenticate` checks the signature and the in-memory list in
  `services/revocation.service.ts`. The list is reloaded from the database at
  startup. **It assumes one server process**: before running several, share it
  (Redis, or reload it every few seconds).
- One active session per user and device; signing in again replaces it.
- `lastUsedAt` changes only at sign-in and refresh.
- Rate limits on sign-in and sign-up are per IP, in memory. Behind a proxy that is
  not on the same machine, set `trust proxy` in `app.ts`.

## Projects

Every project action starts with `requireMembership` or `requireOwner`
(`services/project.service.ts`). Outsiders get 404, not 403. A project always
keeps at least one owner. Members are added by the email of an existing account.

## Routes (all under `/api`)

```
GET    /health
POST   /auth/register | login | refresh | logout
GET    /auth/me | sessions
DELETE /auth/sessions/:sessionPid
GET    /projects                  POST /projects
GET    /projects/:projectPid      PATCH, DELETE the same
GET    /projects/:projectPid/members      POST the same
DELETE /projects/:projectPid/members/:userPid
```
