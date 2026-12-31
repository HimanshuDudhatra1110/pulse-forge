// A scheduled job calling in.

import AppError from "../errors/AppError.js";
import { findMonitorByToken } from "../repositories/monitor.repository.js";
import { deadline, recordResult } from "./monitorState.service.js";

export const recordHeartbeat = async (token: string, ok: boolean) => {
  const monitor = await findMonitorByToken(token);
  if (!monitor) throw new AppError(404, "NOT_FOUND", "Unknown heartbeat address");

  const now = new Date();
  await recordResult(
    monitor.id,
    {
      ok,
      statusCode: null,
      latencyMs: null,
      error: ok ? null : "The job reported that it failed",
    },
    now,
    () => true,
    (current) => deadline(current, now),
  );
};
