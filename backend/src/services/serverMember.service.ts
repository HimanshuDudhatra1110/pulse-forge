import AppError from "../errors/AppError.js";
import type { Server } from "../models/server.model.js";
import type { ServerRole } from "../models/serverMember.model.js";
import { updateServer } from "../repositories/server.repository.js";
import {
  addServerMember,
  countServerMembers,
  listServerMembers,
  removeServerMemberKeepingAnOwner,
} from "../repositories/serverMember.repository.js";
import { findUserByEmail } from "../repositories/user.repository.js";
import { duplicateKey } from "../utils/db-errors.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import { requireServerMember, requireServerOwner } from "./server.service.js";

export const getServerMembers = async (
  userPid: string,
  serverPid: string,
  page: Page,
) => {
  const { server } = await requireServerMember(userPid, serverPid);
  return {
    members: await listServerMembers(server.id, toWindow(page)),
    ...pageMeta(await countServerMembers(server.id), page),
  };
};

export const inviteServerMember = async (
  userPid: string,
  serverPid: string,
  data: { email: string; role: ServerRole },
) => {
  const { server } = await requireServerOwner(userPid, serverPid);
  const user = await findUserByEmail(data.email);

  if (!user) throw new AppError(404, "NOT_FOUND", "No account uses that email");

  try {
    await addServerMember(server.id, user.id, data.role);
  } catch (error) {
    if (duplicateKey(error) === "server_members_server_user_unique") {
      throw new AppError(409, "ALREADY_MEMBER", "Already a member of this server");
    }
    throw error;
  }

  return listServerMembers(server.id);
};

// Owners can remove anyone. Members can only remove themselves (leave).
export const removeServerMember = async (
  userPid: string,
  serverPid: string,
  targetPid: string,
) => {
  const { server } =
    targetPid === userPid
      ? await requireServerMember(userPid, serverPid)
      : await requireServerOwner(userPid, serverPid);

  await dropServerMember(server, targetPid);
};

// The caller has already checked who may do this.
export const dropServerMember = async (server: Server, targetPid: string) => {
  const members = await listServerMembers(server.id);
  const email = members.find((m) => m.pid === targetPid)?.email.toLowerCase();
  const outcome = await removeServerMemberKeepingAnOwner(server.id, targetPid);

  if (outcome === "not-found") throw new AppError(404, "NOT_FOUND", "Member not found");
  if (outcome === "last-owner") {
    throw new AppError(409, "LAST_OWNER", "A server needs at least one owner");
  }

  // Alerts must not follow them out.
  const alertEmails = server.alertEmails.filter((e) => e.toLowerCase() !== email);
  if (alertEmails.length !== server.alertEmails.length) {
    await updateServer(server.id, { alertEmails });
  }
};
