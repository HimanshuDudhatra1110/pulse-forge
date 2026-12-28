# PulseForge

A monitoring SaaS for developers: it tells you when your API is down, your server
is unwell or your scheduled job did not run.

```
backend/    Express 5 + TypeScript + MySQL API      (see backend/CLAUDE.md)
frontend/   React + Vite admin panel                (see frontend/CLAUDE.md)
PLAN.md     product proposal, not approved; written before this layout
```

## Where it stands

Built: sign-up and sign-in, sessions and devices, projects and members, and the
admin panel for them.

Not built: monitors, the check worker, incidents, alerts, status pages, servers.

## Run it

Needs Node 22.12+ and MySQL 8 (WampServer on the owner's computer; start it first).

```
cd backend  && npm install && npm run db:migrate && npm run dev   # http://localhost:3000
cd frontend && npm install && npm run dev                         # http://localhost:5173
```

A new machine also needs the `pulseforge` database created and `backend/.env`
filled in from `backend/.env.example`.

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
- **Tenants:** projects (built), with several members. Servers are a second kind of
  tenant; wait for the owner's reference before designing them.
