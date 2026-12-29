import { and, asc, count, eq } from "drizzle-orm";
import { db } from "../config/database.js";
import { type ProjectRole, projectMembers } from "../models/projectMember.model.js";
import { users } from "../models/user.model.js";
import type { Window } from "../utils/pagination.js";

export const listMembers = (projectId: number, window?: Window) => {
  const query = db
    .select({
      pid: users.pid,
      name: users.name,
      email: users.email,
      role: projectMembers.role,
      joinedAt: projectMembers.createdAt,
    })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .where(eq(projectMembers.projectId, projectId))
    .orderBy(asc(projectMembers.createdAt), asc(projectMembers.id))
    .$dynamic();

  return window ? query.limit(window.limit).offset(window.offset) : query;
};

export const countMembers = async (projectId: number) => {
  const [row] = await db
    .select({ total: count() })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId));

  return row?.total ?? 0;
};

export const addMember = async (projectId: number, userId: number, role: ProjectRole) => {
  await db.insert(projectMembers).values({ projectId, userId, role });
};

// Removes a member unless that would leave the project with no owner. The rows
// are locked so two owners cannot remove each other at the same moment.
export const removeMemberKeepingAnOwner = (projectId: number, userPid: string) =>
  db.transaction(async (tx) => {
    const members = await tx
      .select({ id: projectMembers.id, role: projectMembers.role, userPid: users.pid })
      .from(projectMembers)
      .innerJoin(users, eq(users.id, projectMembers.userId))
      .where(eq(projectMembers.projectId, projectId))
      .for("update");

    const target = members.find((member) => member.userPid === userPid);
    if (!target) return "not-found";

    const owners = members.filter((member) => member.role === "owner");
    if (target.role === "owner" && owners.length === 1) return "last-owner";

    await tx
      .delete(projectMembers)
      .where(
        and(eq(projectMembers.id, target.id), eq(projectMembers.projectId, projectId)),
      );

    return "removed";
  });
