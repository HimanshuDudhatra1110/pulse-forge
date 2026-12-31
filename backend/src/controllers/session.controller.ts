import type { Request, Response } from "express";
import {
  endOtherSessions,
  endSession,
  getSessions,
} from "../services/session.service.js";
import { clearAuthCookies } from "../utils/cookies.js";
import { getAuth } from "../utils/request.js";
import { pageSchema } from "../validators/page.validator.js";

export const listSessionsController = async (req: Request, res: Response) => {
  res.json(await getSessions(getAuth(req), pageSchema.parse(req.query)));
};

export const revokeOtherSessionsController = async (req: Request, res: Response) => {
  await endOtherSessions(getAuth(req));
  res.json({ message: "Other sessions logged out" });
};

export const revokeSessionController = async (
  req: Request<{ sessionPid: string }>,
  res: Response,
) => {
  const auth = getAuth(req);
  const { sessionPid } = req.params;

  await endSession(auth, sessionPid);

  if (sessionPid === auth.sessionPid) clearAuthCookies(res);
  res.json({ message: "Session logged out" });
};
