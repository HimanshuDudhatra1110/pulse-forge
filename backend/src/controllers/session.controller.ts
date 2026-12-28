import type { Request, Response } from "express";

import { endSession, getSessions } from "../services/session.service.js";
import { clearAuthCookies } from "../utils/cookies.js";
import { getAuth } from "../utils/request.js";

export const listSessionsController = async (req: Request, res: Response) => {
  res.json({ sessions: await getSessions(getAuth(req)) });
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
