import type { Request, Response } from "express";
import { getMembers, inviteMember, removeMember } from "../services/member.service.js";
import { getAuth } from "../utils/request.js";
import { pageSchema } from "../validators/page.validator.js";

type ProjectRequest = Request<{ projectPid: string }>;
type MemberRequest = Request<{ projectPid: string; userPid: string }>;

export const listMembersController = async (req: ProjectRequest, res: Response) => {
  const page = pageSchema.parse(req.query);
  res.json(await getMembers(getAuth(req).userPid, req.params.projectPid, page));
};

export const addMemberController = async (req: ProjectRequest, res: Response) => {
  const members = await inviteMember(
    getAuth(req).userPid,
    req.params.projectPid,
    req.body,
  );
  res.status(201).json({ members });
};

export const removeMemberController = async (req: MemberRequest, res: Response) => {
  await removeMember(getAuth(req).userPid, req.params.projectPid, req.params.userPid);
  res.json({ message: "Member removed" });
};
