// Does what server_health_monitor.sh does: encrypt the report and post it.
import { createCipheriv, randomBytes, randomUUID } from "node:crypto";

export interface Credentials {
  serverId: string;
  apiToken: string;
  appSecret: string;
}

export const report = (serverId: string, overrides: Record<string, unknown> = {}) => ({
  schema_version: 1,
  report_id: randomUUID(),
  server_id: serverId,
  hostname: "web-1",
  timestamp: new Date().toISOString(),
  os: "Ubuntu 24.04",
  kernel: "6.8.0",
  uptime_seconds: 86_400,
  cpu: { usage_pct: 12.5, iowait_pct: 0.5, cores: 2, load_averages: [0.3, 0.2, 0.1] },
  memory: {
    total_kb: 2_000_000,
    available_kb: 1_000_000,
    used_pct: 50,
    swap_total_kb: 1000,
    swap_used_kb: 100,
  },
  disks: [
    { device: "/dev/root", total: 100, used: 40, available: 60, pct: 40, mount: "/" },
    {
      device: "/dev/loop1",
      total: 10,
      used: 10,
      available: 0,
      pct: 100,
      mount: "/snap/x",
    },
  ],
  mysql: {
    Threads_connected: 4,
    Threads_running: 1,
    max_connections: 150,
    connection_usage_pct: 2.7,
  },
  apache: { BusyWorkers: 2, IdleWorkers: 8, "Total Accesses": 1000 },
  services: { apache2: "active", redis: "inactive" },
  network: [
    { interface: "lo", rx: 5, tx: 5 },
    { interface: "eth0", rx: 1000, tx: 2000 },
  ],
  tcp_established: 3,
  logged_in_sessions: 1,
  failed_services: "",
  file_monitor: { watcher_running: true, has_changes: false, event_count: 0, events: [] },
  ...overrides,
});

export const send = async (
  url: string,
  credentials: Credentials,
  payload: unknown,
  options: { token?: string; secret?: string } = {},
) => {
  const iv = randomBytes(12);
  const key = Buffer.from(options.secret ?? credentials.appSecret, "hex");
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(payload)), cipher.final()]);

  const response = await fetch(`${url}/api/v1/ingest/${credentials.serverId}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${options.token ?? credentials.apiToken}`,
    },
    body: JSON.stringify({
      encrypted: true,
      algorithm: "aes-256-gcm",
      iv: iv.toString("base64"),
      tag: cipher.getAuthTag().toString("base64"),
      data: data.toString("base64"),
    }),
  });

  return { status: response.status, body: (await response.json()) as any };
};
