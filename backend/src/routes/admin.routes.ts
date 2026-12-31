import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  createTemplateController,
  deleteTemplateController,
  getTemplateController,
  listTemplatesController,
  mailSettingsController,
  previewTemplateController,
  resetTemplateController,
  saveTemplateController,
  testEmailController,
  testTemplateController,
} from "../controllers/admin.controller.js";
import {
  addUserProjectController,
  addUserServerController,
  createUserController,
  editUserController,
  getUserController,
  listAllProjectsController,
  listAllServersController,
  listUsersController,
  removeUserProjectController,
  removeUserServerController,
  setPasswordController,
} from "../controllers/adminUser.controller.js";
import validate from "../middlewares/validate.middleware.js";
import {
  createTemplateSchema,
  draftSchema,
  saveTemplateSchema,
} from "../validators/emailTemplate.validator.js";
import {
  createUserSchema,
  editUserSchema,
  passwordSchema,
  userProjectSchema,
  userServerSchema,
} from "../validators/user.validator.js";

const router = Router();

// Each test is a real email.
const testLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many test emails. Try again later.", code: "RATE_LIMITED" },
});

router.get("/email-templates", listTemplatesController);
router.post("/email-templates", validate(createTemplateSchema), createTemplateController);
router.post("/email-templates/preview", validate(draftSchema), previewTemplateController);
router.post(
  "/email-templates/test",
  testLimit,
  validate(draftSchema),
  testTemplateController,
);
router.get("/email-templates/:templatePid", getTemplateController);
router.patch(
  "/email-templates/:templatePid",
  validate(saveTemplateSchema),
  saveTemplateController,
);
router.post("/email-templates/:templatePid/reset", resetTemplateController);
router.delete("/email-templates/:templatePid", deleteTemplateController);

router.get("/email", mailSettingsController);
router.post("/email/test", testLimit, testEmailController);

router.get("/users", listUsersController);
router.post("/users", validate(createUserSchema), createUserController);
router.get("/users/:userPid", getUserController);
router.patch("/users/:userPid", validate(editUserSchema), editUserController);
router.post("/users/:userPid/password", validate(passwordSchema), setPasswordController);
router.post(
  "/users/:userPid/projects",
  validate(userProjectSchema),
  addUserProjectController,
);
router.delete("/users/:userPid/projects/:projectPid", removeUserProjectController);
router.get("/projects", listAllProjectsController);
router.post(
  "/users/:userPid/servers",
  validate(userServerSchema),
  addUserServerController,
);
router.delete("/users/:userPid/servers/:serverPid", removeUserServerController);
router.get("/servers", listAllServersController);

export default router;
