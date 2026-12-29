import type { NextFunction, Request, Response } from "express";

import type { Server } from "../models/server.model.js";
import { authenticateAgent, ingestReport } from "../services/ingest.service.js";
import { getClientInfo } from "../utils/request.js";

type IngestRequest = Request<{ serverPid: string }>;

export const agentAuthController = async (
  req: IngestRequest,
  res: Response,
  next: NextFunction,
) => {
  // X-API-Token is for proxies that strip Authorization.
  const bearer = /^Bearer\s+(\S+)$/i.exec(req.get("authorization") ?? "")?.[1];
  const token = bearer ?? req.get("x-api-token")?.trim() ?? "";
  const result = await authenticateAgent(req.params.serverPid, token);

  if ("refused" in result) {
    res.status(result.refused.status).json(result.refused.body);
    return;
  }

  res.locals.server = result.server;
  next();
};

export const ingestController = async (req: IngestRequest, res: Response) => {
  const { status, body } = await ingestReport(
    res.locals.server as Server,
    req.body,
    getClientInfo(req).ipAddress,
  );
  res.status(status).json(body);
};
