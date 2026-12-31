import AppError from "../errors/AppError.js";
import {
  createWindow,
  deleteWindow,
  listWindows,
  type Owner,
} from "../repositories/maintenance.repository.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import { requireMembership, requireOwner } from "./project.service.js";
import { requireServerMember, requireServerOwner } from "./server.service.js";

export interface Scope {
  kind: "project" | "server";
  pid: string;
}

// Members see the windows; owners add and remove them.
const resolve = async (
  userPid: string,
  { kind, pid }: Scope,
  manage: boolean,
): Promise<Owner> => {
  if (kind === "project") {
    const check = manage ? requireOwner : requireMembership;
    return { projectId: (await check(userPid, pid)).projectId };
  }
  const check = manage ? requireServerOwner : requireServerMember;
  return { serverId: (await check(userPid, pid)).server.id };
};

export const getWindows = async (userPid: string, scope: Scope, page: Page) => {
  const owner = await resolve(userPid, scope, false);
  const { rows, total } = await listWindows(owner, toWindow(page));
  return { rows, ...pageMeta(total, page) };
};

export const addWindow = async (
  userPid: string,
  scope: Scope,
  data: { title: string; startsAt: Date; endsAt: Date },
) => {
  const owner = await resolve(userPid, scope, true);
  if (data.endsAt <= new Date()) {
    throw new AppError(400, "BAD_REQUEST", "That time is already over");
  }
  await createWindow({ ...data, ...owner });
};

export const removeWindow = async (userPid: string, scope: Scope, windowPid: string) => {
  const owner = await resolve(userPid, scope, true);
  if (!(await deleteWindow(owner, windowPid))) {
    throw new AppError(404, "NOT_FOUND", "Maintenance window not found");
  }
};
