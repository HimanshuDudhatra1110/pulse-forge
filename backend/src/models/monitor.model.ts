import {
  boolean,
  char,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  varchar,
} from "drizzle-orm/mysql-core";
import { bigId, id, moment, pid, reference, timestamps } from "./columns.js";
import { projects } from "./project.model.js";
import { users } from "./user.model.js";

// Something a project watches: an API that is called, or a scheduled job that
// calls in ("heartbeat").
export const monitors = mysqlTable(
  "monitors",
  {
    id: id(),
    pid: pid(),
    projectId: reference("project_id").references(() => projects.id, {
      onDelete: "cascade",
    }),
    kind: mysqlEnum("kind", ["http", "heartbeat"]).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    status: mysqlEnum("status", ["active", "paused"]).notNull().default("active"),
    // HTTP checks only.
    url: varchar("url", { length: 2000 }),
    method: mysqlEnum("method", ["GET", "HEAD", "POST"]).notNull().default("GET"),
    // Null accepts any 2xx.
    expectedStatus: int("expected_status"),
    keyword: varchar("keyword", { length: 200 }),
    timeoutMs: int("timeout_ms").notNull().default(10_000),
    // Heartbeats only: the secret part of the address the job calls.
    token: char("token", { length: 32 }).unique(),
    // How late a heartbeat may be.
    graceSeconds: int("grace_seconds").notNull().default(0),
    // HTTP: how often to check. Heartbeat: how often the job should call.
    intervalSeconds: int("interval_seconds").notNull(),
    // Failures in a row that open an incident.
    failureThreshold: int("failure_threshold").notNull().default(1),
    alertEmails: json("alert_emails").$type<string[]>().notNull(),
    state: mysqlEnum("state", ["pending", "up", "down"]).notNull().default("pending"),
    failures: int("failures").notNull().default(0),
    // HTTP: the next check. Heartbeat: the deadline for the next call.
    nextCheckAt: moment("next_check_at"),
    // Held by a worker until then.
    lockedUntil: moment("locked_until"),
    lastCheckedAt: moment("last_checked_at"),
    lastLatencyMs: int("last_latency_ms"),
    lastError: varchar("last_error", { length: 300 }),
    // Certificate and domain warnings, read once a day.
    expiryAlerts: boolean("expiry_alerts").notNull().default(true),
    // Days before an expiry to send an email. Null: the usual ones.
    expiryDays: json("expiry_days").$type<number[]>(),
    sslExpiresAt: moment("ssl_expires_at"),
    domainExpiresAt: moment("domain_expires_at"),
    expiryCheckedAt: moment("expiry_checked_at"),
    // The last "days left" mark an email went out for.
    sslWarnedDays: int("ssl_warned_days"),
    domainWarnedDays: int("domain_warned_days"),
    ...timestamps(),
  },
  (table) => [
    index("monitors_due_idx").on(table.status, table.nextCheckAt),
    index("monitors_project_idx").on(table.projectId, table.createdAt),
  ],
);

export const monitorChecks = mysqlTable(
  "monitor_checks",
  {
    id: bigId(),
    monitorId: reference("monitor_id").references(() => monitors.id, {
      onDelete: "cascade",
    }),
    checkedAt: moment("checked_at").notNull(),
    ok: boolean("ok").notNull(),
    statusCode: int("status_code"),
    latencyMs: int("latency_ms"),
    error: varchar("error", { length: 300 }),
  },
  (table) => [
    index("monitor_checks_time_idx").on(table.monitorId, table.checkedAt),
    index("monitor_checks_age_idx").on(table.checkedAt),
  ],
);

// One outage, from the first alert to recovery.
export const incidents = mysqlTable(
  "incidents",
  {
    id: id(),
    pid: pid(),
    monitorId: reference("monitor_id").references(() => monitors.id, {
      onDelete: "cascade",
    }),
    startedAt: moment("started_at").notNull(),
    resolvedAt: moment("resolved_at"),
    cause: varchar("cause", { length: 300 }).notNull(),
    // Who said they are on it.
    acknowledgedBy: int("acknowledged_by", { unsigned: true }).references(
      () => users.id,
      { onDelete: "set null" },
    ),
    acknowledgedAt: moment("acknowledged_at"),
  },
  (table) => [index("incidents_monitor_idx").on(table.monitorId, table.startedAt)],
);

export type Monitor = typeof monitors.$inferSelect;
export type Incident = typeof incidents.$inferSelect;

export const incidentNotes = mysqlTable(
  "incident_notes",
  {
    id: id(),
    incidentId: reference("incident_id").references(() => incidents.id, {
      onDelete: "cascade",
    }),
    userId: int("user_id", { unsigned: true }).references(() => users.id, {
      onDelete: "set null",
    }),
    body: text("body").notNull(),
    createdAt: moment("created_at").notNull(),
  },
  (table) => [index("incident_notes_incident_idx").on(table.incidentId)],
);
