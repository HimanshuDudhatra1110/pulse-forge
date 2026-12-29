import {
  boolean,
  double,
  index,
  int,
  mysqlTable,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { bigId, blob, bytes, moment, reference } from "./columns.js";
import { servers } from "./server.model.js";

// One row per agent report, about one a minute per server.
export const serverReports = mysqlTable(
  "server_reports",
  {
    id: bigId(),
    // The agent's own report id, so a retried report is stored once.
    pid: varchar("pid", { length: 64 }).notNull(),
    serverId: reference("server_id").references(() => servers.id, {
      onDelete: "cascade",
    }),
    collectedAt: moment("collected_at").notNull(),
    receivedAt: moment("received_at").notNull(),
    ip: varchar("ip", { length: 64 }),
    schemaVersion: int("schema_version"),
    uptimeSeconds: bytes("uptime_seconds"),
    cpuUsage: double("cpu_usage"),
    cpuIowait: double("cpu_iowait"),
    cpuCores: int("cpu_cores"),
    load1: double("load1"),
    load5: double("load5"),
    load15: double("load15"),
    memTotalKb: bytes("mem_total_kb"),
    memAvailableKb: bytes("mem_available_kb"),
    memUsedPct: double("mem_used_pct"),
    swapTotalKb: bytes("swap_total_kb"),
    swapUsedKb: bytes("swap_used_kb"),
    diskMaxPct: double("disk_max_pct"),
    diskMaxMount: varchar("disk_max_mount", { length: 255 }),
    netRxBytes: bytes("net_rx_bytes"),
    netTxBytes: bytes("net_tx_bytes"),
    netRxBps: double("net_rx_bps"),
    netTxBps: double("net_tx_bps"),
    tcpEstablished: int("tcp_established"),
    loggedInSessions: int("logged_in_sessions"),
    servicesInactive: int("services_inactive"),
    failedServices: varchar("failed_services", { length: 500 }),
    mysqlThreadsConnected: int("mysql_threads_connected"),
    mysqlThreadsRunning: int("mysql_threads_running"),
    mysqlConnPct: double("mysql_conn_pct"),
    mysqlSlowQueries: bytes("mysql_slow_queries"),
    mysqlAbortedConnects: bytes("mysql_aborted_connects"),
    apacheBusyWorkers: int("apache_busy_workers"),
    apacheIdleWorkers: int("apache_idle_workers"),
    apacheTotalAccesses: bytes("apache_total_accesses"),
    apacheReqPerMin: double("apache_req_per_min"),
    apacheCpuLoad: double("apache_cpu_load"),
    fileEventCount: int("file_event_count").notNull().default(0),
    fileChanges: boolean("file_changes").notNull().default(false),
    watcherRunning: boolean("watcher_running"),
    // The whole report, gzipped.
    payloadGz: blob("payload_gz").notNull(),
  },
  (table) => [
    uniqueIndex("server_reports_server_pid_unique").on(table.serverId, table.pid),
    index("server_reports_server_collected_idx").on(table.serverId, table.collectedAt),
    index("server_reports_server_received_idx").on(table.serverId, table.receivedAt),
    index("server_reports_collected_idx").on(table.collectedAt),
  ],
);

export type Report = typeof serverReports.$inferSelect;
