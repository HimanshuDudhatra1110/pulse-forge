import AppError from "../errors/AppError.js";
import type { ProjectRole } from "../models/projectMember.model.js";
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
  const { projectId } = await requireOwner(userPid, projectPid);
  const user = await findUserByEmail(data.email);

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "No account uses that email");
  }

  try {
    await addMember(projectId, user.id, data.role);
  } catch (error) {
    if (duplicateKey(error) === "project_members_project_user_unique") {
      throw new AppError(409, "ALREADY_MEMBER", "Already a member of this project");
    }
    throw error;
  }

  return listMembers(projectId);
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
