import type { Request, Response } from "express";

import {
  getFileEvents,
  getMetrics,
  getReportPayload,
  getReports,
  getSshLogins,
} from "../services/serverData.service.js";
import { getAuth } from "../utils/request.js";
import {
  fileFilterSchema,
  loginFilterSchema,
  pageSchema,
  rangeSchema,
  reportFilterSchema,
} from "../validators/server.validator.js";

type ServerRequest = Request<{ serverPid: string }>;
type ReportRequest = Request<{ serverPid: string; reportPid: string }>;

export const metricsController = async (req: ServerRequest, res: Response) => {
  const range = rangeSchema.parse(req.query);
  res.json(await getMetrics(getAuth(req).userPid, req.params.serverPid, range));
};

export const reportsController = async (req: ServerRequest, res: Response) => {
  const range = rangeSchema.parse(req.query);
  const { flag } = reportFilterSchema.parse(req.query);
  const page = pageSchema.parse(req.query);
  res.json(
    await getReports(getAuth(req).userPid, req.params.serverPid, range, flag, page),
  );
};

export const reportPayloadController = async (req: ReportRequest, res: Response) => {
  const payload = await getReportPayload(
    getAuth(req).userPid,
    req.params.serverPid,
    req.params.reportPid,
  );
  res.json({ payload });
};

export const fileEventsController = async (req: ServerRequest, res: Response) => {
  const range = rangeSchema.parse(req.query);
  const { kind, code, q } = fileFilterSchema.parse(req.query);
  const page = pageSchema.parse(req.query);
  res.json(
    await getFileEvents(
      getAuth(req).userPid,
      req.params.serverPid,
      range,
      { kind, codeOnly: code === "1", search: q },
      page,
    ),
  );
};

export const sshLoginsController = async (req: ServerRequest, res: Response) => {
  const range = rangeSchema.parse(req.query);
  const { status, q } = loginFilterSchema.parse(req.query);
  const page = pageSchema.parse(req.query);
  res.json(
    await getSshLogins(
      getAuth(req).userPid,
      req.params.serverPid,
      range,
      { status, search: q },
      page,
    ),
  );
};
