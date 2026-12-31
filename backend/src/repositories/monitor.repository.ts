import { and, asc, count, desc, eq, gte, isNull, lt, lte, or } from "drizzle-orm";

import { db } from "../config/database.js";
import {
  incidentNotes,
  incidents,
  type Monitor,
  monitorChecks,
  monitors,
} from "../models/monitor.model.js";
import { users } from "../models/user.model.js";
import type { Window } from "../utils/pagination.js";
import { createPid, insertWithPid, PID_LENGTH } from "../utils/pid.js";

export type NewMonitor = Omit<typeof monitors.$inferInsert, "pid">;
export type MonitorChanges = Partial<typeof monitors.$inferInsert>;

export const createMonitor = (values: NewMonitor) =>
  insertWithPid(PID_LENGTH, (pid) => db.insert(monitors).values({ ...values, pid }));

export const findMonitor = async (projectId: number, monitorPid: string) => {
  const [monitor] = await db
    .select()
    .from(monitors)
    .where(and(eq(monitors.projectId, projectId), eq(monitors.pid, monitorPid)));
  return monitor;
};

export const findMonitorByToken = async (token: string) => {
  const [monitor] = await db.select().from(monitors).where(eq(monitors.token, token));
  return monitor;
};

export const listMonitors = (projectId: number, window?: Window) => {
  const query = db
    .select()
    .from(monitors)
    .where(eq(monitors.projectId, projectId))
    .orderBy(asc(monitors.createdAt), asc(monitors.id))
    .$dynamic();

  return window ? query.limit(window.limit).offset(window.offset) : query;
};

export const countMonitors = async (projectId: number) => {
  const [row] = await db
    .select({ total: count() })
    .from(monitors)
    .where(eq(monitors.projectId, projectId));
  return row?.total ?? 0;
};

export const updateMonitor = async (monitorId: number, changes: MonitorChanges) => {
  await db.update(monitors).set(changes).where(eq(monitors.id, monitorId));
};

export const deleteMonitor = async (monitorId: number) => {
  await db.delete(monitors).where(eq(monitors.id, monitorId));
};

export const listMonitorRecipients = () =>
  db
    .select({
      id: monitors.id,
      projectId: monitors.projectId,
      alertEmails: monitors.alertEmails,
    })
    .from(monitors);

// Takes due monitors for one worker. Rows another worker is taking are skipped,
// so two workers never run the same check.
export const claimDueMonitors = (now: Date, limit: number) =>
  db.transaction(async (tx) => {
    const due = await tx
      .select()
      .from(monitors)
      .where(
        and(
          eq(monitors.status, "active"),
          lte(monitors.nextCheckAt, now),
          or(isNull(monitors.lockedUntil), lt(monitors.lockedUntil, now)),
        ),
      )
      .orderBy(asc(monitors.nextCheckAt), asc(monitors.id))
      .limit(limit)
      .for("update", { skipLocked: true });

    for (const monitor of due) {
      await tx
        .update(monitors)
        .set({
          lockedUntil: new Date(now.getTime() + monitor.timeoutMs + 30_000),
          // A heartbeat's deadline stays until its miss is recorded.
          ...(monitor.kind === "http" && {
            nextCheckAt: new Date(now.getTime() + monitor.intervalSeconds * 1000),
          }),
          updatedAt: monitor.updatedAt,
        })
        .where(eq(monitors.id, monitor.id));
    }

    return due;
  });

export interface Outcome {
  changes: MonitorChanges;
  check?: Omit<typeof monitorChecks.$inferInsert, "monitorId">;
  open?: { startedAt: Date; cause: string };
  resolve?: Date;
}

// Reads the monitor under a lock and writes what the caller decides, so a
// worker and an incoming heartbeat cannot open or close an incident twice.
export const changeMonitor = <T extends Outcome>(
  monitorId: number,
  decide: (monitor: Monitor) => T | null,
) =>
  db.transaction(async (tx) => {
    const [monitor] = await tx
      .select()
      .from(monitors)
      .where(eq(monitors.id, monitorId))
      .for("update");
    if (!monitor) return null;
    const outcome = decide(monitor);
    if (!outcome) return null;

    const unresolved = and(
      eq(incidents.monitorId, monitorId),
      isNull(incidents.resolvedAt),
    );
    const [open] = await tx.select().from(incidents).where(unresolved);

    await tx.update(monitors).set(outcome.changes).where(eq(monitors.id, monitorId));
    if (outcome.check) {
      await tx.insert(monitorChecks).values({ ...outcome.check, monitorId });
    }
    if (outcome.open && !open) {
      await tx.insert(incidents).values({ ...outcome.open, pid: createPid(), monitorId });
    }
    if (outcome.resolve && open) {
      await tx.update(incidents).set({ resolvedAt: outcome.resolve }).where(unresolved);
    }

    return { monitor, incident: open, outcome };
  });

export const listChecksSince = (monitorId: number, since: Date) =>
  db
    .select({
      checkedAt: monitorChecks.checkedAt,
      ok: monitorChecks.ok,
      latencyMs: monitorChecks.latencyMs,
    })
    .from(monitorChecks)
    .where(
      and(eq(monitorChecks.monitorId, monitorId), gte(monitorChecks.checkedAt, since)),
    )
    .orderBy(asc(monitorChecks.checkedAt));

// Every outage of a project that was still going at or after `since`.
export const listOutagesSince = (projectId: number, since: Date) =>
  db
    .select({
      monitorId: incidents.monitorId,
      startedAt: incidents.startedAt,
      resolvedAt: incidents.resolvedAt,
    })
    .from(incidents)
    .innerJoin(monitors, eq(monitors.id, incidents.monitorId))
    .where(
      and(
        eq(monitors.projectId, projectId),
        or(isNull(incidents.resolvedAt), gte(incidents.resolvedAt, since)),
      ),
    );

export const listIncidents = async (
  projectId: number,
  monitorPid: string | undefined,
  window: Window,
) => {
  const where = and(
    eq(monitors.projectId, projectId),
    monitorPid ? eq(monitors.pid, monitorPid) : undefined,
  );
  const [total] = await db
    .select({ total: count() })
    .from(incidents)
    .innerJoin(monitors, eq(monitors.id, incidents.monitorId))
    .where(where);
  const rows = await db
    .select({
      pid: incidents.pid,
      startedAt: incidents.startedAt,
      resolvedAt: incidents.resolvedAt,
      cause: incidents.cause,
      acknowledgedAt: incidents.acknowledgedAt,
      monitorPid: monitors.pid,
      monitorName: monitors.name,
    })
    .from(incidents)
    .innerJoin(monitors, eq(monitors.id, incidents.monitorId))
    .where(where)
    .orderBy(desc(incidents.startedAt), desc(incidents.id))
    .limit(window.limit)
    .offset(window.offset);

  return { rows, total: total?.total ?? 0 };
};

export const pruneMonitorHistory = async (checksBefore: Date, incidentsBefore: Date) => {
  await db.delete(monitorChecks).where(lt(monitorChecks.checkedAt, checksBefore));
  await db.delete(incidents).where(lt(incidents.resolvedAt, incidentsBefore));
};

// Takes API monitors whose dates were last read before `cutoff`.
export const claimExpiryChecks = (now: Date, cutoff: Date, limit: number) =>
  db.transaction(async (tx) => {
    const due = await tx
      .select()
      .from(monitors)
      .where(
        and(
          eq(monitors.kind, "http"),
          eq(monitors.status, "active"),
          or(isNull(monitors.expiryCheckedAt), lt(monitors.expiryCheckedAt, cutoff)),
        ),
      )
      .limit(limit)
      .for("update", { skipLocked: true });

    for (const monitor of due) {
      await tx
        .update(monitors)
        .set({ expiryCheckedAt: now, updatedAt: monitor.updatedAt })
        .where(eq(monitors.id, monitor.id));
    }

    return due;
  });

export const findIncident = async (projectId: number, incidentPid: string) => {
  const [incident] = await db
    .select({
      id: incidents.id,
      pid: incidents.pid,
      startedAt: incidents.startedAt,
      resolvedAt: incidents.resolvedAt,
      cause: incidents.cause,
      acknowledgedAt: incidents.acknowledgedAt,
      acknowledgedBy: users.name,
      monitorPid: monitors.pid,
      monitorName: monitors.name,
    })
    .from(incidents)
    .innerJoin(monitors, eq(monitors.id, incidents.monitorId))
    .leftJoin(users, eq(users.id, incidents.acknowledgedBy))
    .where(and(eq(monitors.projectId, projectId), eq(incidents.pid, incidentPid)));
  return incident;
};

export const acknowledgeIncident = async (incidentId: number, userId: number) => {
  await db
    .update(incidents)
    .set({ acknowledgedBy: userId, acknowledgedAt: new Date() })
    .where(and(eq(incidents.id, incidentId), isNull(incidents.acknowledgedAt)));
};

export const listIncidentNotes = (incidentId: number) =>
  db
    .select({
      body: incidentNotes.body,
      createdAt: incidentNotes.createdAt,
      author: users.name,
    })
    .from(incidentNotes)
    .leftJoin(users, eq(users.id, incidentNotes.userId))
    .where(eq(incidentNotes.incidentId, incidentId))
    .orderBy(asc(incidentNotes.createdAt), asc(incidentNotes.id));

export const addIncidentNote = async (
  incidentId: number,
  userId: number | null,
  body: string,
) => {
  await db
    .insert(incidentNotes)
    .values({ incidentId, userId, body, createdAt: new Date() });
};
