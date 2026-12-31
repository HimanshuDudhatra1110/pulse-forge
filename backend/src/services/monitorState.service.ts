// Turns the result of a check or a heartbeat into the monitor's state, its
// incidents and its alert emails.

import type { Monitor } from "../models/monitor.model.js";
import { findOpenWindow } from "../repositories/maintenance.repository.js";
import { changeMonitor, type Outcome } from "../repositories/monitor.repository.js";
import type { CheckResult } from "../utils/http-check.js";
import { notifyMonitor } from "./notifier.service.js";

export const deadline = (
  monitor: Pick<Monitor, "intervalSeconds" | "graceSeconds">,
  from: Date,
) => new Date(from.getTime() + (monitor.intervalSeconds + monitor.graceSeconds) * 1000);

const judge = (
  monitor: Monitor,
  result: CheckResult,
  now: Date,
  // Planned work: failures are counted, but no incident is opened.
  muted: boolean,
) => {
  const failures = result.ok ? 0 : monitor.failures + 1;
  const goesDown =
    !muted &&
    !result.ok &&
    monitor.state !== "down" &&
    failures >= monitor.failureThreshold;
  const comesBack = result.ok && monitor.state === "down";
  const cause = result.error ?? "The check failed";

  const outcome: Outcome = {
    changes: {
      failures,
      state: result.ok ? "up" : goesDown ? "down" : monitor.state,
      lastCheckedAt: now,
      lastLatencyMs: result.latencyMs,
      lastError: result.error,
      lockedUntil: null,
    },
    check: { checkedAt: now, ...result },
    ...(goesDown && { open: { startedAt: now, cause } }),
    ...(comesBack && { resolve: now }),
  };

  return { ...outcome, goesDown, comesBack, cause };
};

export const recordResult = async (
  { id: monitorId, projectId }: Pick<Monitor, "id" | "projectId">,
  result: CheckResult,
  now: Date,
  // Null leaves things as they are: the result no longer applies.
  applies: (monitor: Monitor) => boolean,
  nextCheckAt?: (monitor: Monitor) => Date | null,
) => {
  const muted = Boolean(await findOpenWindow({ projectId }, now));
  const done = await changeMonitor(monitorId, (monitor) => {
    if (monitor.status !== "active" || !applies(monitor)) return null;
    const outcome = judge(monitor, result, now, muted);
    if (nextCheckAt) outcome.changes.nextCheckAt = nextCheckAt(monitor);
    return outcome;
  });
  if (!done) return;

  const { monitor, incident, outcome } = done;
  if (outcome.goesDown) {
    await notifyMonitor(monitor, "down", { cause: outcome.cause, since: now });
  } else if (outcome.comesBack) {
    const since = incident?.startedAt ?? now;
    await notifyMonitor(monitor, "recovery", {
      cause: incident?.cause ?? "",
      since,
      lastedSeconds: Math.round((now.getTime() - since.getTime()) / 1000),
    });
  }
};
