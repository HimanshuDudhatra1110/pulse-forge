import { Router } from "express";

import authenticate from "../middlewares/auth.middleware.js";
import platformAdmin from "../middlewares/platformAdmin.middleware.js";
import { getDashboard } from "../services/dashboard.service.js";
import { getAuth } from "../utils/request.js";
import adminRoutes from "./admin.routes.js";
import alertRoutes from "./alert.routes.js";
import authRoutes from "./auth.routes.js";
import peopleRoutes from "./people.routes.js";
import projectRoutes from "./project.routes.js";
import serverRoutes from "./server.routes.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});
router.use("/auth", authRoutes);
router.get("/dashboard", authenticate, async (req, res) => {
  res.json(await getDashboard(getAuth(req).userPid));
});
router.use("/people", authenticate, peopleRoutes);
router.use("/projects", authenticate, projectRoutes);
router.use("/servers", authenticate, serverRoutes);
router.use("/alerts", authenticate, alertRoutes);
router.use("/admin", authenticate, platformAdmin, adminRoutes);

export default router;
