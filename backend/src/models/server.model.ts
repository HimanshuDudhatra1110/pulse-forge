import {
  char,
  double,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  varchar,
} from "drizzle-orm/mysql-core";
import { bytes, id, moment, pid, timestamps } from "./columns.js";

// A machine being monitored. It is a tenant of its own, with its own members;
// projects may say which server they run on, one server per project.
export const servers = mysqlTable("servers", {
  id: id(),
  pid: pid(),
  name: varchar("name", { length: 150 }).notNull(),
  hostname: varchar("hostname", { length: 190 }),
  ipAddress: varchar("ip_address", { length: 45 }),
  description: varchar("description", { length: 500 }),
  status: mysqlEnum("status", ["active", "disabled"]).notNull().default("active"),
  // Used for the times written in alert emails.
  timezone: varchar("timezone", { length: 64 }).notNull().default("UTC"),
  alertEmails: json("alert_emails").$type<string[]>().notNull(),
  // The agent's credentials: the token is only compared, so only its hash is
  // kept; the secret decrypts reports, so it is stored encrypted.
  apiTokenHash: char("api_token_hash", { length: 64 }).notNull(),
  apiSecret: varchar("api_secret", { length: 200 }).notNull(),
  // The newest report, copied here for lists.
  lastSeenAt: moment("last_seen_at"),
  lastIp: varchar("last_ip", { length: 64 }),
  agentHostname: varchar("agent_hostname", { length: 190 }),
  os: varchar("os", { length: 150 }),
  kernel: varchar("kernel", { length: 100 }),
  cpuCores: int("cpu_cores"),
  uptimeSeconds: bytes("uptime_seconds"),
  lastCpu: double("last_cpu"),
  lastMem: double("last_mem"),
  lastDisk: double("last_disk"),
  mysqlSeenAt: moment("mysql_seen_at"),
  // State of the "no data" alert.
  alertState: mysqlEnum("alert_state", ["ok", "down"]).notNull().default("ok"),
  downSince: moment("down_since"),
  lastAlertAt: moment("last_alert_at"),
  ...timestamps(),
});

export type Server = typeof servers.$inferSelect;
