import { Router } from "express";

import {
  addPersonController,
  invitePersonController,
  listPeopleController,
  removePersonController,
} from "../controllers/people.controller.js";
import { inviteRateLimit } from "../middlewares/rateLimit.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import { emailOnlySchema } from "../validators/auth.validator.js";

const router = Router();

router.get("/", listPeopleController);
router.post("/", inviteRateLimit, validate(emailOnlySchema), addPersonController);
router.post("/:personPid/invite", inviteRateLimit, invitePersonController);
router.delete("/:personPid", removePersonController);

export default router;
