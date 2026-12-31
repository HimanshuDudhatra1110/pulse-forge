import type { Request, Response } from "express";

import { acknowledge, addNote, getIncident } from "../services/incident.service.js";
import { getAuth } from "../utils/request.js";

type IncidentRequest = Request<{ projectPid: string; incidentPid: string }>;

const who = (req: IncidentRequest) =>
  [
    getAuth(req as Request).userPid,
    req.params.projectPid,
    req.params.incidentPid,
  ] as const;

export const getIncidentController = async (req: IncidentRequest, res: Response) => {
  res.json(await getIncident(...who(req)));
};

export const acknowledgeController = async (req: IncidentRequest, res: Response) => {
  res.json(await acknowledge(...who(req)));
};

export const addNoteController = async (req: IncidentRequest, res: Response) => {
  res.status(201).json(await addNote(...who(req), req.body.body));
};
