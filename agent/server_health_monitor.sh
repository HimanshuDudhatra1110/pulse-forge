#!/usr/bin/env bash
# Ubuntu monitoring agent. Run as a dedicated privileged systemd service.
set -uo pipefail
umask 077
SERVER_ID="$(hostname)"
API_ENDPOINT=""
API_TOKEN=""
APP_SECRET=""
REPORT_INTERVAL=60
STATE_DIR=/var/lib/server-monitor
MYSQL_DEFAULTS_FILE=/etc/server-monitor-mysql.cnf
APACHE_STATUS_URL=http://127.0.0.1/server-status?auto
PROJECT_DIRS=(/var/www/example)
EXCLUDE_DIRS=(.git node_modules cache logs sessions)
CODE_ONLY_DIRS=(uploads images certificate/images tmp)
CODE_PATTERN='\.(php[0-9]*|phtml|phar|pht|htaccess|ini|env|js|sh)$'
MONITOR_SERVICES=(apache2 mysql redis-server cron fail2ban docker)
SSL_DOMAINS=()
[[ ! -f /etc/server-monitor.env ]] || source /etc/server-monitor.env
[[ "$APP_SECRET" =~ ^[0-9a-fA-F]{64}$ ]] || {
    echo "Invalid APP_SECRET: Expected 64 hexadecimal characters" >&2
    exit 1
}

/usr/bin/python3 -c "from cryptography.hazmat.primitives.ciphers.aead import AESGCM" || {
    echo "Missing python3-cryptography dependency" >&2
    exit 1
}
for cmd in jq sqlite3 inotifywait curl flock timeout ss; do command -v "$cmd" >/dev/null || { echo "Missing dependency: $cmd" >&2; exit 1; }; done
[[ "$API_ENDPOINT" == https://* && -n "$API_TOKEN" ]] || { echo 'Configure HTTPS API_ENDPOINT and API_TOKEN' >&2; exit 1; }
mkdir -p "$STATE_DIR"; chmod 700 "$STATE_DIR"
exec 9>"$STATE_DIR/agent.lock"; flock -n 9 || exit 1
DB="$STATE_DIR/monitor.db"
sql(){ sqlite3 -batch -cmd '.timeout 10000' "$DB" "$@"; }
quote(){ local v=${1//\'/\'\'}; printf "'%s'" "$v"; }
sql 'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS state(key TEXT PRIMARY KEY, value TEXT NOT NULL);' >/dev/null || exit 1
# Match literal directory names or relative directory paths at component boundaries.
# Escape regex metacharacters before constructing the inotify exclusion expression.
exclude_regex(){
  local d escaped result=''
  for d in "${EXCLUDE_DIRS[@]}"; do
    d=${d%/}; [[ -n "$d" ]] || continue
    escaped=$(printf '%s' "$d" | sed 's/[][\\.^$*+?(){}|]/\\&/g')
    if [[ "$d" == /* ]]; then escaped="^$escaped(/|$)"; else escaped="(^|/)$escaped(/|$)"; fi
    result+="${result:+|}$escaped"
  done
  printf '%s' "$result"
}
code_only_path(){
  local parent=${1%/*} d
  for d in "${CODE_ONLY_DIRS[@]}"; do
    d=${d%/}; [[ -n "$d" ]] || continue
    if [[ "$d" == /* ]]; then
      [[ "$parent" == "$d" || "$parent" == "$d/"* ]] && return 0
    else
      [[ "/$parent/" == *"/$d/"* ]] && return 0
    fi
  done
  return 1
}
watch(){
  local dirs=() args=() d event path data regex code mode
  for d in "${PROJECT_DIRS[@]}"; do [[ ! -d "$d" ]] || dirs+=("$d"); done
  ((${#dirs[@]})) || return 1
  regex=$(exclude_regex)
  [[ -z "$regex" ]] || args+=(--exclude "$regex")
  inotifywait -q -m -r -e close_write,create,delete,moved_from,moved_to,attrib "${args[@]}" --format '%e%0%w%f%0' --no-newline "${dirs[@]}" |
  while IFS= read -r -d '' event && IFS= read -r -d '' path; do
    [[ "$event" != *ISDIR* ]] || continue
    code=$(jq -cn --arg path "$path" --arg pattern "$CODE_PATTERN" '$path|test($pattern;"i")') || continue
    mode=all_files
    if code_only_path "$path"; then
      [[ "$code" == true ]] || continue
      mode=code_only
    fi
    data=$(jq -cn --arg path "$path" --arg event "$event" --arg time "$(date -u +%FT%TZ)" --argjson code "$code" --arg mode "$mode" '{path:$path,event:$event,time:$time,code_like:$code,monitor_mode:$mode}') || continue
    sql "INSERT INTO events(data) VALUES($(quote "$data"));" || echo 'Event persistence failed' >&2
  done
}

watch & WATCH_PID=$!
trap 'kill "$WATCH_PID" 2>/dev/null || true; exit 0' TERM INT
cpu(){
  local a b
  a=$(head -1 /proc/stat); sleep 5; b=$(head -1 /proc/stat)
  awk -v a="$a" -v b="$b" 'BEGIN{split(a,x);split(b,y);for(i=2;i<=9;i++)t+=y[i]-x[i]; idle=y[5]-x[5]; wait=y[6]-x[6]; if(t>0)printf "{\"usage_pct\":%.2f,\"iowait_pct\":%.2f}",100*(t-idle-wait)/t,100*wait/t;else print "null"}'
}
mysql_stats(){
  [[ -r "$MYSQL_DEFAULTS_FILE" ]] && command -v mysql >/dev/null || { echo null; return; }
  local raw
  raw=$(timeout 10 mysql --defaults-extra-file="$MYSQL_DEFAULTS_FILE" -NBe "SHOW GLOBAL STATUS WHERE Variable_name IN ('Threads_connected','Threads_running','Aborted_connects','Slow_queries','Max_used_connections'); SHOW GLOBAL VARIABLES LIKE 'max_connections';" 2>/dev/null) || { echo null; return; }
  jq -Rn '[inputs|split("\t")|{key:.[0],value:(.[1]|tonumber)}]|from_entries|. + {connection_usage_pct:(if .max_connections>0 then .Threads_connected/.max_connections*100 else null end)}' <<< "$raw"
}
apache_stats(){
  local raw
  raw=$(curl -fsS --max-time 5 "$APACHE_STATUS_URL") || { echo null; return; }
  jq -Rn '[inputs|capture("^(?<key>[^:]+): (?<value>[0-9.]+)$")?|.value|=tonumber]|from_entries' <<< "$raw"
}
# SSH sign-ins from the journal since the last report. Prints
# {"cursor": "...", "connections": [...]}; the cursor is saved with the report.
ssh_logins(){
  local cursor
  local from=(--since '2 minutes ago')
  cursor=$(sql "SELECT value FROM state WHERE key='ssh_cursor';") || cursor=''
  [[ -z "$cursor" ]] || from=("--after-cursor=$cursor")
  # sshd logs as "sshd", and as "sshd-session" from OpenSSH 9.8.
  timeout 8 journalctl -o json --no-pager "${from[@]}" SYSLOG_IDENTIFIER=sshd SYSLOG_IDENTIFIER=sshd-session 2>/dev/null |
    ssh_parse
}
ssh_parse(){
  jq -cn '
    reduce inputs as $e ({cursor: "", connections: []};
      .cursor = $e.__CURSOR
      | (first($e.MESSAGE | strings
          | capture("^(?<result>Accepted|Failed) (?<method>\\S+) for (?:invalid user )?(?<user>.*) from (?<ip>\\S+) port (?<port>\\d+)")) // null) as $m
      | if $m == null then . else .connections += [{
          timestamp: ($e.__REALTIME_TIMESTAMP | tonumber / 1000000 | floor | todate),
          username: $m.user,
          source_ip: $m.ip,
          source_port: ($m.port | tonumber),
          authentication_method: $m.method,
          status: (if $m.result == "Accepted" then "accepted" else "failed" end)
        }] end)
    # The server keeps 200 a report: accepted ones first, then the newest.
    | .connections |= (reverse | (map(select(.status == "accepted")) + map(select(.status != "accepted")))[:200])'
}
collect(){
  local cpuval mem disks services='{}' git='[]' d s g apache mysql events maxid id payload watcher load net tcp sshusers failed ssl='[]' expiry ssh
  cpuval=$(cpu)
  mem=$(awk '/^MemTotal:/{t=$2}/^MemAvailable:/{a=$2}/^SwapTotal:/{s=$2}/^SwapFree:/{f=$2}END{printf "{\"total_kb\":%d,\"available_kb\":%d,\"used_pct\":%.2f,\"swap_total_kb\":%d,\"swap_used_kb\":%d}",t,a,100*(t-a)/t,s,s-f}' /proc/meminfo)
  disks=$(df -P -k -x tmpfs -x devtmpfs | jq -Rn '[inputs|capture("^(?<device>\\S+)\\s+(?<total>\\d+)\\s+(?<used>\\d+)\\s+(?<available>\\d+)\\s+(?<pct>\\d+)%\\s+(?<mount>.*)$")?|.total|=tonumber|.used|=tonumber|.available|=tonumber|.pct|=tonumber]')
  for s in "${MONITOR_SERVICES[@]}"; do services=$(jq -c --arg s "$s" --arg v "$(systemctl is-active "$s" 2>/dev/null || true)" '.+{($s):$v}' <<< "$services"); done
  for d in "${PROJECT_DIRS[@]}"; do
    g=$(timeout 8 git -C "$d" rev-parse HEAD 2>/dev/null) || g=''
    git=$(jq -c --arg path "$d" --arg commit "$g" --arg branch "$(timeout 8 git -C "$d" branch --show-current 2>/dev/null || true)" --arg status "$(timeout 8 git -C "$d" status --porcelain 2>/dev/null || true)" '.+[{path:$path,commit:$commit,branch:$branch,status:$status}]' <<< "$git")
  done
  mysql=$(mysql_stats); apache=$(apache_stats)
  load=$(awk '{printf "[%s,%s,%s]",$1,$2,$3}' /proc/loadavg)
  net=$(jq -Rn '[inputs|capture("^\\s*(?<interface>[^: ]+):\\s*(?<rx>\\d+)(?:\\s+\\d+){7}\\s+(?<tx>\\d+)")?|.rx|=tonumber|.tx|=tonumber]' </proc/net/dev)
  tcp=$(ss -Htan state established | wc -l); sshusers=$(who | wc -l)
  ssh=$(ssh_logins) || ssh='{"cursor":"","connections":[]}'
  failed=$(systemctl --failed --no-legend --plain 2>/dev/null || true)
  for d in "${SSL_DOMAINS[@]}"; do expiry=$(timeout 8 openssl s_client -connect "$d:443" -servername "$d" </dev/null 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null || true); ssl=$(jq -c --arg domain "$d" --arg expiry "$expiry" '.+[{domain:$domain,expiry:$expiry}]' <<< "$ssl"); done
  maxid=$(sql 'SELECT COALESCE(MAX(id),0) FROM (SELECT id FROM events ORDER BY id LIMIT 1000);') || return 1
  events=$(sql "SELECT COALESCE(json_group_array(json(data)),'[]') FROM events WHERE id <= $maxid;") || return 1
  watcher=false; kill -0 "$WATCH_PID" 2>/dev/null && watcher=true
  id=$(cat /proc/sys/kernel/random/uuid)
  payload=$(jq -cn --arg id "$id" --arg server "$SERVER_ID" --arg host "$(hostname)" --arg time "$(date -u +%FT%TZ)" --arg os "$(. /etc/os-release; echo "$PRETTY_NAME")" --arg kernel "$(uname -r)" --argjson uptime "$(awk '{print int($1)}' /proc/uptime)" --argjson cores "$(nproc)" --argjson cpu "$cpuval" --argjson load "$load" --argjson memory "$mem" --argjson disks "$disks" --argjson services "$services" --argjson git "$git" --argjson mysql "$mysql" --argjson apache "$apache" --argjson events "$events" --argjson watcher "$watcher" --argjson network "$net" --argjson tcp "$tcp" --argjson users "$sshusers" --arg failed "$failed" --argjson ssh "$ssh" --argjson ssl "$ssl" '{schema_version:1,report_id:$id,server_id:$server,hostname:$host,timestamp:$time,os:$os,kernel:$kernel,uptime_seconds:$uptime,cpu:($cpu+{cores:$cores,load_averages:$load}),memory:$memory,disks:$disks,mysql:$mysql,apache:$apache,services:$services,git:$git,network:$network,tcp_established:$tcp,logged_in_sessions:$users,failed_services:$failed,ssl:$ssl,file_monitor:{watcher_running:$watcher,has_changes:($events|length>0),event_count:($events|length),events:$events},ssh_monitor:{connections:$ssh.connections}}') || return 1
  local cursor keep=''
  cursor=$(jq -r '.cursor' <<< "$ssh")
  [[ -z "$cursor" ]] || keep="INSERT OR REPLACE INTO state VALUES('ssh_cursor',$(quote "$cursor"));"
  # On standard input: a large report does not fit in a command argument.
  sql <<< "BEGIN IMMEDIATE; INSERT INTO outbox VALUES($(quote "$id"),$(quote "$payload")); DELETE FROM events WHERE id <= $maxid; $keep COMMIT;" || return 1
}
submit(){
  encrypt_payload() {
    APP_SECRET="$APP_SECRET" /usr/bin/python3 -c '
import os
import sys
import json
import base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

key = bytes.fromhex(os.environ["APP_SECRET"])
nonce = os.urandom(12)
payload = sys.stdin.buffer.read()

encrypted = AESGCM(key).encrypt(nonce, payload, None)

print(json.dumps({
    "encrypted": True,
    "algorithm": "aes-256-gcm",
    "iv": base64.b64encode(nonce).decode(),
    "tag": base64.b64encode(encrypted[-16:]).decode(),
    "data": base64.b64encode(encrypted[:-16]).decode()
}))
'
}
  local id payload encrypted_payload code

  while IFS= read -r id; do
    [[ -n "$id" ]] || continue

    payload=$(sql "SELECT data FROM outbox WHERE id=$(quote "$id");") || return

    # Encrypt payload before API submission
    encrypted_payload=$(printf '%s' "$payload" | encrypt_payload) || {
        echo "Payload encryption failed; retaining report" >&2
        return 1
    }

    code=$(printf '%s' "$encrypted_payload" | curl -sS \
        --max-time 20 \
        -o /dev/null \
        -w '%{http_code}' \
        -H 'Content-Type: application/json' \
        -H "Authorization: Bearer $API_TOKEN" \
        -H "Idempotency-Key: $id" \
        --data-binary @- \
        "$API_ENDPOINT") || return

    [[ "$code" == 2* ]] || {
        echo "API returned HTTP $code; retaining report" >&2
        return
    }

    sql "DELETE FROM outbox WHERE id=$(quote "$id");" || return

  done < <(sql 'SELECT id FROM outbox ORDER BY rowid LIMIT 10;')
}
while true; do
  start=$SECONDS
  if ! kill -0 "$WATCH_PID" 2>/dev/null; then wait "$WATCH_PID" || true; watch & WATCH_PID=$!; fi
  collect || echo 'Health collection failed' >&2
  submit
  elapsed=$((SECONDS-start)); ((elapsed>=REPORT_INTERVAL)) || sleep "$((REPORT_INTERVAL-elapsed))"
done
