import { and, asc, count, eq, ne } from "drizzle-orm";
import { db } from "../config/database.js";
import { type Server, servers } from "../models/server.model.js";
import { serverMembers } from "../models/serverMember.model.js";
import { users } from "../models/user.model.js";
import type { Window } from "../utils/pagination.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";

export type ServerChanges = Partial<typeof servers.$inferInsert>;

// Undefined when the server does not exist or the user is not in it.
export const findServerMembership = async (userPid: string, serverPid: string) => {
  const [membership] = await db
    .select({ userId: serverMembers.userId, role: serverMembers.role, server: servers })
    .from(serverMembers)
    .innerJoin(users, eq(users.id, serverMembers.userId))
    .innerJoin(servers, eq(servers.id, serverMembers.serverId))
    .where(and(eq(users.pid, userPid), eq(servers.pid, serverPid)));

  return membership;
};

export const listServersForUser = (userPid: string, window?: Window) => {
  const query = db
    .select({ role: serverMembers.role, server: servers })
    .from(serverMembers)
    .innerJoin(users, eq(users.id, serverMembers.userId))
    .innerJoin(servers, eq(servers.id, serverMembers.serverId))
    .where(eq(users.pid, userPid))
    .orderBy(asc(servers.createdAt), asc(servers.id))
    .$dynamic();

  return window ? query.limit(window.limit).offset(window.offset) : query;
};

export const countServersForUser = async (userPid: string) => {
  const [row] = await db
    .select({ total: count() })
    .from(serverMembers)
    .innerJoin(users, eq(users.id, serverMembers.userId))
    .where(eq(users.pid, userPid));

  return row?.total ?? 0;
};

export const countServersOwnedBy = async (userId: number) => {
  const [row] = await db
    .select({ total: count() })
    .from(serverMembers)
    .where(and(eq(serverMembers.userId, userId), eq(serverMembers.role, "owner")));

  return row?.total ?? 0;
};

export const createServerWithOwner = (
  values: Omit<typeof servers.$inferInsert, "pid">,
  ownerId: number,
) =>
  insertWithPid(PID_LENGTH, (pid) =>
    db.transaction(async (tx) => {
      const [result] = await tx.insert(servers).values({ ...values, pid });

      await tx
        .insert(serverMembers)
        .values({ serverId: result.insertId, userId: ownerId, role: "owner" });
    }),
  );

export const updateServer = async (serverId: number, changes: ServerChanges) => {
  await db.update(servers).set(changes).where(eq(servers.id, serverId));
};

// Reports, alerts and members go with it through foreign keys.
export const deleteServer = async (serverId: number) => {
  await db.delete(servers).where(eq(servers.id, serverId));
};

export const findServerByPid = async (serverPid: string): Promise<Server | undefined> => {
  const [server] = await db.select().from(servers).where(eq(servers.pid, serverPid));
  return server;
};

export const listActiveServers = () =>
  db.select().from(servers).where(ne(servers.status, "disabled"));

export const listAlertRecipients = () =>
  db.select({ id: servers.id, alertEmails: servers.alertEmails }).from(servers);

// For the platform admin, who adds people to any server.
export const listAllServers = () =>
  db
    .select({ pid: servers.pid, name: servers.name })
    .from(servers)
    .orderBy(asc(servers.name), asc(servers.id));
