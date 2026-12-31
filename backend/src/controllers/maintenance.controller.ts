import type { Request, Response } from "express";

import {
  addWindow,
  getWindows,
  removeWindow,
  type Scope,
} from "../services/maintenance.service.js";
import { getAuth } from "../utils/request.js";
import { pageSchema } from "../validators/page.validator.js";

// The same three actions for a project and for a server.
export const maintenanceControllers = (kind: Scope["kind"]) => {
  const scope = (req: Request): Scope => ({
    kind,
    pid: String(req.params[`${kind}Pid`]),
  });
  const user = (req: Request) => getAuth(req).userPid;

  return {
    list: async (req: Request, res: Response) => {
      res.json(await getWindows(user(req), scope(req), pageSchema.parse(req.query)));
    },
    create: async (req: Request, res: Response) => {
      await addWindow(user(req), scope(req), req.body);
      res.status(201).json({ message: "Maintenance planned" });
    },
    remove: async (req: Request, res: Response) => {
      await removeWindow(user(req), scope(req), String(req.params.windowPid));
      res.json({ message: "Maintenance removed" });
    },
  };
};
