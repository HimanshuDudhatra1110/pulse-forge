import type { Request, Response } from "express";

import {
  getAlert,
  getAlertRules,
  getAlerts,
  saveAlertRules,
} from "../services/alertSettings.service.js";
import { getAuth } from "../utils/request.js";
import { alertFilterSchema, pageSchema } from "../validators/server.validator.js";

type ServerRequest = Request<{ serverPid: string }>;

export const getAlertRulesController = async (req: ServerRequest, res: Response) => {
  const rules = await getAlertRules(getAuth(req).userPid, req.params.serverPid);
  res.json({ rules });
};

export const saveAlertRulesController = async (req: ServerRequest, res: Response) => {
  const rules = await saveAlertRules(
    getAuth(req).userPid,
    req.params.serverPid,
    req.body.rules,
  );
  res.json({ rules });
};

export const listAlertsController = async (req: Request, res: Response) => {
  const { serverPid } = alertFilterSchema.parse(req.query);
  res.json(await getAlerts(getAuth(req).userPid, serverPid, pageSchema.parse(req.query)));
};

export const getAlertController = async (
  req: Request<{ alertPid: string }>,
  res: Response,
) => {
  res.json({ alert: await getAlert(getAuth(req).userPid, req.params.alertPid) });
};
