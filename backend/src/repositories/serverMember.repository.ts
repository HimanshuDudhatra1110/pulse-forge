import { asc, eq } from "drizzle-orm";

import { db } from "../config/database.js";
import { type ServerRole, serverMembers } from "../models/serverMember.model.js";
import { users } from "../models/user.model.js";

export const listServerMembers = (serverId: number) =>
  db
    .select({
      pid: users.pid,
      name: users.name,
      email: users.email,
      role: serverMembers.role,
      joinedAt: serverMembers.createdAt,
    })
    .from(serverMembers)
    .innerJoin(users, eq(users.id, serverMembers.userId))
    .where(eq(serverMembers.serverId, serverId))
    .orderBy(asc(serverMembers.createdAt), asc(serverMembers.id));

export const addServerMember = async (
  serverId: number,
  userId: number,
  role: ServerRole,
) => {
  await db.insert(serverMembers).values({ serverId, userId, role });
};

// Removes a member unless that would leave the server with no owner. The rows
// are locked so two owners cannot remove each other at the same moment.
export const removeServerMemberKeepingAnOwner = (serverId: number, userPid: string) =>
  db.transaction(async (tx) => {
    const members = await tx
      .select({ id: serverMembers.id, role: serverMembers.role, userPid: users.pid })
      .from(serverMembers)
      .innerJoin(users, eq(users.id, serverMembers.userId))
      .where(eq(serverMembers.serverId, serverId))
      .for("update");

    const target = members.find((member) => member.userPid === userPid);
    if (!target) return "not-found";

    const owners = members.filter((member) => member.role === "owner");
    if (target.role === "owner" && owners.length === 1) return "last-owner";

    await tx.delete(serverMembers).where(eq(serverMembers.id, target.id));
    return "removed";
  });
