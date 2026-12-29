import { Router } from "express";

import {
  getAlertController,
  listAlertsController,
} from "../controllers/alert.controller.js";

const router = Router();

router.get("/", listAlertsController);
router.get("/:alertPid", getAlertController);

export default router;
