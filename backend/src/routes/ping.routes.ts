import { type Request, type Response, Router } from "express";
import { rateLimit } from "express-rate-limit";

import AppError from "../errors/AppError.js";
import { recordHeartbeat } from "../services/heartbeat.service.js";

// Public: the secret in the address is the only credential, so that a job can
// call it with nothing but curl.
const limit = rateLimit({
  windowMs: 60_000,
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new AppError(429, "RATE_LIMITED", "Too many heartbeats")),
});

const ping = (ok: boolean) => async (req: Request<{ token: string }>, res: Response) => {
  await recordHeartbeat(req.params.token, ok);
  res.json({ message: "Heartbeat received" });
};

const router = Router();

router.route("/:token").all(limit).get(ping(true)).post(ping(true));
router.route("/:token/fail").all(limit).get(ping(false)).post(ping(false));

export default router;
