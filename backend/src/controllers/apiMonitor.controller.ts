import type { Request, Response } from "express";

import {
  addMonitor,
  editMonitor,
  getIncidents,
  getMonitor,
  getMonitors,
  getStatusPage,
  removeMonitor,
  setMonitorStatus,
} from "../services/apiMonitor.service.js";
import { getAuth } from "../utils/request.js";
import { incidentFilterSchema } from "../validators/apiMonitor.validator.js";
import { pageSchema } from "../validators/page.validator.js";

type ProjectRequest = Request<{ projectPid: string }>;
type MonitorRequest = Request<{ projectPid: string; monitorPid: string }>;

const who = (req: ProjectRequest | MonitorRequest) =>
  [getAuth(req as Request).userPid, req.params.projectPid] as const;

export const listMonitorsController = async (req: ProjectRequest, res: Response) => {
  res.json(await getMonitors(...who(req), pageSchema.parse(req.query)));
};

export const createMonitorController = async (req: ProjectRequest, res: Response) => {
  res.status(201).json({ monitor: await addMonitor(...who(req), req.body) });
};

export const getMonitorController = async (req: MonitorRequest, res: Response) => {
  res.json(await getMonitor(...who(req), req.params.monitorPid));
};

export const editMonitorController = async (req: MonitorRequest, res: Response) => {
  res.json({
    monitor: await editMonitor(...who(req), req.params.monitorPid, req.body),
  });
};

export const monitorStatusController = async (req: MonitorRequest, res: Response) => {
  res.json({
    monitor: await setMonitorStatus(...who(req), req.params.monitorPid, req.body.status),
  });
};

export const deleteMonitorController = async (req: MonitorRequest, res: Response) => {
  await removeMonitor(...who(req), req.params.monitorPid);
  res.json({ message: "Monitor deleted" });
};

export const listIncidentsController = async (req: ProjectRequest, res: Response) => {
  const { monitorPid, ...page } = incidentFilterSchema.parse(req.query);
  res.json(await getIncidents(...who(req), monitorPid, page));
};

export const statusPageController = async (req: ProjectRequest, res: Response) => {
  res.json(await getStatusPage(...who(req)));
};
