# Agent

`server_health_monitor.sh` runs on each monitored Ubuntu server, as a privileged
systemd service, and posts an encrypted report to PulseForge every minute.

Installing it: see [SETUP.md](SETUP.md), which the app also offers as a download.
Keep it, `frontend/src/components/setup-steps.tsx` and the script in step.

## Settings

Set these in `/etc/server-monitor.env`, which the script reads. Never write real
values into the script.

- `SERVER_ID`, `API_ENDPOINT`, `API_TOKEN`, `APP_SECRET`: shown when the server is
  added in PulseForge.
- `PROJECT_DIRS=(/var/www/site /var/www/other)`: folders to watch for file changes.

It needs `jq`, `sqlite3`, `inotifywait`, `curl`, `flock`, `timeout`, `ss`,
`journalctl` and `python3-cryptography`.

## SSH logins

Accepted and failed sign-ins are read from the system journal (`sshd` and
`sshd-session`). The journal position is saved together with each report, so a
report waiting to be sent loses nothing. At most 200 go in one report, accepted
ones first.

## Updating a server

Copy your `PROJECT_DIRS` line into `/etc/server-monitor.env` first, then replace
the script and restart the service.
