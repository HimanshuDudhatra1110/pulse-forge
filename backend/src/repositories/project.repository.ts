import { and, asc, count, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db } from "../config/database.js";
import { projects } from "../models/project.model.js";
import { projectMembers } from "../models/projectMember.model.js";
import { users } from "../models/user.model.js";
import type { Window } from "../utils/pagination.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";

export const listProjectsForUser = (userPid: string, window?: Window) => {
  const everyone = alias(projectMembers, "everyone");

  const query = db
    .select({
      pid: projects.pid,
      name: projects.name,
      role: projectMembers.role,
      createdAt: projects.createdAt,
      memberCount: count(everyone.id),
    })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .innerJoin(projects, eq(projects.id, projectMembers.projectId))
    .innerJoin(everyone, eq(everyone.projectId, projects.id))
    .where(eq(users.pid, userPid))
    .groupBy(projects.id, projectMembers.id)
    .orderBy(asc(projects.createdAt), asc(projects.id))
    .$dynamic();

  return window ? query.limit(window.limit).offset(window.offset) : query;
};

export const countProjectsForUser = async (userPid: string) => {
  const [row] = await db
    .select({ total: count() })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .where(eq(users.pid, userPid));

  return row?.total ?? 0;
};

// Undefined when the project does not exist or the user is not in it.
export const findMembership = async (userPid: string, projectPid: string) => {
  const [membership] = await db
    .select({
      userId: projectMembers.userId,
      projectId: projectMembers.projectId,
      role: projectMembers.role,
      project: {
        pid: projects.pid,
        name: projects.name,
        createdAt: projects.createdAt,
      },
    })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .innerJoin(projects, eq(projects.id, projectMembers.projectId))
    .where(and(eq(users.pid, userPid), eq(projects.pid, projectPid)));

  return membership;
};

export const createProjectWithOwner = (name: string, ownerId: number) =>
  insertWithPid(PID_LENGTH, (pid) =>
    db.transaction(async (tx) => {
      const [result] = await tx.insert(projects).values({ pid, name });

      await tx
        .insert(projectMembers)
        .values({ projectId: result.insertId, userId: ownerId, role: "owner" });
    }),
  );

export const renameProject = async (projectId: number, name: string) => {
  await db.update(projects).set({ name }).where(eq(projects.id, projectId));
};

// Members go with it through the foreign key.
export const deleteProject = async (projectId: number) => {
  await db.delete(projects).where(eq(projects.id, projectId));
};

export const listProjectsOnServer = (serverId: number) =>
  db
    .select({ pid: projects.pid, name: projects.name })
    .from(projects)
    .where(eq(projects.serverId, serverId))
    .orderBy(asc(projects.name));

export const setProjectServer = async (projectId: number, serverId: number | null) => {
  await db.update(projects).set({ serverId }).where(eq(projects.id, projectId));
};

// True if the project ran on this server and has been taken off it.
export const removeProjectFromServer = async (projectPid: string, serverId: number) => {
  const [result] = await db
    .update(projects)
    .set({ serverId: null })
    .where(and(eq(projects.pid, projectPid), eq(projects.serverId, serverId)));

  return result.affectedRows > 0;
};

// For the platform admin, who adds people to any project.
export const listAllProjects = () =>
  db
    .select({ pid: projects.pid, name: projects.name })
    .from(projects)
    .orderBy(asc(projects.name), asc(projects.id));

export const findProjectIdByPid = async (projectPid: string) => {
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.pid, projectPid));

  return project?.id;
};

export const findProjectById = async (projectId: number) => {
  const [project] = await db
    .select({ pid: projects.pid, name: projects.name })
    .from(projects)
    .where(eq(projects.id, projectId));
  return project;
};
