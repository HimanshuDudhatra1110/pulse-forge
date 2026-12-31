import type { Request, Response } from "express";

import {
  addPerson,
  getPeople,
  invitePersonAgain,
  removePerson,
} from "../services/people.service.js";
import { getAuth } from "../utils/request.js";
import { pageSchema } from "../validators/page.validator.js";

type PersonRequest = Request<{ personPid: string }>;

export const listPeopleController = async (req: Request, res: Response) => {
  res.json(await getPeople(getAuth(req).userPid, pageSchema.parse(req.query)));
};

export const addPersonController = async (req: Request, res: Response) => {
  res.status(201).json(await addPerson(getAuth(req).userPid, req.body.email));
};

export const invitePersonController = async (req: PersonRequest, res: Response) => {
  res.json(await invitePersonAgain(getAuth(req).userPid, req.params.personPid));
};

export const removePersonController = async (req: PersonRequest, res: Response) => {
  await removePerson(getAuth(req).userPid, req.params.personPid);
  res.json({ message: "Removed" });
};
