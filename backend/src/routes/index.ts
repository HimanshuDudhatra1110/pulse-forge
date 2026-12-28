import { Router } from "express";

import authenticate from "../middlewares/auth.middleware.js";
import authRoutes from "./auth.routes.js";
import projectRoutes from "./project.routes.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});
router.use("/auth", authRoutes);
router.use("/projects", authenticate, projectRoutes);

export default router;
