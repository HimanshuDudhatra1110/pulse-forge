# PulseForge server agent: setup guide

The agent is one Bash script. It runs on your server as a service and sends an
encrypted report to PulseForge every minute.

## What you need

- An Ubuntu server, and a user who can run `sudo`.
- Your PulseForge address, reachable from that server over **HTTPS**.
- The server added in PulseForge (**Servers > Add server**), which gives you four
  values: `API_ENDPOINT`, `API_TOKEN`, `APP_SECRET` and `SERVER_ID`. The token and
  secret are shown once. Lost them? Open the server's **Settings** and choose
  **Make new credentials**.

Below, replace `YOUR-PULSEFORGE` with your PulseForge address.

## 1. Install what the agent needs

```bash
sudo apt update
sudo apt install -y jq sqlite3 inotify-tools curl iproute2 python3-cryptography
```

## 2. Save the settings

```bash
sudo tee /etc/server-monitor.env >/dev/null <<'EOF'
API_ENDPOINT="https://YOUR-PULSEFORGE/api/v1/ingest/SERVER_ID"
API_TOKEN="paste the token"
APP_SECRET="paste the secret"
SERVER_ID="paste the server id"
PROJECT_DIRS=(/var/www/html)
EOF
sudo chmod 600 /etc/server-monitor.env
```

## 3. Install and start the agent

```bash
sudo curl -fsSL https://YOUR-PULSEFORGE/api/v1/agent/script -o /usr/local/sbin/server-monitor.sh
sudo chmod 700 /usr/local/sbin/server-monitor.sh
sudo tee /etc/systemd/system/server-monitor.service >/dev/null <<'EOF'
[Unit]
Description=PulseForge server agent
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/local/sbin/server-monitor.sh
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now server-monitor
```

You can also download the script in your browser and copy it to the server with
`scp`, then run the same `chmod` and service commands.

## 4. Check it

```bash
sudo systemctl status server-monitor
sudo journalctl -u server-monitor -n 30
```

The first report arrives about a minute after the start, and the server turns
from "Waiting for first report" to online.

## Optional settings

Add these lines to `/etc/server-monitor.env`, then run
`sudo systemctl restart server-monitor`.

| Setting | What it does | Default |
| --- | --- | --- |
| `PROJECT_DIRS=(/var/www/a /var/www/b)` | Folders watched for file changes and Git state | `/var/www/example` |
| `EXCLUDE_DIRS=(.git node_modules)` | Folders never watched | `.git node_modules cache logs sessions` |
| `CODE_ONLY_DIRS=(uploads tmp)` | Only code files are reported from these | `uploads images certificate/images tmp` |
| `MONITOR_SERVICES=(nginx mysql)` | Services whose state is reported | `apache2 mysql redis-server cron fail2ban docker` |
| `SSL_DOMAINS=(example.com)` | Certificates to check from the server (needs `openssl`) | none |
| `REPORT_INTERVAL=60` | Seconds between reports | `60` |

### MySQL numbers

Install the client (`sudo apt install -y mysql-client`), make a MySQL user that
may only read status, and save its login:

```bash
sudo tee /etc/server-monitor-mysql.cnf >/dev/null <<'EOF'
[client]
user=monitor
password=change-this
EOF
sudo chmod 600 /etc/server-monitor-mysql.cnf
```

### Apache numbers

Turn on the status page, which answers only to the server itself:
`sudo a2enmod status && sudo systemctl restart apache2`.

## Problems

| Message in the journal | What to do |
| --- | --- |
| `Invalid APP_SECRET` | Copy the secret again: 64 characters, no spaces |
| `Configure HTTPS API_ENDPOINT and API_TOKEN` | The address must start with `https://` |
| `Missing dependency: ...` | Run step 1 again |
| `API returned HTTP 401` | The keys were replaced or are wrong. Make new ones |
| `API returned HTTP ...`, report retained | PulseForge is unreachable; reports are kept and sent later |

## Update or remove

To update, download the script again (first command of step 3) and run
`sudo systemctl restart server-monitor`.

To remove:

```bash
sudo systemctl disable --now server-monitor
sudo rm /etc/systemd/system/server-monitor.service /usr/local/sbin/server-monitor.sh
sudo rm /etc/server-monitor.env
sudo rm -rf /var/lib/server-monitor
```
