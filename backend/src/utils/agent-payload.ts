// Reads the agent's report (schema_version 1). Everything except `timestamp` is
// optional and nothing is trusted: a missing or odd value becomes null.

// The agent sends up to this many at once, then forgets them.
export const MAX_FILE_EVENTS = 1000;
export const MAX_SSH_LOGINS = 200;

type Json = Record<string, unknown>;

export const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const object = (value: unknown): Json => (isObject(value) ? value : {});
const list = (value: unknown): Json[] =>
  Array.isArray(value) ? value.filter(isObject) : [];

const numeric = (value: unknown): number | null => {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

const round = (value: number, digits = 2) => Number(value.toFixed(digits));

const decimal = (value: unknown, max = 999999) => {
  const n = numeric(value);
  return n === null ? null : round(Math.max(0, Math.min(max, n)));
};

const percent = (value: unknown) => decimal(value, 100);

const count = (value: unknown, max = Number.MAX_SAFE_INTEGER) => {
  const n = numeric(value);
  return n === null || n < 0 || n > max ? null : Math.trunc(n);
};

export const small = (value: unknown) => count(value, 2_000_000_000);

export const text = (value: unknown, max: number) =>
  typeof value === "string" && value !== "" ? value.slice(0, max) : null;

// ISO 8601 or unix seconds.
export const readTime = (value: unknown): Date | null => {
  if (typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value))) {
    const seconds = Number(value);
    return seconds > 946_684_800 && seconds < 4_102_444_800
      ? new Date(seconds * 1000)
      : null;
  }

  if (typeof value !== "string" || value === "") return null;
  const time = new Date(value);
  const year = time.getUTCFullYear();
  return year >= 2000 && year < 2100 ? time : null;
};

// Real block devices: not loop, snap or pseudo file systems.
const isRealDisk = (disk: Json) => {
  const device = String(disk.device ?? "");
  const mount = String(disk.mount ?? "");
  return (
    device.startsWith("/dev/") &&
    !device.startsWith("/dev/loop") &&
    !/^\/(snap|sys|proc|run|dev)(\/|$)/.test(mount)
  );
};

const usedPercent = (disk: Json) => {
  const total = numeric(disk.total);
  const used = numeric(disk.used);
  return percent(disk.pct ?? (total && used !== null ? (used * 100) / total : null));
};

// Used % by mount point; every disk if none is a real volume.
export const diskUsage = (payload: Json): Map<string, number> => {
  const all = list(payload.disks);
  const real = all.filter(isRealDisk);
  const usage = new Map<string, number>();

  for (const disk of real.length ? real : all) {
    const mount = text(disk.mount, 190);
    const pct = usedPercent(disk);
    if (mount !== null && pct !== null && pct > (usage.get(mount) ?? -1)) {
      usage.set(mount, pct);
    }
  }

  return usage;
};

export const readMetrics = (payload: Json) => {
  const cpu = object(payload.cpu);
  const memory = object(payload.memory);
  const mysql = object(payload.mysql);
  const apache = object(payload.apache);
  const load = Array.isArray(cpu.load_averages) ? cpu.load_averages : [];

  const memTotalKb = count(memory.total_kb);
  const memAvailableKb = count(memory.available_kb);
  let memUsedPct = percent(memory.used_pct);
  if (memUsedPct === null && memTotalKb && memAvailableKb !== null) {
    memUsedPct = percent(((memTotalKb - memAvailableKb) * 100) / memTotalKb);
  }

  let diskMaxPct: number | null = null;
  let diskMaxMount: string | null = null;
  for (const [mount, pct] of diskUsage(payload)) {
    if (diskMaxPct === null || pct > diskMaxPct) {
      diskMaxPct = pct;
      diskMaxMount = mount;
    }
  }

  let netRxBytes: number | null = null;
  let netTxBytes: number | null = null;
  for (const network of list(payload.network)) {
    if (network.interface === "lo") continue;
    netRxBytes = (netRxBytes ?? 0) + (count(network.rx) ?? 0);
    netTxBytes = (netTxBytes ?? 0) + (count(network.tx) ?? 0);
  }

  const services = isObject(payload.services) ? Object.values(payload.services) : null;
  const failed = Array.isArray(payload.failed_services)
    ? payload.failed_services.join(", ")
    : String(payload.failed_services ?? "");
  const cpuLoad = numeric(apache.CPULoad);

  return {
    uptimeSeconds: count(payload.uptime_seconds),
    cpuUsage: percent(cpu.usage_pct),
    cpuIowait: percent(cpu.iowait_pct),
    cpuCores: small(cpu.cores),
    load1: decimal(load[0]),
    load5: decimal(load[1]),
    load15: decimal(load[2]),
    memTotalKb,
    memAvailableKb,
    memUsedPct,
    swapTotalKb: count(memory.swap_total_kb),
    swapUsedKb: count(memory.swap_used_kb),
    diskMaxPct,
    diskMaxMount,
    netRxBytes,
    netTxBytes,
    tcpEstablished: small(payload.tcp_established),
    loggedInSessions: small(payload.logged_in_sessions),
    servicesInactive: services
      ? services.filter((state) => state !== "active").length
      : null,
    failedServices: failed.trim() ? failed.trim().slice(0, 500) : null,
    mysqlThreadsConnected: small(mysql.Threads_connected),
    mysqlThreadsRunning: small(mysql.Threads_running),
    mysqlConnPct: percent(mysql.connection_usage_pct),
    mysqlSlowQueries: count(mysql.Slow_queries),
    mysqlAbortedConnects: count(mysql.Aborted_connects),
    apacheBusyWorkers: small(apache.BusyWorkers),
    apacheIdleWorkers: small(apache.IdleWorkers),
    apacheTotalAccesses: count(apache["Total Accesses"]),
    apacheCpuLoad: cpuLoad === null ? null : round(Math.max(0, cpuLoad), 4),
  };
};

export const readFileMonitor = (payload: Json, fallback: Date) => {
  const monitor = object(payload.file_monitor);
  const events = list(monitor.events)
    .filter((event) => typeof event.path === "string" && event.path !== "")
    .slice(0, MAX_FILE_EVENTS)
    .map((event) => ({
      eventAt: readTime(event.time) ?? fallback,
      event: String(event.event ?? "?").slice(0, 80),
      path: (event.path as string).slice(0, 1000),
      codeLike: Boolean(event.code_like),
      monitorMode: text(event.monitor_mode, 40),
    }));

  return {
    events,
    // The agent may have seen more than it sent.
    fileEventCount: small(monitor.event_count) ?? events.length,
    fileChanges: Boolean(monitor.has_changes),
    watcherRunning:
      "watcher_running" in monitor ? Boolean(monitor.watcher_running) : null,
  };
};

// The SSH connections seen since the agent's previous report.
export const readSshLogins = (payload: Json, fallback: Date) =>
  list(object(payload.ssh_monitor).connections)
    .filter((c) => text(c.username, 64) !== null || text(c.source_ip, 45) !== null)
    .slice(0, MAX_SSH_LOGINS)
    .map((c) => ({
      loginAt: readTime(c.timestamp) ?? fallback,
      username: text(c.username, 64) ?? "?",
      sourceIp: text(c.source_ip, 45) ?? "?",
      sourcePort: count(c.source_port, 65535) ?? 0,
      authMethod: text(c.authentication_method, 40)?.toLowerCase() ?? null,
      status:
        String(c.status ?? "accepted")
          .trim()
          .toLowerCase()
          .slice(0, 20) || "accepted",
    }));
