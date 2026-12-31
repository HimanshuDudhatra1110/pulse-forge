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
npm run admin:grant -- email [--revoke]   # platform admin
```

`tests/agent.ts` does what the real agent does, so tests can post reports.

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
keeps at least one owner. Members are added by email: an existing account joins at
once, anyone else gets an invitation (below).

## People and invitations

- `contacts` is each user's own list to pick from. It grants nothing. Adding a
  member puts them on it.
- `invitations` are one-time links (7 days, stored hashed) for an email with no
  account: to a project, a server, or only the list (`scope` p/s/u + id).
- With a mail server the link goes only by email, so following it proves the
  address: all open invitations for it apply, then and at later sign-ins.
  Without one the inviter gets the link to pass on, the address stays unverified
  and a link applies only its own invitation. **Never return the link when mail
  is configured.**
- An invitation from someone who is no longer an owner is dropped, not applied.

## Servers

Same shape as projects: `requireServerMember` (404) or `requireServerOwner` (403)
in `services/server.service.ts`; a server keeps at least one owner.

- The agent's token is stored as a SHA-256 hash; its encryption secret is sealed
  with `SECRETS_KEY`. Both are returned once, on create and on rotate.
- `POST /api/v1/ingest/:serverPid` is for the agent: Bearer token, AES-256-GCM body,
  4 MB limit, its own `{ ok, error }` answers. **Deployed agents depend on this
  protocol; keep requests and the meaning of 2xx as they are.** The token is checked
  before the body is read. It is mounted in `app.ts` before the 100 kB parser.
- **Never refuse for good.** The agent sends its oldest report first and retries it
  until it gets a 2xx. Anything that can never be stored (more than 24 h off, too
  large, not JSON, server disabled) is answered `200 { ok, discarded }`. 401, 422
  and 5xx are only for what can still be fixed.
- A report's raw JSON is kept gzipped; the charted numbers are also columns.
- In a one-table `select`, Drizzle writes columns in `sql` without their table name.
  A correlated subquery must name the tables itself (see `listReports`).

## Alerts

`services/monitor.service.ts` runs every minute in the API process (**one process
only**): silent servers, then each rule in `services/alerts/engine.ts`. Rules, their
limits and wording are all in `services/alerts/rules.ts`. Every rule is off until a
server owner switches it on.

- Rules judge only reports that arrived soon after they were collected, so a backlog
  raises no alerts. A slow server clock is allowed for, up to an hour.
- Disabling a server closes its open incidents. Removing a member also removes
  their address from the server's alert list.
- The general alert emails hold both `{{files}}` and `{{logins}}`; the one that does
  not apply is empty.

Emails are templates in the database (`services/email/`), seeded at startup. Values
are escaped except the ready-made tables; templates are cleaned with `sanitize-html`
on save. Without `SMTP_HOST`, nothing is sent; in development each email is saved
to `storage/mail/`.

## Known limits

- A failed email is logged and not retried, and is sent inside the monitor run, so a
  slow mail server delays the other servers' checks.
- Alerts have no hysteresis: a value hovering at a limit can fire and recover often.
- Two sign-ins from one device at the same instant can leave two sessions.

## Lists

Every list endpoint takes `page` and `perPage` (50 by default, 100 at most) and
answers with `total`, `page`, `perPage` and `pages` (`utils/pagination.ts`). A
repository's `window` argument is optional, for code that needs every row.

## Platform admin

`users.role = 'ADMIN'`, checked in the database on every `/api/admin` request.
The admin manages accounts (`adminUser.service.ts`): create, disable, reset the
password, grant admin, and add to or remove from any project. Accounts are never
deleted. Disabling signs the user out at once and takes their address off every
server's alert list. An admin cannot disable or demote themselves.

## Routes (all under `/api`)

```
GET    /health
POST   /v1/ingest/:serverPid                      (agent only)
POST   /auth/register | login | refresh | logout
GET    /auth/me | sessions
DELETE /auth/sessions (all but this one) | /auth/sessions/:sessionPid
GET    /projects                  POST /projects
GET    /projects/:projectPid      PATCH, DELETE the same
GET    /projects/:projectPid/members      POST the same
DELETE /projects/:projectPid/members/:userPid
GET    /projects/:projectPid/invitations   DELETE .../:pid   POST .../:pid/resend
        (the same under /servers/:serverPid; owners only)
GET    /people        POST the same       DELETE .../:pid   POST .../:pid/invite
POST   /auth/invitation (what a link is for)
GET    /servers                   POST /servers
GET    /servers/:serverPid        PATCH, DELETE the same
POST   /servers/:serverPid/credentials
GET    /servers/:serverPid/members        POST the same; DELETE .../:userPid
POST   /servers/:serverPid/projects       DELETE .../:projectPid
GET    /servers/:serverPid/metrics | reports | reports/:reportPid
GET    /servers/:serverPid/file-events | ssh-logins
GET    /servers/:serverPid/alert-rules    PUT the same
GET    /alerts | /alerts/:alertPid
       /admin/users ...  /admin/projects
       /admin/email-templates ...         /admin/email, /admin/email/test
```

## Alerts

- The checks only record alert emails; `alertQueue.service` sends them on its own
  timer and retries failures after 1, 5, 15 and 60 minutes. Without a mail server
  an email fails at once.
- An open alert clears only when the value is 5% under its limit, so a value on
  the limit does not send alert and recovery in turns.

## Monitors

- `src/worker.ts` claims due monitors with `FOR UPDATE SKIP LOCKED`, so several
  workers may run. It only records alert emails; the API process sends them.
  Without a worker, monitors stay "Waiting".
- A heartbeat is `GET|POST /api/v1/ping/:token` (`/fail` reports a failed job).
- Monitor addresses come from users: `utils/http-check.ts` refuses private and
  local ones, after DNS lookup and on every redirect. `ALLOW_PRIVATE_TARGETS=true`
  switches that off, for development or watching your own network.
- Uptime is computed from incidents, not from the stored checks. Time paused
  counts as up.

## Maintenance, expiry, account links

- A maintenance window belongs to a project or a server. Monitors open no
  incident during one; a server is not judged at all, so its event alerts
  arrive afterwards. Recovery emails are always sent.
- The worker also reads each API monitor's certificate and domain dates once a
  day (RDAP; some country endings give none) and warns at the days chosen on the
  monitor (30, 14, 7 and 1 unless changed).
- Verify and reset links are one-time, stored hashed, with the secret after `#`.
  New accounts must verify when `REQUIRE_EMAIL_VERIFICATION` is true, or unset
  with SMTP configured. Accounts an admin creates count as verified.
