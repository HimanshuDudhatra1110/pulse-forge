import { and, asc, count, desc, eq, inArray, lt, lte, ne } from "drizzle-orm";

import { db } from "../config/database.js";
import { alerts } from "../models/alert.model.js";
import { serverAlertRules } from "../models/alertRule.model.js";
import { type AlertState, alertStates } from "../models/alertState.model.js";
import { servers } from "../models/server.model.js";
import { serverMembers } from "../models/serverMember.model.js";
import { users } from "../models/user.model.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";

export const findRuleSettings = (serverId: number) =>
  db.select().from(serverAlertRules).where(eq(serverAlertRules.serverId, serverId));

export const listAllRuleSettings = () => db.select().from(serverAlertRules);

export const replaceRuleSettings = (
  serverId: number,
  settings: (typeof serverAlertRules.$inferInsert)[],
) =>
  db.transaction(async (tx) => {
    await tx.delete(serverAlertRules).where(eq(serverAlertRules.serverId, serverId));
    if (settings.length) await tx.insert(serverAlertRules).values(settings);
  });

export const findAlertStates = (serverId: number) =>
  db.select().from(alertStates).where(eq(alertStates.serverId, serverId));

export const saveAlertState = async (state: AlertState) => {
  const { serverId: _serverId, rule: _rule, subject: _subject, ...changes } = state;
  await db.insert(alertStates).values(state).onDuplicateKeyUpdate({ set: changes });
};

export const closeAlertStates = async (serverId: number) => {
  await db
    .update(alertStates)
    .set({ state: "ok", since: null })
    .where(eq(alertStates.serverId, serverId));
};

// Open incidents per server.
export const countOpenAlerts = (serverIds: number[]) =>
  db
    .select({ serverId: alertStates.serverId, total: count() })
    .from(alertStates)
    .where(and(inArray(alertStates.serverId, serverIds), ne(alertStates.state, "ok")))
    .groupBy(alertStates.serverId);

export const logAlert = async (values: Omit<typeof alerts.$inferInsert, "pid">) => {
  await insertWithPid(PID_LENGTH, (pid) => db.insert(alerts).values({ ...values, pid }));
};

const summary = {
  pid: alerts.pid,
  type: alerts.type,
  rule: alerts.rule,
  subject: alerts.subject,
  status: alerts.status,
  error: alerts.error,
  recipients: alerts.recipients,
  createdAt: alerts.createdAt,
  serverPid: servers.pid,
  serverName: servers.name,
};

const visibleTo = (userPid: string, serverPid?: string) =>
  and(eq(users.pid, userPid), serverPid ? eq(servers.pid, serverPid) : undefined);

export const listAlertsForUser = async (
  userPid: string,
  serverPid: string | undefined,
  page: { limit: number; offset: number },
) => {
  const [total] = await db
    .select({ total: count() })
    .from(alerts)
    .innerJoin(servers, eq(servers.id, alerts.serverId))
    .innerJoin(serverMembers, eq(serverMembers.serverId, servers.id))
    .innerJoin(users, eq(users.id, serverMembers.userId))
    .where(visibleTo(userPid, serverPid));

  const rows = await db
    .select(summary)
    .from(alerts)
    .innerJoin(servers, eq(servers.id, alerts.serverId))
    .innerJoin(serverMembers, eq(serverMembers.serverId, servers.id))
    .innerJoin(users, eq(users.id, serverMembers.userId))
    .where(visibleTo(userPid, serverPid))
    .orderBy(desc(alerts.createdAt), desc(alerts.id))
    .limit(page.limit)
    .offset(page.offset);

  return { rows, total: total?.total ?? 0 };
};

export const findAlertForUser = async (userPid: string, alertPid: string) => {
  const [alert] = await db
    .select({ ...summary, body: alerts.body })
    .from(alerts)
    .innerJoin(servers, eq(servers.id, alerts.serverId))
    .innerJoin(serverMembers, eq(serverMembers.serverId, servers.id))
    .innerJoin(users, eq(users.id, serverMembers.userId))
    .where(and(eq(users.pid, userPid), eq(alerts.pid, alertPid)));

  return alert;
};

export const pruneAlerts = async (before: Date) => {
  await db.delete(alerts).where(lt(alerts.createdAt, before));
};

export const listDueAlerts = (now: Date, limit: number) =>
  db
    .select({
      id: alerts.id,
      recipients: alerts.recipients,
      subject: alerts.subject,
      body: alerts.body,
      attempts: alerts.attempts,
    })
    .from(alerts)
    .where(and(eq(alerts.status, "pending"), lte(alerts.nextAttemptAt, now)))
    .orderBy(asc(alerts.nextAttemptAt), asc(alerts.id))
    .limit(limit);

export const updateAlert = async (
  id: number,
  changes: Partial<typeof alerts.$inferInsert>,
) => {
  await db.update(alerts).set(changes).where(eq(alerts.id, id));
};
