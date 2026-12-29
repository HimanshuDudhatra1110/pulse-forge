import type { Request, Response } from "express";
import type { ServerRole } from "../models/serverMember.model.js";
import {
  createServer,
  editServer,
  getServer,
  getServers,
  linkProject,
  removeServer,
  rotateCredentials,
  unlinkProject,
} from "../services/server.service.js";
import {
  getServerMembers,
  inviteServerMember,
  removeServerMember,
} from "../services/serverMember.service.js";
import { getAuth } from "../utils/request.js";
import { pageSchema } from "../validators/page.validator.js";

type ServerRequest = Request<{ serverPid: string }>;
type MemberRequest = Request<{ serverPid: string; userPid: string }>;
type ProjectRequest = Request<{ serverPid: string; projectPid: string }>;

export const listServersController = async (req: Request, res: Response) => {
  res.json(await getServers(getAuth(req).userPid, pageSchema.parse(req.query)));
};

export const createServerController = async (req: Request, res: Response) => {
  res.status(201).json(await createServer(getAuth(req).userPid, req.body));
};

export const getServerController = async (req: ServerRequest, res: Response) => {
  res.json({ server: await getServer(getAuth(req).userPid, req.params.serverPid) });
};

export const updateServerController = async (req: ServerRequest, res: Response) => {
  const server = await editServer(getAuth(req).userPid, req.params.serverPid, req.body);
  res.json({ server });
};

export const deleteServerController = async (req: ServerRequest, res: Response) => {
  await removeServer(getAuth(req).userPid, req.params.serverPid);
  res.json({ message: "Server deleted" });
};

export const rotateCredentialsController = async (req: ServerRequest, res: Response) => {
  const credentials = await rotateCredentials(getAuth(req).userPid, req.params.serverPid);
  res.json({ credentials });
};

export const linkProjectController = async (req: ServerRequest, res: Response) => {
  const projects = await linkProject(
    getAuth(req).userPid,
    req.params.serverPid,
    req.body.projectPid,
  );
  res.status(201).json({ projects });
};

export const unlinkProjectController = async (req: ProjectRequest, res: Response) => {
  await unlinkProject(getAuth(req).userPid, req.params.serverPid, req.params.projectPid);
  res.json({ message: "Project removed from the server" });
};

export const listServerMembersController = async (req: ServerRequest, res: Response) => {
  const page = pageSchema.parse(req.query);
  res.json(await getServerMembers(getAuth(req).userPid, req.params.serverPid, page));
};

export const addServerMemberController = async (
  req: Request<{ serverPid: string }, unknown, { email: string; role: ServerRole }>,
  res: Response,
) => {
  const members = await inviteServerMember(
    getAuth(req).userPid,
    req.params.serverPid,
    req.body,
  );
  res.status(201).json({ members });
};

export const removeServerMemberController = async (req: MemberRequest, res: Response) => {
  await removeServerMember(
    getAuth(req).userPid,
    req.params.serverPid,
    req.params.userPid,
  );
  res.json({ message: "Member removed" });
};
