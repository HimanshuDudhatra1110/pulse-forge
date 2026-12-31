import { Router } from "express";

import {
  changePasswordController,
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
} from "../controllers/auth.controller.js";
import {
  listSessionsController,
  revokeSessionController,
} from "../controllers/session.controller.js";
import authenticate from "../middlewares/auth.middleware.js";
import { authRateLimit } from "../middlewares/rateLimit.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from "../validators/auth.validator.js";

const router = Router();

router.post(
  "/register",
  authRateLimit({ skipSuccessfulRequests: false }),
  validate(registerSchema),
  registerController,
);
router.post(
  "/login",
  authRateLimit({ skipSuccessfulRequests: true }),
  validate(loginSchema),
  loginController,
);
router.post("/refresh", refreshController);
router.post("/logout", logoutController);

router.get("/me", authenticate, meController);
router.post(
  "/password",
  authenticate,
  authRateLimit({ skipSuccessfulRequests: true }),
  validate(changePasswordSchema),
  changePasswordController,
);
router.get("/sessions", authenticate, listSessionsController);
router.delete("/sessions/:sessionPid", authenticate, revokeSessionController);

export default router;
