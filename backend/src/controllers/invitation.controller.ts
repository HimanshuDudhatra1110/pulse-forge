import type { Request, Response } from "express";

import {
  cancelInvitation,
  getInvitations,
  type Place,
  resendInvitation,
  scopeOf,
} from "../services/invitation.service.js";
import { requireOwner } from "../services/project.service.js";
import { requireServerOwner } from "../services/server.service.js";
import { getAuth } from "../utils/request.js";
import { pageSchema } from "../validators/page.validator.js";

type PlaceRequest = Request<Record<string, string>>;

// Pending invitations of a project or a server, for its owners.
export const invitationControllers = (kind: "project" | "server") => {
  const place = async (req: PlaceRequest): Promise<Place> => {
    const { userPid } = getAuth(req);

    if (kind === "project") {
      const found = await requireOwner(userPid, req.params.projectPid ?? "");
      return { kind, id: found.projectId, name: found.project.name };
    }

    const { server } = await requireServerOwner(userPid, req.params.serverPid ?? "");
    return { kind, id: server.id, name: server.name };
  };
  // A project or server scope does not depend on who asks.
  const scope = async (req: PlaceRequest) => scopeOf(await place(req), 0);

  return {
    list: async (req: PlaceRequest, res: Response) => {
      res.json(await getInvitations(await scope(req), pageSchema.parse(req.query)));
    },
    resend: async (req: PlaceRequest, res: Response) => {
      const invitation = await resendInvitation(
        getAuth(req).userPid,
        await place(req),
        req.params.invitationPid ?? "",
      );
      res.json({ invitation });
    },
    cancel: async (req: PlaceRequest, res: Response) => {
      await cancelInvitation(await scope(req), req.params.invitationPid ?? "");
      res.json({ message: "Invitation cancelled" });
    },
  };
};
