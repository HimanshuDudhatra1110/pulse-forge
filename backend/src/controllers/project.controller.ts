import type { Request, Response } from "express";
import {
  createProject,
  getProject,
  getProjects,
  removeProject,
  updateProject,
} from "../services/project.service.js";
import { getAuth } from "../utils/request.js";
import { pageSchema } from "../validators/page.validator.js";

type ProjectRequest = Request<{ projectPid: string }>;

export const listProjectsController = async (req: Request, res: Response) => {
  res.json(await getProjects(getAuth(req).userPid, pageSchema.parse(req.query)));
};

export const createProjectController = async (req: Request, res: Response) => {
  const project = await createProject(getAuth(req).userPid, req.body.name);
  res.status(201).json({ project });
};

export const getProjectController = async (req: ProjectRequest, res: Response) => {
  const project = await getProject(getAuth(req).userPid, req.params.projectPid);
  res.json({ project });
};

export const updateProjectController = async (req: ProjectRequest, res: Response) => {
  const project = await updateProject(
    getAuth(req).userPid,
    req.params.projectPid,
    req.body.name,
  );
  res.json({ project });
};

export const deleteProjectController = async (req: ProjectRequest, res: Response) => {
  await removeProject(getAuth(req).userPid, req.params.projectPid);
  res.json({ message: "Project deleted" });
};
