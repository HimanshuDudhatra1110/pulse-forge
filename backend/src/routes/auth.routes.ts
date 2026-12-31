import { Router } from "express";

import {
  changePasswordController,
  forgotPasswordController,
  invitationController,
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
  resendVerificationController,
  resetPasswordController,
  verifyEmailController,
} from "../controllers/auth.controller.js";
import {
  listSessionsController,
  revokeOtherSessionsController,
  revokeSessionController,
} from "../controllers/session.controller.js";
import authenticate from "../middlewares/auth.middleware.js";
import { authRateLimit } from "../middlewares/rateLimit.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import {
  changePasswordSchema,
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  tokenSchema,
} from "../validators/auth.validator.js";

const router = Router();

router.post(
  "/register",
  authRateLimit({ skipSuccessfulRequests: false }),
  validate(registerSchema.extend({ inviteToken: tokenSchema.shape.token.optional() })),
  registerController,
);
router.post(
  "/login",
  authRateLimit({ skipSuccessfulRequests: true }),
  validate(loginSchema),
  loginController,
);
// Every request can send an email or try a link, so all of them count.
const linkLimit = authRateLimit({ skipSuccessfulRequests: false });
router.post(
  "/forgot-password",
  linkLimit,
  validate(emailOnlySchema),
  forgotPasswordController,
);
router.post(
  "/resend-verification",
  linkLimit,
  validate(emailOnlySchema),
  resendVerificationController,
);
router.post(
  "/reset-password",
  linkLimit,
  validate(resetPasswordSchema),
  resetPasswordController,
);
router.post("/verify-email", linkLimit, validate(tokenSchema), verifyEmailController);
// A POST, so that the secret is not in an address.
router.post("/invitation", linkLimit, validate(tokenSchema), invitationController);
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
router.delete("/sessions", authenticate, revokeOtherSessionsController);
router.delete("/sessions/:sessionPid", authenticate, revokeSessionController);

export default router;
