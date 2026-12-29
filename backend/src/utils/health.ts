import { env } from "../config/env.js";

export type Health = "online" | "offline" | "pending" | "disabled";

export const offlineAfterMs = env.OFFLINE_MINUTES * 60_000;

// Worked out from timestamps, so it does not depend on the monitor job.
export const serverHealth = (
  server: { status: string; lastSeenAt: Date | null; createdAt: Date },
  now = Date.now(),
): Health => {
  if (server.status !== "active") return "disabled";
  const cut = now - offlineAfterMs;
  // A new server has a moment to send its first report.
  if (!server.lastSeenAt)
    return server.createdAt.getTime() >= cut ? "pending" : "offline";
  return server.lastSeenAt.getTime() >= cut ? "online" : "offline";
};
