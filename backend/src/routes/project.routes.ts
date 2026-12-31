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
  acknowledgeController,
  addNoteController,
  getIncidentController,
} from "../controllers/incident.controller.js";
import { invitationControllers } from "../controllers/invitation.controller.js";
import { maintenanceControllers } from "../controllers/maintenance.controller.js";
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
import { inviteRateLimit } from "../middlewares/rateLimit.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import {
  createMonitorSchema,
  monitorStatusSchema,
} from "../validators/apiMonitor.validator.js";
import { maintenanceSchema, noteSchema } from "../validators/maintenance.validator.js";
import { memberSchema, projectSchema } from "../validators/project.validator.js";

const router = Router();

router.get("/", listProjectsController);
router.post("/", validate(projectSchema), createProjectController);
router.get("/:projectPid", getProjectController);
router.patch("/:projectPid", validate(projectSchema), updateProjectController);
router.delete("/:projectPid", deleteProjectController);

router.get("/:projectPid/members", listMembersController);
router.post(
  "/:projectPid/members",
  inviteRateLimit,
  validate(memberSchema),
  addMemberController,
);
router.delete("/:projectPid/members/:userPid", removeMemberController);

const invitations = invitationControllers("project");
router.get("/:projectPid/invitations", invitations.list);
router.post(
  "/:projectPid/invitations/:invitationPid/resend",
  inviteRateLimit,
  invitations.resend,
);
router.delete("/:projectPid/invitations/:invitationPid", invitations.cancel);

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

router.get("/:projectPid/incidents/:incidentPid", getIncidentController);
router.post("/:projectPid/incidents/:incidentPid/acknowledge", acknowledgeController);
router.post(
  "/:projectPid/incidents/:incidentPid/notes",
  validate(noteSchema),
  addNoteController,
);

const maintenance = maintenanceControllers("project");
router.get("/:projectPid/maintenance", maintenance.list);
router.post("/:projectPid/maintenance", validate(maintenanceSchema), maintenance.create);
router.delete("/:projectPid/maintenance/:windowPid", maintenance.remove);

export default router;
