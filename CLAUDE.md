# PulseForge

A monitoring SaaS for developers: it tells you when your API is down, your server
is unwell or your scheduled job did not run.

```
backend/    Express 5 + TypeScript + MySQL API      (see backend/CLAUDE.md)
frontend/   React + Vite admin panel                (see frontend/CLAUDE.md)
PLAN.md     product proposal, not approved; written before this layout
```

## Where it stands

Built: sign-up and sign-in, sessions and devices, projects and members, server
monitoring (reports from an agent, charts, file changes, SSH logins, alert rules,
alert emails, an email template editor), API monitors and scheduled-job checks with
incidents and a members-only status page per project, SSL certificate and domain
expiry warnings, maintenance windows, incident notes and acknowledge, a
dashboard, forgot password and email verification, and the admin panel.

Checks run in a second process, the worker (`npm run dev:worker` in `backend/`).
Alerts are email only (owner's choice); no webhooks, no public status pages.

The server part was ported from the owner's PHP app "server-health". The agent is
the owner's Bash script, in `agent/` with SSH login collection added. Its log
parser has not been run yet, here or on a server.

## Run it

Needs Node 22.12+ and MySQL 8 (WampServer on the owner's computer; start it first).

```
cd backend  && npm install && npm run db:migrate && npm run dev   # http://localhost:3000
cd backend  && npm run dev:worker   # second terminal: runs the monitor checks
cd frontend && npm install && npm run dev                         # http://localhost:5173
```

A new machine also needs the `pulseforge` database created and `backend/.env`
filled in from `backend/.env.example` (`SECRETS_KEY` is required). To become the
platform admin, sign up and then run
`cd backend && npm run admin:grant -- you@example.com`.

## Rules for the whole repository

- Ask before adding a dependency.
- Records have an integer `id` and a `pid`. **Only `pid` leaves the backend**: in
  responses, URLs, tokens and the UI.
- Commit or push only when asked. Commit messages carry no co-author or tool
  attribution lines.
- Keep the matching `CLAUDE.md` current when structure or decisions change.

## Design decisions (from the owner)

- **Tokens:** access 5 hours, refresh 30 days, both in httpOnly cookies. The
  refresh token is **not** rotated: after 30 days the user signs in again. This was
  chosen knowingly; a stolen refresh token works until then or until the session is
  logged out.
- **No database query to authenticate a request.** Logged-out sessions are held in
  memory, so logout still takes effect at once.
- **Sessions and devices** are stored, so users can see and end each sign-in.
- **Tenants:** projects and servers, each with its own members. A server hosts
  several projects; a project runs on at most one server.
- **Being in a linked project shows nothing about the server.** Only server members
  see it. Linking needs ownership of both.
- **Agent keys** are one pair per server.
- **Email templates** are edited by a platform admin only.
