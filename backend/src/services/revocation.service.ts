import { env } from "../config/env.js";
import { listSessionsRevokedSince } from "../repositories/session.repository.js";

// Logged-out sessions whose access tokens may still be unexpired. Kept in
// memory so that checking a request costs no database query. This works for one
// server process; several would have to share the list.
const revoked = new Map<string, number>(); // session pid -> forget after (ms)

const accessLifetime = () => env.ACCESS_TOKEN_EXPIRES_IN * 1000;

export const rememberRevoked = (sessionPid: string, revokedAt = new Date()) => {
  revoked.set(sessionPid, revokedAt.getTime() + accessLifetime());
};

export const isRevoked = (sessionPid: string) => revoked.has(sessionPid);

export const forgetExpiredRevocations = () => {
  for (const [sessionPid, until] of revoked) {
    if (until <= Date.now()) revoked.delete(sessionPid);
  }
};

// Run at startup, so a restart does not bring logged-out sessions back.
export const loadRevokedSessions = async () => {
  const since = new Date(Date.now() - accessLifetime());

  for (const session of await listSessionsRevokedSince(since)) {
    if (session.revokedAt) rememberRevoked(session.pid, session.revokedAt);
  }
};

// Stands in for a server restart in tests.
export const clearRevocations = () => revoked.clear();
