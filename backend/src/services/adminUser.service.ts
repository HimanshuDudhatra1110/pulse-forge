import AppError from "../errors/AppError.js";
import type { ProjectRole } from "../models/projectMember.model.js";
import type { ServerRole } from "../models/serverMember.model.js";
import {
  addMember,
  removeMemberKeepingAnOwner,
} from "../repositories/member.repository.js";
import {
  findProjectIdByPid,
  listAllProjects,
  listProjectsForUser,
} from "../repositories/project.repository.js";
import {
  findServerByPid,
  listAlertRecipients,
  listAllServers,
  listServersForUser,
  updateServer,
} from "../repositories/server.repository.js";
import { addServerMember } from "../repositories/serverMember.repository.js";
import {
  createUser,
  findUserByEmail,
  findUserByPid,
  findUserIdByPid,
  listUsers,
  updateUser,
} from "../repositories/user.repository.js";
import { duplicateKey } from "../utils/db-errors.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import { dropFromMonitorAlerts } from "./apiMonitor.service.js";
import { emailTaken, hashPassword, toPublicUser } from "./auth.service.js";
import { claimInvitations } from "./invitation.service.js";
import { dropServerMember } from "./serverMember.service.js";
import { endAllSessions } from "./session.service.js";
import type { AuthContext } from "./token.service.js";

type Role = "USER" | "ADMIN";
type Status = "active" | "disabled";

const requireAccount = async (userPid: string) => {
  const [user, id] = await Promise.all([
    findUserByPid(userPid),
    findUserIdByPid(userPid),
  ]);
  if (!user || !id) throw new AppError(404, "NOT_FOUND", "User not found");
  return { ...user, id };
};

export const getUsers = async (search: string, page: Page) => {
  const { rows, total } = await listUsers(search, toWindow(page));
  return { rows, ...pageMeta(total, page) };
};

export const getUser = async (userPid: string) => {
  const user = await requireAccount(userPid);
  return {
    user: { ...toPublicUser(user), status: user.status },
    projects: (await listProjectsForUser(userPid)).map(({ pid, name, role }) => ({
      pid,
      name,
      role,
    })),
    servers: (await listServersForUser(userPid)).map(({ role, server }) => ({
      pid: server.pid,
      name: server.name,
      role,
    })),
  };
};

export const addUser = async (data: {
  name: string;
  email: string;
  password: string;
  role: Role;
}) => {
  if (await findUserByEmail(data.email)) throw emailTaken();

  try {
    const user = await createUser({
      ...data,
      password: await hashPassword(data.password),
      // The admin vouches for the address.
      isEmailVerified: true,
    });
    await claimInvitations(user);
    return getUser(user.pid);
  } catch (error) {
    if (duplicateKey(error) === "users_email_unique") throw emailTaken();
    throw error;
  }
};

// Alerts carry server details, so they stop reaching a disabled account.
const dropFromAlerts = async (email: string) => {
  const address = email.toLowerCase();

  for (const server of await listAlertRecipients()) {
    const alertEmails = server.alertEmails.filter((e) => e.toLowerCase() !== address);
    if (alertEmails.length !== server.alertEmails.length) {
      await updateServer(server.id, { alertEmails });
    }
  }
};

export const editUser = async (
  auth: AuthContext,
  userPid: string,
  changes: { name?: string; role?: Role; status?: Status },
) => {
  const user = await requireAccount(userPid);

  // An admin cannot lock themselves out, so one admin always remains.
  if (
    userPid === auth.userPid &&
    (changes.role === "USER" || changes.status === "disabled")
  ) {
    throw new AppError(
      409,
      "OWN_ACCOUNT",
      "You cannot disable your account or remove your own admin role",
    );
  }

  if (Object.keys(changes).length) await updateUser(user.id, changes);

  if (changes.status === "disabled") {
    await endAllSessions(user.id);
    await dropFromAlerts(user.email);
    await dropFromMonitorAlerts(user.email);
  }

  return getUser(userPid);
};

export const setPassword = async (
  auth: AuthContext,
  userPid: string,
  password: string,
) => {
  const user = await requireAccount(userPid);
  await updateUser(user.id, { password: await hashPassword(password) });
  // Whoever knew the old password is signed out; the admin's own tab stays.
  await endAllSessions(user.id, auth.sessionPid);
};

export const getAllProjects = () => listAllProjects();

export const addUserToProject = async (
  userPid: string,
  data: { projectPid: string; role: ProjectRole },
) => {
  const user = await requireAccount(userPid);
  const projectId = await findProjectIdByPid(data.projectPid);
  if (!projectId) throw new AppError(404, "NOT_FOUND", "Project not found");

  try {
    await addMember(projectId, user.id, data.role);
  } catch (error) {
    if (duplicateKey(error) === "project_members_project_user_unique") {
      throw new AppError(409, "ALREADY_MEMBER", "Already a member of this project");
    }
    throw error;
  }

  return getUser(userPid);
};

export const removeUserFromProject = async (userPid: string, projectPid: string) => {
  const projectId = await findProjectIdByPid(projectPid);
  const outcome = projectId
    ? await removeMemberKeepingAnOwner(projectId, userPid)
    : "not-found";

  if (outcome === "not-found") throw new AppError(404, "NOT_FOUND", "Member not found");
  if (outcome === "last-owner") {
    throw new AppError(409, "LAST_OWNER", "A project needs at least one owner");
  }

  const user = await requireAccount(userPid);
  if (projectId) await dropFromMonitorAlerts(user.email, projectId);

  return getUser(userPid);
};

export const getAllServers = () => listAllServers();

export const addUserToServer = async (
  userPid: string,
  data: { serverPid: string; role: ServerRole },
) => {
  const user = await requireAccount(userPid);
  const server = await findServerByPid(data.serverPid);
  if (!server) throw new AppError(404, "NOT_FOUND", "Server not found");

  try {
    await addServerMember(server.id, user.id, data.role);
  } catch (error) {
    if (duplicateKey(error) === "server_members_server_user_unique") {
      throw new AppError(409, "ALREADY_MEMBER", "Already a member of this server");
    }
    throw error;
  }

  return getUser(userPid);
};

export const removeUserFromServer = async (userPid: string, serverPid: string) => {
  const server = await findServerByPid(serverPid);
  if (!server) throw new AppError(404, "NOT_FOUND", "Member not found");
  await dropServerMember(server, userPid);

  return getUser(userPid);
};
