import { env } from "../config/env.js";
import AppError from "../errors/AppError.js";
import type { Monitor } from "../models/monitor.model.js";
import {
  changeMonitor,
  countMonitors,
  createMonitor,
  deleteMonitor,
  findMonitor,
  listChecksSince,
  listIncidents,
  listMonitorRecipients,
  listMonitors,
  listOutagesSince,
  type MonitorChanges,
  updateMonitor,
} from "../repositories/monitor.repository.js";
import { findUserByPid } from "../repositories/user.repository.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import { createPid } from "../utils/pid.js";
import { dailyUptime, uptime } from "../utils/uptime.js";
import {
  editMonitorSchemas,
  type NewMonitorInput,
} from "../validators/apiMonitor.validator.js";
import { WARN_AT_DAYS } from "./expiry.service.js";
import { deadline } from "./monitorState.service.js";
import { requireMembership, requireOwner } from "./project.service.js";

export const MAX_MONITORS = 100;
const DAY = 86_400_000;
const HISTORY_DAYS = 30;
const CHART_BUCKET = 10 * 60_000;

const pingUrl = (token: string) =>
  `${(env.PUBLIC_API_URL ?? env.CLIENT_URL).replace(/\/+$/, "")}/api/v1/ping/${token}`;

// The heartbeat address is a secret that reports the job as done, so only
// owners see it.
const toPublic = (monitor: Monitor, role: "owner" | "member") => ({
  pid: monitor.pid,
  kind: monitor.kind,
  name: monitor.name,
  status: monitor.status,
  state: monitor.state,
  url: monitor.url,
  method: monitor.method,
  expectedStatus: monitor.expectedStatus,
  keyword: monitor.keyword,
  timeoutMs: monitor.timeoutMs,
  intervalSeconds: monitor.intervalSeconds,
  graceSeconds: monitor.graceSeconds,
  failureThreshold: monitor.failureThreshold,
  expiryAlerts: monitor.expiryAlerts,
  expiryDays: monitor.expiryDays ?? WARN_AT_DAYS,
  sslExpiresAt: monitor.sslExpiresAt,
  domainExpiresAt: monitor.domainExpiresAt,
  alertEmails: monitor.alertEmails,
  pingUrl: monitor.token && role === "owner" ? pingUrl(monitor.token) : null,
  lastCheckedAt: monitor.lastCheckedAt,
  lastLatencyMs: monitor.lastLatencyMs,
  lastError: monitor.lastError,
  nextCheckAt: monitor.nextCheckAt,
  createdAt: monitor.createdAt,
});

const requireMonitor = async (projectId: number, monitorPid: string) => {
  const monitor = await findMonitor(projectId, monitorPid);
  if (!monitor) throw new AppError(404, "NOT_FOUND", "Monitor not found");
  return monitor;
};

const outagesByMonitor = async (projectId: number, since: Date) => {
  const byMonitor = new Map<number, { startedAt: Date; resolvedAt: Date | null }[]>();
  for (const outage of await listOutagesSince(projectId, since)) {
    const list = byMonitor.get(outage.monitorId) ?? [];
    byMonitor.set(outage.monitorId, [...list, outage]);
  }
  return byMonitor;
};

export const getMonitors = async (userPid: string, projectPid: string, page: Page) => {
  const { projectId, role } = await requireMembership(userPid, projectPid);
  const rows = await listMonitors(projectId, toWindow(page));

  return {
    monitors: rows.map((monitor) => toPublic(monitor, role)),
    ...pageMeta(await countMonitors(projectId), page),
  };
};

export const getMonitor = async (
  userPid: string,
  projectPid: string,
  monitorPid: string,
) => {
  const { projectId, role } = await requireMembership(userPid, projectPid);
  const monitor = await requireMonitor(projectId, monitorPid);
  const now = new Date();
  const since = new Date(now.getTime() - HISTORY_DAYS * DAY);
  const outages = (await outagesByMonitor(projectId, since)).get(monitor.id) ?? [];
  const over = (days: number) =>
    uptime(outages, new Date(now.getTime() - days * DAY), now, monitor.createdAt);

  // Response times of the last day, averaged in steps.
  const buckets = new Map<number, { total: number; count: number; failed: number }>();
  const checks = await listChecksSince(monitor.id, new Date(now.getTime() - DAY));
  for (const check of checks) {
    const at = Math.floor(check.checkedAt.getTime() / CHART_BUCKET) * CHART_BUCKET;
    const bucket = buckets.get(at) ?? { total: 0, count: 0, failed: 0 };
    if (check.latencyMs !== null) {
      bucket.total += check.latencyMs;
      bucket.count += 1;
    }
    if (!check.ok) bucket.failed += 1;
    buckets.set(at, bucket);
  }

  return {
    monitor: toPublic(monitor, role),
    uptime: { day: over(1), week: over(7), month: over(HISTORY_DAYS) },
    response: [...buckets].map(([at, bucket]) => ({
      t: at / 1000,
      latencyMs: bucket.count ? Math.round(bucket.total / bucket.count) : null,
      failed: bucket.failed,
    })),
  };
};

export const addMonitor = async (
  userPid: string,
  projectPid: string,
  input: NewMonitorInput,
) => {
  const { projectId } = await requireOwner(userPid, projectPid);
  if ((await countMonitors(projectId)) >= MAX_MONITORS) {
    throw new AppError(409, "BAD_REQUEST", `A project can have ${MAX_MONITORS} monitors`);
  }
  const user = await findUserByPid(userPid);
  const now = new Date();

  const monitorPid = await createMonitor({
    ...input,
    projectId,
    alertEmails: input.alertEmails ?? (user ? [user.email] : []),
    ...(input.kind === "heartbeat"
      ? { token: createPid(32), nextCheckAt: deadline(input, now) }
      : { nextCheckAt: now }),
  });

  return (await getMonitor(userPid, projectPid, monitorPid)).monitor;
};

export const editMonitor = async (
  userPid: string,
  projectPid: string,
  monitorPid: string,
  body: unknown,
) => {
  const { projectId } = await requireOwner(userPid, projectPid);
  const monitor = await requireMonitor(projectId, monitorPid);
  const sent = editMonitorSchemas[monitor.kind].parse(body);
  const changes: MonitorChanges = Object.fromEntries(
    Object.entries(sent).filter(([, value]) => value !== undefined),
  );

  if (monitor.status === "active") {
    // A new address is checked at once; a new schedule restarts the deadline.
    if (monitor.kind === "http") {
      Object.assign(changes, { nextCheckAt: new Date(), failures: 0 });
      // New days are looked at right away, not tomorrow.
      if (changes.expiryDays) Object.assign(changes, { expiryCheckedAt: null });
      // Another address has other dates.
      if (changes.url && changes.url !== monitor.url) {
        Object.assign(changes, {
          expiryCheckedAt: null,
          sslExpiresAt: null,
          domainExpiresAt: null,
          sslWarnedDays: null,
          domainWarnedDays: null,
        });
      }
    } else if (monitor.state !== "down") {
      changes.nextCheckAt = deadline(
        { ...monitor, ...changes } as Monitor,
        monitor.lastCheckedAt ?? new Date(),
      );
    }
  }
  if (Object.keys(changes).length) await updateMonitor(monitor.id, changes);

  return (await getMonitor(userPid, projectPid, monitorPid)).monitor;
};

export const setMonitorStatus = async (
  userPid: string,
  projectPid: string,
  monitorPid: string,
  status: "active" | "paused",
) => {
  const { projectId } = await requireOwner(userPid, projectPid);
  const { id } = await requireMonitor(projectId, monitorPid);
  const now = new Date();

  // Pausing closes an open incident silently; resuming starts afresh.
  await changeMonitor(id, (monitor) =>
    monitor.status === status
      ? null
      : {
          changes: {
            status,
            state: "pending",
            failures: 0,
            lockedUntil: null,
            lastError: null,
            nextCheckAt:
              status === "paused"
                ? null
                : monitor.kind === "heartbeat"
                  ? deadline(monitor, now)
                  : now,
          },
          resolve: now,
        },
  );

  return (await getMonitor(userPid, projectPid, monitorPid)).monitor;
};

export const removeMonitor = async (
  userPid: string,
  projectPid: string,
  monitorPid: string,
) => {
  const { projectId } = await requireOwner(userPid, projectPid);
  const monitor = await requireMonitor(projectId, monitorPid);
  await deleteMonitor(monitor.id);
};

export const getIncidents = async (
  userPid: string,
  projectPid: string,
  monitorPid: string | undefined,
  page: Page,
) => {
  const { projectId } = await requireMembership(userPid, projectPid);
  const { rows, total } = await listIncidents(projectId, monitorPid, toWindow(page));
  return { rows, ...pageMeta(total, page) };
};

// The project's status page: what is up now and how the last 30 days went.
export const getStatusPage = async (userPid: string, projectPid: string) => {
  const { projectId } = await requireMembership(userPid, projectPid);
  const now = new Date();
  const since = new Date(now.getTime() - HISTORY_DAYS * DAY);
  const outages = await outagesByMonitor(projectId, since);

  return {
    monitors: (await listMonitors(projectId)).map((monitor) => {
      const own = outages.get(monitor.id) ?? [];
      return {
        pid: monitor.pid,
        name: monitor.name,
        kind: monitor.kind,
        status: monitor.status,
        state: monitor.state,
        uptime: uptime(own, since, now, monitor.createdAt),
        days: dailyUptime(own, HISTORY_DAYS, now, monitor.createdAt),
      };
    }),
  };
};

// Alerts must not follow someone out of a project.
export const dropFromMonitorAlerts = async (email: string, projectId?: number) => {
  const address = email.toLowerCase();

  for (const monitor of await listMonitorRecipients()) {
    if (projectId && monitor.projectId !== projectId) continue;
    const alertEmails = monitor.alertEmails.filter((e) => e.toLowerCase() !== address);
    if (alertEmails.length !== monitor.alertEmails.length) {
      await updateMonitor(monitor.id, { alertEmails });
    }
  }
};
