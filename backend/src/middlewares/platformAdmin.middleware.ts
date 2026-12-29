import type { NextFunction, Request, Response } from "express";

import { requirePlatformAdmin } from "../services/admin.service.js";
import { getAuth } from "../utils/request.js";

const platformAdmin = async (req: Request, _res: Response, next: NextFunction) => {
  await requirePlatformAdmin(getAuth(req).userPid);
  next();
};

export default platformAdmin;
