import AppError from "../errors/AppError.js";
import {
  countProjectsForUser,
  createProjectWithOwner,
  deleteProject,
  findMembership,
  listProjectsForUser,
  renameProject,
} from "../repositories/project.repository.js";
import { findUserByPid } from "../repositories/user.repository.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";

// Every project action starts here. Outsiders are told the project does not
// exist, so a pid cannot be used to probe for other people's projects.
export const requireMembership = async (userPid: string, projectPid: string) => {
  const membership = await findMembership(userPid, projectPid);
  if (!membership) throw new AppError(404, "NOT_FOUND", "Project not found");
  return membership;
};

export const requireOwner = async (userPid: string, projectPid: string) => {
  const membership = await requireMembership(userPid, projectPid);

  if (membership.role !== "owner") {
    throw new AppError(403, "FORBIDDEN", "Only a project owner can do this");
  }

  return membership;
};

export const getProjects = async (userPid: string, page: Page) => ({
  projects: await listProjectsForUser(userPid, toWindow(page)),
  ...pageMeta(await countProjectsForUser(userPid), page),
});

export const getProject = async (userPid: string, projectPid: string) => {
  const { project, role } = await requireMembership(userPid, projectPid);
  return { ...project, role };
};

export const createProject = async (userPid: string, name: string) => {
  const user = await findUserByPid(userPid);

  if (!user) {
    throw new AppError(401, "SESSION_ENDED", "User no longer exists", "login");
  }

  const projectPid = await createProjectWithOwner(name, user.id);
  return getProject(userPid, projectPid);
};

export const updateProject = async (
  userPid: string,
  projectPid: string,
  name: string,
) => {
  const { projectId } = await requireOwner(userPid, projectPid);
  await renameProject(projectId, name);
  return getProject(userPid, projectPid);
};

export const removeProject = async (userPid: string, projectPid: string) => {
  const { projectId } = await requireOwner(userPid, projectPid);
  await deleteProject(projectId);
};
