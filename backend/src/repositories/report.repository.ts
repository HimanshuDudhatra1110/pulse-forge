import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  lt,
  sql,
} from "drizzle-orm";

import { db } from "../config/database.js";
import { serverFileEvents } from "../models/fileEvent.model.js";
import { type Report, serverReports } from "../models/report.model.js";
import { servers } from "../models/server.model.js";
import { serverSshLogins } from "../models/sshLogin.model.js";
import type { ServerChanges } from "./server.repository.js";

type NewEvent = Omit<typeof serverFileEvents.$inferInsert, "serverId" | "reportId">;
type NewLogin = Omit<typeof serverSshLogins.$inferInsert, "serverId" | "reportId">;

export interface Range {
  from: Date;
  to: Date;
}

const inRange = (serverId: number, range: Range) =>
  and(
    eq(serverReports.serverId, serverId),
    gte(serverReports.collectedAt, range.from),
    lt(serverReports.collectedAt, range.to),
  );

export const reportExists = async (serverId: number, pid: string) => {
  const [row] = await db
    .select({ id: serverReports.id })
    .from(serverReports)
    .where(and(eq(serverReports.serverId, serverId), eq(serverReports.pid, pid)))
    .limit(1);

  return Boolean(row);
};

// The counters of the report before this one, for working out rates.
export const findPreviousCounters = async (serverId: number, before: Date) => {
  const [row] = await db
    .select({
      collectedAt: serverReports.collectedAt,
      netRxBytes: serverReports.netRxBytes,
      netTxBytes: serverReports.netTxBytes,
      apacheTotalAccesses: serverReports.apacheTotalAccesses,
    })
    .from(serverReports)
    .where(
      and(eq(serverReports.serverId, serverId), lt(serverReports.collectedAt, before)),
    )
    .orderBy(desc(serverReports.collectedAt))
    .limit(1);

  return row;
};

// Stores a report with its events. `current` is applied to the server only if
// this is its newest report; a late one must not overwrite newer figures.
export const storeReport = (
  serverId: number,
  report: Omit<typeof serverReports.$inferInsert, "serverId">,
  events: NewEvent[],
  logins: NewLogin[],
  always: ServerChanges,
  current: ServerChanges,
) =>
  db.transaction(async (tx) => {
    const [result] = await tx.insert(serverReports).values({ ...report, serverId });
    const reportId = result.insertId;

    if (events.length) {
      await tx
        .insert(serverFileEvents)
        .values(events.map((event) => ({ ...event, serverId, reportId })));
    }

    if (logins.length) {
      // A connection already stored is skipped.
      await tx
        .insert(serverSshLogins)
        .values(logins.map((login) => ({ ...login, serverId, reportId })))
        .onDuplicateKeyUpdate({ set: { serverId: sql`server_id` } });
    }

    const [newer] = await tx
      .select({ id: serverReports.id })
      .from(serverReports)
      .where(
        and(
          eq(serverReports.serverId, serverId),
          gt(serverReports.collectedAt, report.collectedAt),
        ),
      )
      .limit(1);

    await tx
      .update(servers)
      .set(newer ? always : { ...always, ...current })
      .where(eq(servers.id, serverId));
  });

export const findLatestReport = async (serverId: number): Promise<Report | undefined> => {
  const [report] = await db
    .select()
    .from(serverReports)
    .where(eq(serverReports.serverId, serverId))
    .orderBy(desc(serverReports.collectedAt), desc(serverReports.id))
    .limit(1);

  return report;
};

export const findReportPayload = async (serverId: number, pid: string) => {
  const [report] = await db
    .select({ payloadGz: serverReports.payloadGz })
    .from(serverReports)
    .where(and(eq(serverReports.serverId, serverId), eq(serverReports.pid, pid)));

  return report?.payloadGz;
};

export type ReportFlag = "files" | "ssh" | "issues" | undefined;

export const listReports = async (
  serverId: number,
  range: Range,
  flag: ReportFlag,
  page: { limit: number; offset: number },
) => {
  // The table is named before each column: in a one-table select Drizzle writes
  // bare column names, which inside this subquery would mean the wrong table.
  const logins = sql`(SELECT COUNT(*) FROM ${serverSshLogins} WHERE ${serverSshLogins}.report_id = ${serverReports}.id AND ${serverSshLogins}.server_id = ${serverReports}.server_id)`;
  const where = and(
    inRange(serverId, range),
    flag === "files" ? gt(serverReports.fileEventCount, 0) : undefined,
    flag === "issues" ? isNotNull(serverReports.failedServices) : undefined,
    flag === "ssh" ? sql`${logins} > 0` : undefined,
  );

  const [total] = await db.select({ total: count() }).from(serverReports).where(where);
  const rows = await db
    .select({
      pid: serverReports.pid,
      collectedAt: serverReports.collectedAt,
      cpuUsage: serverReports.cpuUsage,
      memUsedPct: serverReports.memUsedPct,
      diskMaxPct: serverReports.diskMaxPct,
      diskMaxMount: serverReports.diskMaxMount,
      load1: serverReports.load1,
      mysqlConnPct: serverReports.mysqlConnPct,
      apacheReqPerMin: serverReports.apacheReqPerMin,
      failedServices: serverReports.failedServices,
      fileEventCount: serverReports.fileEventCount,
      sshLoginCount: logins.mapWith(Number),
    })
    .from(serverReports)
    .where(where)
    .orderBy(desc(serverReports.collectedAt), desc(serverReports.id))
    .limit(page.limit)
    .offset(page.offset);

  return { rows, total: total?.total ?? 0 };
};

const average = (column: unknown) => sql<number | null>`AVG(${column})`.mapWith(Number);
const highest = (column: unknown) => sql<number | null>`MAX(${column})`.mapWith(Number);

// Averages per time bucket for the charts, `t` in unix seconds.
export const reportSeries = (serverId: number, range: Range, bucketSeconds: number) => {
  // TIMESTAMPDIFF, unlike UNIX_TIMESTAMP, ignores the connection's time zone.
  const size = sql.raw(String(Math.trunc(bucketSeconds)));
  const bucket = sql<number>`FLOOR(TIMESTAMPDIFF(SECOND, '1970-01-01', ${serverReports.collectedAt}) / ${size}) * ${size}`;

  return db
    .select({
      t: bucket.mapWith(Number),
      cpu: average(serverReports.cpuUsage),
      iowait: average(serverReports.cpuIowait),
      mem: average(serverReports.memUsedPct),
      swap: average(
        sql`CASE WHEN ${serverReports.swapTotalKb} > 0 THEN ${serverReports.swapUsedKb} * 100 / ${serverReports.swapTotalKb} END`,
      ),
      load1: average(serverReports.load1),
      load5: average(serverReports.load5),
      load15: average(serverReports.load15),
      disk: highest(serverReports.diskMaxPct),
      rx: average(serverReports.netRxBps),
      tx: average(serverReports.netTxBps),
      mysqlConnected: average(serverReports.mysqlThreadsConnected),
      mysqlRunning: average(serverReports.mysqlThreadsRunning),
      apacheBusy: average(serverReports.apacheBusyWorkers),
      apacheIdle: average(serverReports.apacheIdleWorkers),
      apacheRequests: average(serverReports.apacheReqPerMin),
    })
    .from(serverReports)
    .where(inRange(serverId, range))
    .groupBy(bucket)
    .orderBy(asc(bucket));
};

export const reportSummary = async (serverId: number, range: Range) => {
  const [summary] = await db
    .select({
      reports: count(),
      cpuAverage: average(serverReports.cpuUsage),
      cpuPeak: highest(serverReports.cpuUsage),
      memAverage: average(serverReports.memUsedPct),
      memPeak: highest(serverReports.memUsedPct),
      diskPeak: highest(serverReports.diskMaxPct),
      loadAverage: average(serverReports.load1),
      loadPeak: highest(serverReports.load1),
      fileEvents: sql<number>`COALESCE(SUM(${serverReports.fileEventCount}), 0)`.mapWith(
        Number,
      ),
      reportsWithFailures: count(serverReports.failedServices),
      firstAt: sql<string | null>`MIN(${serverReports.collectedAt})`,
    })
    .from(serverReports)
    .where(inRange(serverId, range));

  return summary;
};

// CPU and memory of the last day in half-hour slots, for the server list.
export const reportTrends = (serverIds: number[], since: Date) => {
  const slot = sql<number>`FLOOR(TIMESTAMPDIFF(MINUTE, ${since.toISOString().slice(0, 19).replace("T", " ")}, ${serverReports.collectedAt}) / 30)`;

  return db
    .select({
      serverId: serverReports.serverId,
      slot: slot.mapWith(Number),
      cpu: average(serverReports.cpuUsage),
      mem: average(serverReports.memUsedPct),
    })
    .from(serverReports)
    .where(
      and(
        inArray(serverReports.serverId, serverIds),
        gte(serverReports.collectedAt, since),
      ),
    )
    .groupBy(serverReports.serverId, sql`2`);
};

// What the alert rules look at: recently received reports, newest first.
export const findReportsReceivedSince = (serverId: number, since: Date) =>
  db
    .select({
      collectedAt: serverReports.collectedAt,
      receivedAt: serverReports.receivedAt,
      cpuUsage: serverReports.cpuUsage,
      cpuIowait: serverReports.cpuIowait,
      memUsedPct: serverReports.memUsedPct,
      mysqlConnPct: serverReports.mysqlConnPct,
      mysqlThreadsConnected: serverReports.mysqlThreadsConnected,
      watcherRunning: serverReports.watcherRunning,
      uptimeSeconds: serverReports.uptimeSeconds,
      swapTotalKb: serverReports.swapTotalKb,
      swapUsedKb: serverReports.swapUsedKb,
      cpuCores: serverReports.cpuCores,
      load5: serverReports.load5,
    })
    .from(serverReports)
    .where(
      and(eq(serverReports.serverId, serverId), gte(serverReports.receivedAt, since)),
    )
    .orderBy(desc(serverReports.collectedAt));

// The quickest any recent report arrived after it was collected. More than a
// moment means the server's clock is behind ours.
export const findSmallestDeliveryLag = async (serverId: number, since: Date) => {
  const [row] = await db
    .select({
      seconds: sql<
        string | null
      >`min(timestampdiff(second, ${serverReports.collectedAt}, ${serverReports.receivedAt}))`,
    })
    .from(serverReports)
    .where(
      and(eq(serverReports.serverId, serverId), gte(serverReports.receivedAt, since)),
    );

  return Number(row?.seconds ?? 0);
};

export const findPayloadsReceivedSince = (serverId: number, since: Date) =>
  db
    .select({
      collectedAt: serverReports.collectedAt,
      receivedAt: serverReports.receivedAt,
      payloadGz: serverReports.payloadGz,
    })
    .from(serverReports)
    .where(
      and(eq(serverReports.serverId, serverId), gte(serverReports.receivedAt, since)),
    )
    .orderBy(desc(serverReports.collectedAt));

const SLICE = 20_000;

// Deletes in slices, so a large backlog never locks a table for long.
export const pruneServerData = async (before: Date) => {
  const slices = [
    () =>
      db
        .delete(serverFileEvents)
        .where(lt(serverFileEvents.eventAt, before))
        .limit(SLICE),
    () =>
      db.delete(serverSshLogins).where(lt(serverSshLogins.loginAt, before)).limit(SLICE),
    () =>
      db.delete(serverReports).where(lt(serverReports.collectedAt, before)).limit(SLICE),
  ];

  for (const remove of slices) {
    for (let pass = 0; pass < 50; pass++) {
      const [result] = await remove();
      if (result.affectedRows < SLICE) break;
    }
  }
};
