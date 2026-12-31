import { Router } from "express";
import {
  getAlertRulesController,
  saveAlertRulesController,
} from "../controllers/alert.controller.js";
import { maintenanceControllers } from "../controllers/maintenance.controller.js";
import {
  addServerMemberController,
  createServerController,
  deleteServerController,
  getServerController,
  linkProjectController,
  listServerMembersController,
  listServersController,
  removeServerMemberController,
  rotateCredentialsController,
  unlinkProjectController,
  updateServerController,
} from "../controllers/server.controller.js";
import {
  fileEventsController,
  metricsController,
  reportPayloadController,
  reportsController,
  sshLoginsController,
} from "../controllers/serverData.controller.js";
import validate from "../middlewares/validate.middleware.js";
import { maintenanceSchema } from "../validators/maintenance.validator.js";
import { memberSchema } from "../validators/project.validator.js";
import {
  alertRulesSchema,
  createServerSchema,
  linkProjectSchema,
  updateServerSchema,
} from "../validators/server.validator.js";

const router = Router();

router.get("/", listServersController);
router.post("/", validate(createServerSchema), createServerController);
router.get("/:serverPid", getServerController);
router.patch("/:serverPid", validate(updateServerSchema), updateServerController);
router.delete("/:serverPid", deleteServerController);
router.post("/:serverPid/credentials", rotateCredentialsController);

router.get("/:serverPid/members", listServerMembersController);
router.post("/:serverPid/members", validate(memberSchema), addServerMemberController);
router.delete("/:serverPid/members/:userPid", removeServerMemberController);

router.post("/:serverPid/projects", validate(linkProjectSchema), linkProjectController);
router.delete("/:serverPid/projects/:projectPid", unlinkProjectController);

router.get("/:serverPid/metrics", metricsController);
router.get("/:serverPid/reports", reportsController);
router.get("/:serverPid/reports/:reportPid", reportPayloadController);
router.get("/:serverPid/file-events", fileEventsController);
router.get("/:serverPid/ssh-logins", sshLoginsController);

router.get("/:serverPid/alert-rules", getAlertRulesController);
router.put(
  "/:serverPid/alert-rules",
  validate(alertRulesSchema),
  saveAlertRulesController,
);

const maintenance = maintenanceControllers("server");
router.get("/:serverPid/maintenance", maintenance.list);
router.post("/:serverPid/maintenance", validate(maintenanceSchema), maintenance.create);
router.delete("/:serverPid/maintenance/:windowPid", maintenance.remove);

export default router;
