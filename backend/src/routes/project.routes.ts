import { Router } from "express";

import {
  addMemberController,
  listMembersController,
  removeMemberController,
} from "../controllers/member.controller.js";
import {
  createProjectController,
  deleteProjectController,
  getProjectController,
  listProjectsController,
  updateProjectController,
} from "../controllers/project.controller.js";
import validate from "../middlewares/validate.middleware.js";
import { memberSchema, projectSchema } from "../validators/project.validator.js";

const router = Router();

router.get("/", listProjectsController);
router.post("/", validate(projectSchema), createProjectController);
router.get("/:projectPid", getProjectController);
router.patch("/:projectPid", validate(projectSchema), updateProjectController);
router.delete("/:projectPid", deleteProjectController);

router.get("/:projectPid/members", listMembersController);
router.post("/:projectPid/members", validate(memberSchema), addMemberController);
router.delete("/:projectPid/members/:userPid", removeMemberController);

export default router;
