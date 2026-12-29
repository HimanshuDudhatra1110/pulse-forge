import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  like,
  lt,
  lte,
  max,
  or,
  sql,
} from "drizzle-orm";

import { db } from "../config/database.js";
import { serverFileEvents } from "../models/fileEvent.model.js";
import { serverSshLogins } from "../models/sshLogin.model.js";
import type { Range } from "./report.repository.js";

type Page = { limit: number; offset: number };

// Makes %, _ and \ in a search term ordinary characters.
const contains = (term: string) => `%${term.replace(/[\\%_]/g, "\\$&")}%`;

const EVENT_KINDS = {
  created: ["CREATE"],
  modified: ["MODIFY", "CLOSE_WRITE"],
  deleted: ["DELETE"],
  moved: ["MOVED"],
  attrib: ["ATTRIB"],
} as const;

export type FileEventKind = keyof typeof EVENT_KINDS;

export const listFileEvents = async (
  serverId: number,
  range: Range,
  filters: { kind?: FileEventKind | undefined; codeOnly: boolean; search: string },
  page: Page,
) => {
  const where = and(
    eq(serverFileEvents.serverId, serverId),
    gte(serverFileEvents.eventAt, range.from),
    lt(serverFileEvents.eventAt, range.to),
    filters.kind
      ? or(
          ...EVENT_KINDS[filters.kind].map((word) =>
            like(serverFileEvents.event, `%${word}%`),
          ),
        )
      : undefined,
    filters.codeOnly ? eq(serverFileEvents.codeLike, true) : undefined,
    filters.search ? like(serverFileEvents.path, contains(filters.search)) : undefined,
  );

  const [total] = await db.select({ total: count() }).from(serverFileEvents).where(where);
  const rows = await db
    .select({
      eventAt: serverFileEvents.eventAt,
      event: serverFileEvents.event,
      path: serverFileEvents.path,
      codeLike: serverFileEvents.codeLike,
      monitorMode: serverFileEvents.monitorMode,
    })
    .from(serverFileEvents)
    .where(where)
    .orderBy(desc(serverFileEvents.eventAt), desc(serverFileEvents.id))
    .limit(page.limit)
    .offset(page.offset);

  return { rows, total: total?.total ?? 0 };
};

export const listSshLogins = async (
  serverId: number,
  range: Range,
  filters: { status?: "accepted" | "failed" | undefined; search: string },
  page: Page,
) => {
  const term = filters.search ? contains(filters.search) : "";
  const where = and(
    eq(serverSshLogins.serverId, serverId),
    gte(serverSshLogins.loginAt, range.from),
    lt(serverSshLogins.loginAt, range.to),
    filters.status ? eq(serverSshLogins.status, filters.status) : undefined,
    term
      ? or(
          like(serverSshLogins.username, term),
          like(serverSshLogins.sourceIp, term),
          like(serverSshLogins.authMethod, term),
        )
      : undefined,
  );

  const [total] = await db.select({ total: count() }).from(serverSshLogins).where(where);
  const rows = await db
    .select({
      loginAt: serverSshLogins.loginAt,
      username: serverSshLogins.username,
      sourceIp: serverSshLogins.sourceIp,
      sourcePort: serverSshLogins.sourcePort,
      authMethod: serverSshLogins.authMethod,
      status: serverSshLogins.status,
    })
    .from(serverSshLogins)
    .where(where)
    .orderBy(desc(serverSshLogins.loginAt), desc(serverSshLogins.id))
    .limit(page.limit)
    .offset(page.offset);

  return { rows, total: total?.total ?? 0 };
};

export const countFileEventsSince = (serverIds: number[], since: Date) =>
  db
    .select({ serverId: serverFileEvents.serverId, total: count() })
    .from(serverFileEvents)
    .where(
      and(
        inArray(serverFileEvents.serverId, serverIds),
        gte(serverFileEvents.eventAt, since),
      ),
    )
    .groupBy(serverFileEvents.serverId);

export const latestFileEventId = async (serverId: number) => {
  const [row] = await db
    .select({ id: max(serverFileEvents.id) })
    .from(serverFileEvents)
    .where(eq(serverFileEvents.serverId, serverId));

  return row?.id ?? 0;
};

export const findFileEventsBetween = (serverId: number, after: number, upTo: number) =>
  db
    .select({
      eventAt: serverFileEvents.eventAt,
      event: serverFileEvents.event,
      path: serverFileEvents.path,
    })
    .from(serverFileEvents)
    .where(
      and(
        eq(serverFileEvents.serverId, serverId),
        gt(serverFileEvents.id, after),
        lte(serverFileEvents.id, upTo),
      ),
    )
    .orderBy(desc(serverFileEvents.id))
    .limit(1000);

// The newest login id, and how many of those after `after` were accepted.
export const summariseSshLoginsAfter = async (serverId: number, after: number) => {
  const [row] = await db
    .select({
      latestId: max(serverSshLogins.id),
      accepted:
        sql<number>`COALESCE(SUM(${serverSshLogins.status} = 'accepted'), 0)`.mapWith(
          Number,
        ),
    })
    .from(serverSshLogins)
    .where(and(eq(serverSshLogins.serverId, serverId), gt(serverSshLogins.id, after)));

  return { latestId: row?.latestId ?? 0, accepted: row?.accepted ?? 0 };
};

export const findAcceptedLoginsBetween = (
  serverId: number,
  after: number,
  upTo: number,
) =>
  db
    .select({
      loginAt: serverSshLogins.loginAt,
      username: serverSshLogins.username,
      sourceIp: serverSshLogins.sourceIp,
      sourcePort: serverSshLogins.sourcePort,
      authMethod: serverSshLogins.authMethod,
    })
    .from(serverSshLogins)
    .where(
      and(
        eq(serverSshLogins.serverId, serverId),
        eq(serverSshLogins.status, "accepted"),
        gt(serverSshLogins.id, after),
        lte(serverSshLogins.id, upTo),
      ),
    )
    .orderBy(desc(serverSshLogins.loginAt), desc(serverSshLogins.id))
    .limit(1000);
