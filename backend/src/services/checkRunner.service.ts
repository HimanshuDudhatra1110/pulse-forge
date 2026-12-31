// What the worker does: take the due monitors and check them.

import type { Monitor } from "../models/monitor.model.js";
import { findOpenWindow } from "../repositories/maintenance.repository.js";
import { claimDueMonitors, updateMonitor } from "../repositories/monitor.repository.js";
import { httpCheck } from "../utils/http-check.js";
import { deadline, recordResult } from "./monitorState.service.js";

const BATCH = 20;

const run = async (monitor: Monitor, now: Date) => {
  if (monitor.kind === "heartbeat") {
    // A job is allowed to miss during planned work; look again afterwards.
    const work = await findOpenWindow({ projectId: monitor.projectId }, now);
    if (work) {
      await updateMonitor(monitor.id, {
        nextCheckAt: deadline(monitor, work.endsAt),
        lockedUntil: null,
      });
      return;
    }
    await recordResult(
      monitor,
      {
        ok: false,
        statusCode: null,
        latencyMs: null,
        error: "No heartbeat arrived in time",
      },
      now,
      // A call that arrived meanwhile moved the deadline on.
      (current) => Boolean(current.nextCheckAt && current.nextCheckAt <= now),
      // Nothing more to wait for until the job calls again.
      () => null,
    );
    return;
  }

  const result = await httpCheck({ ...monitor, url: monitor.url ?? "" });
  await recordResult(
    monitor,
    result,
    new Date(Math.max(Date.now(), now.getTime())),
    // Not if the address was changed while it was being checked.
    (current) => current.url === monitor.url,
  );
};

// Returns how many were due.
export const runDueChecks = async (now = new Date()) => {
  const due = await claimDueMonitors(now, BATCH);

  await Promise.all(
    due.map((monitor) =>
      run(monitor, now).catch((error) =>
        console.error(`Checking monitor ${monitor.pid} failed.`, error),
      ),
    ),
  );

  return due.length;
};
