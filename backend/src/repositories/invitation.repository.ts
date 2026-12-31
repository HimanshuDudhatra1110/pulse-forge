import { and, asc, count, eq, gt, inArray } from "drizzle-orm";

import { db } from "../config/database.js";
import { invitations } from "../models/invitation.model.js";
import { projects } from "../models/project.model.js";
import { servers } from "../models/server.model.js";
import { users } from "../models/user.model.js";
import { duplicateKey } from "../utils/db-errors.js";
import type { Window } from "../utils/pagination.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";

type NewInvitation = Pick<
  typeof invitations.$inferInsert,
  | "scope"
  | "email"
  | "invitedBy"
  | "projectId"
  | "serverId"
  | "role"
  | "tokenHash"
  | "expiresAt"
>;

const at = (scope: string, email: string) =>
  and(eq(invitations.scope, scope), eq(invitations.email, email));

// Inviting again replaces the earlier link.
export const saveInvitation = async (invitation: NewInvitation) => {
  try {
    await insertWithPid(PID_LENGTH, (pid) =>
      db.insert(invitations).values({ ...invitation, pid }),
    );
  } catch (error) {
    if (duplicateKey(error) !== "invitations_scope_email_unique") throw error;
    const { scope, email, ...changes } = invitation;
    await db.update(invitations).set(changes).where(at(scope, email));
  }
};

// With the names and pids needed to show it and to act on it.
const detailed = () =>
  db
    .select({
      id: invitations.id,
      email: invitations.email,
      role: invitations.role,
      inviterPid: users.pid,
      inviterName: users.name,
      inviterStatus: users.status,
      projectId: invitations.projectId,
      projectPid: projects.pid,
      projectName: projects.name,
      serverId: invitations.serverId,
      serverPid: servers.pid,
      serverName: servers.name,
    })
    .from(invitations)
    .innerJoin(users, eq(users.id, invitations.invitedBy))
    .leftJoin(projects, eq(projects.id, invitations.projectId))
    .leftJoin(servers, eq(servers.id, invitations.serverId))
    .$dynamic();

export const findInvitationByToken = async (tokenHash: string) => {
  const [found] = await detailed().where(
    and(eq(invitations.tokenHash, tokenHash), gt(invitations.expiresAt, new Date())),
  );
  return found;
};

export const listOpenInvitationsFor = (email: string) =>
  detailed().where(
    and(eq(invitations.email, email), gt(invitations.expiresAt, new Date())),
  );

export const listInvitations = (scope: string, window: Window) =>
  db
    .select({
      pid: invitations.pid,
      email: invitations.email,
      role: invitations.role,
      invitedBy: users.name,
      expiresAt: invitations.expiresAt,
    })
    .from(invitations)
    .innerJoin(users, eq(users.id, invitations.invitedBy))
    .where(eq(invitations.scope, scope))
    .orderBy(asc(invitations.createdAt), asc(invitations.id))
    .limit(window.limit)
    .offset(window.offset);

export const countInvitations = async (scope: string) => {
  const [row] = await db
    .select({ total: count() })
    .from(invitations)
    .where(eq(invitations.scope, scope));

  return row?.total ?? 0;
};

export const findInvitation = async (scope: string, pid: string) => {
  const [found] = await db
    .select()
    .from(invitations)
    .where(and(eq(invitations.scope, scope), eq(invitations.pid, pid)));
  return found;
};

export const deleteInvitation = async (invitationId: number) => {
  await db.delete(invitations).where(eq(invitations.id, invitationId));
};

export const deleteInvitationAt = async (scope: string, email: string) => {
  await db.delete(invitations).where(at(scope, email));
};

export const deleteInvitationsFrom = async (inviterId: number, email: string) => {
  await db
    .delete(invitations)
    .where(and(eq(invitations.invitedBy, inviterId), eq(invitations.email, email)));
};

// Which of these addresses still have a working invitation from this person.
export const openInvitationEmails = async (inviterId: number, emails: string[]) => {
  if (!emails.length) return new Set<string>();

  const rows = await db
    .select({ email: invitations.email })
    .from(invitations)
    .where(
      and(
        eq(invitations.invitedBy, inviterId),
        inArray(invitations.email, emails),
        gt(invitations.expiresAt, new Date()),
      ),
    );

  return new Set(rows.map((row) => row.email));
};
