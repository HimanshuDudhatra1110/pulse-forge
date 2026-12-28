import type { AccessTokenPayload } from "../services/token.service.js";

declare global {
  namespace Express {
    interface Request {
      // Set by the authenticate middleware.
      user?: AccessTokenPayload;
    }
  }
}
