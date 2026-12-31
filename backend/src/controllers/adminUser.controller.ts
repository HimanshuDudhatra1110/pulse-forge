import type { Request, Response } from "express";

import {
  addUser,
  addUserToProject,
  addUserToServer,
  editUser,
  getAllProjects,
  getAllServers,
  getUser,
  getUsers,
  removeUserFromProject,
  removeUserFromServer,
  setPassword,
} from "../services/adminUser.service.js";
import { getAuth } from "../utils/request.js";
import { userListSchema } from "../validators/user.validator.js";

type UserRequest = Request<{ userPid: string }>;

export const listUsersController = async (req: Request, res: Response) => {
  const { search, ...page } = userListSchema.parse(req.query);
  res.json(await getUsers(search, page));
};

export const createUserController = async (req: Request, res: Response) => {
  res.status(201).json(await addUser(req.body));
};

export const getUserController = async (req: UserRequest, res: Response) => {
  res.json(await getUser(req.params.userPid));
};

export const editUserController = async (req: UserRequest, res: Response) => {
  res.json(await editUser(getAuth(req), req.params.userPid, req.body));
};

export const setPasswordController = async (req: UserRequest, res: Response) => {
  await setPassword(getAuth(req), req.params.userPid, req.body.password);
  res.json({ message: "Password changed" });
};

export const listAllProjectsController = async (_req: Request, res: Response) => {
  res.json({ projects: await getAllProjects() });
};

export const addUserProjectController = async (req: UserRequest, res: Response) => {
  res.status(201).json(await addUserToProject(req.params.userPid, req.body));
};

export const removeUserProjectController = async (
  req: Request<{ userPid: string; projectPid: string }>,
  res: Response,
) => {
  res.json(await removeUserFromProject(req.params.userPid, req.params.projectPid));
};

export const listAllServersController = async (_req: Request, res: Response) => {
  res.json({ servers: await getAllServers() });
};

export const addUserServerController = async (req: UserRequest, res: Response) => {
  res.status(201).json(await addUserToServer(req.params.userPid, req.body));
};

export const removeUserServerController = async (
  req: Request<{ userPid: string; serverPid: string }>,
  res: Response,
) => {
  res.json(await removeUserFromServer(req.params.userPid, req.params.serverPid));
};
