import AppError from "../errors/AppError.js";
import type { ProjectRole } from "../models/projectMember.model.js";
import { addContact } from "../repositories/contact.repository.js";
import { deleteInvitationAt } from "../repositories/invitation.repository.js";
import {
  addMember,
  countMembers,
  listMembers,
  removeMemberKeepingAnOwner,
} from "../repositories/member.repository.js";
import { findUserByEmail, findUserByPid } from "../repositories/user.repository.js";
import { duplicateKey } from "../utils/db-errors.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import { dropFromMonitorAlerts } from "./apiMonitor.service.js";
import { scopeOf, sendInvitation } from "./invitation.service.js";
import { requireMembership, requireOwner } from "./project.service.js";

export const getMembers = async (userPid: string, projectPid: string, page: Page) => {
  const { projectId } = await requireMembership(userPid, projectPid);
  return {
    members: await listMembers(projectId, toWindow(page)),
    ...pageMeta(await countMembers(projectId), page),
  };
};

export const inviteMember = async (
  userPid: string,
  projectPid: string,
  data: { email: string; role: ProjectRole },
) => {
  const { projectId, userId, project } = await requireOwner(userPid, projectPid);
  const place = { kind: "project", id: projectId, name: project.name } as const;
  const user = await findUserByEmail(data.email);

  // No account yet: they are emailed a link to make one.
  if (!user) {
    const inviter = await findUserByPid(userPid);
    if (!inviter) throw new AppError(404, "NOT_FOUND", "Account not found");
    await addContact(userId, data.email);
    return {
      invitation: await sendInvitation(inviter, data.email, place, data.role),
    };
  }

  try {
    await addMember(projectId, user.id, data.role);
  } catch (error) {
    if (duplicateKey(error) === "project_members_project_user_unique") {
      throw new AppError(409, "ALREADY_MEMBER", "Already a member of this project");
    }
    throw error;
  }

  if (user.pid !== userPid) await addContact(userId, data.email);
  await deleteInvitationAt(scopeOf(place, userId), data.email);
  return { members: await listMembers(projectId) };
};

// Owners can remove anyone. Members can only remove themselves (leave).
export const removeMember = async (
  userPid: string,
  projectPid: string,
  targetPid: string,
) => {
  const { projectId } =
    targetPid === userPid
      ? await requireMembership(userPid, projectPid)
      : await requireOwner(userPid, projectPid);

  const target = await findUserByPid(targetPid);
  const outcome = await removeMemberKeepingAnOwner(projectId, targetPid);

  if (outcome === "not-found") {
    throw new AppError(404, "NOT_FOUND", "Member not found");
  }

  if (outcome === "last-owner") {
    throw new AppError(409, "LAST_OWNER", "A project needs at least one owner");
  }

  if (target) await dropFromMonitorAlerts(target.email, projectId);
};
