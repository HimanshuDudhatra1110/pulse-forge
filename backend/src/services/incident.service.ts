import AppError from "../errors/AppError.js";
import {
  acknowledgeIncident,
  addIncidentNote,
  findIncident,
  listIncidentNotes,
} from "../repositories/monitor.repository.js";
import { findUserIdByPid } from "../repositories/user.repository.js";
import { requireMembership } from "./project.service.js";

// Any member may say they are on it, or note what they found.
const requireIncident = async (
  userPid: string,
  projectPid: string,
  incidentPid: string,
) => {
  const { projectId } = await requireMembership(userPid, projectPid);
  const incident = await findIncident(projectId, incidentPid);
  if (!incident) throw new AppError(404, "NOT_FOUND", "Incident not found");
  return incident;
};

export const getIncident = async (
  userPid: string,
  projectPid: string,
  incidentPid: string,
) => {
  const { id, ...incident } = await requireIncident(userPid, projectPid, incidentPid);
  return { incident, notes: await listIncidentNotes(id) };
};

export const acknowledge = async (
  userPid: string,
  projectPid: string,
  incidentPid: string,
) => {
  const incident = await requireIncident(userPid, projectPid, incidentPid);
  const userId = await findUserIdByPid(userPid);
  // The first person to take it keeps it.
  if (userId) await acknowledgeIncident(incident.id, userId);
  return getIncident(userPid, projectPid, incidentPid);
};

export const addNote = async (
  userPid: string,
  projectPid: string,
  incidentPid: string,
  body: string,
) => {
  const incident = await requireIncident(userPid, projectPid, incidentPid);
  const userId = await findUserIdByPid(userPid);
  await addIncidentNote(incident.id, userId ?? null, body);
  return getIncident(userPid, projectPid, incidentPid);
};
