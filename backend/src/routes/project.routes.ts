import { Router } from "express";

import {
  createMonitorController,
  deleteMonitorController,
  editMonitorController,
  getMonitorController,
  listIncidentsController,
  listMonitorsController,
  monitorStatusController,
  statusPageController,
} from "../controllers/apiMonitor.controller.js";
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
import {
  createMonitorSchema,
  monitorStatusSchema,
} from "../validators/apiMonitor.validator.js";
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

router.get("/:projectPid/monitors", listMonitorsController);
router.post(
  "/:projectPid/monitors",
  validate(createMonitorSchema),
  createMonitorController,
);
router.get("/:projectPid/monitors/:monitorPid", getMonitorController);
router.patch("/:projectPid/monitors/:monitorPid", editMonitorController);
router.put(
  "/:projectPid/monitors/:monitorPid/status",
  validate(monitorStatusSchema),
  monitorStatusController,
);
router.delete("/:projectPid/monitors/:monitorPid", deleteMonitorController);
router.get("/:projectPid/incidents", listIncidentsController);
router.get("/:projectPid/status", statusPageController);

export default router;
