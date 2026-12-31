import { and, count, desc, eq, isNull } from "drizzle-orm";

import { db } from "../config/database.js";
import { incidents, monitors } from "../models/monitor.model.js";
import { projects } from "../models/project.model.js";
import { projectMembers } from "../models/projectMember.model.js";
import { users } from "../models/user.model.js";

export const countMonitorStates = (userPid: string) =>
  db
    .select({ status: monitors.status, state: monitors.state, total: count() })
    .from(monitors)
    .innerJoin(projectMembers, eq(projectMembers.projectId, monitors.projectId))
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .where(eq(users.pid, userPid))
    .groupBy(monitors.status, monitors.state);

export const listOpenIncidents = (userPid: string, limit: number) =>
  db
    .select({
      pid: incidents.pid,
      startedAt: incidents.startedAt,
      cause: incidents.cause,
      acknowledgedAt: incidents.acknowledgedAt,
      monitorPid: monitors.pid,
      monitorName: monitors.name,
      projectPid: projects.pid,
      projectName: projects.name,
    })
    .from(incidents)
    .innerJoin(monitors, eq(monitors.id, incidents.monitorId))
    .innerJoin(projects, eq(projects.id, monitors.projectId))
    .innerJoin(projectMembers, eq(projectMembers.projectId, projects.id))
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .where(and(eq(users.pid, userPid), isNull(incidents.resolvedAt)))
    .orderBy(desc(incidents.startedAt))
    .limit(limit);
