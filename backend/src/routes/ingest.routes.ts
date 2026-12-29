// Where the agent posts, once a minute. No cookies: it signs in with its token
// and encrypts what it sends. Answers keep the shape the agent already knows.

import express, { type NextFunction, type Request, type Response, Router } from "express";
import rateLimit from "express-rate-limit";

import {
  agentAuthController,
  ingestController,
} from "../controllers/ingest.controller.js";
import { discard } from "../services/ingest.service.js";

const router = Router();

// Generous: many servers can share one address. It only stops floods.
router.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 1200,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { ok: false, error: "too_many_requests" },
  }),
);
router.post(
  "/:serverPid",
  agentAuthController,
  express.json({ limit: "4mb", type: () => true }),
  ingestController,
);

router.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(error);

  const { status } = error as { status?: number };
  // Only a known agent gets this far, and it would retry this report forever.
  if (status === 413) {
    console.warn(`Discarded an oversized report: ${req.originalUrl}`);
    return res.json(discard("payload_too_large").body);
  }
  if (status && status < 500)
    return res.status(400).json({ ok: false, error: "invalid_request" });

  console.error(error.cause ?? error);
  return res.status(500).json({ ok: false, error: "server_error" });
});

export default router;
