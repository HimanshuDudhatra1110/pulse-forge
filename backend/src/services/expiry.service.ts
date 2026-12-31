// Once a day per API monitor: read the expiry dates, and warn as they near.

import type { Monitor } from "../models/monitor.model.js";
import { claimExpiryChecks, updateMonitor } from "../repositories/monitor.repository.js";
import { certificateExpiry, domainExpiry } from "../utils/expiry.js";
import { notifyExpiry } from "./notifier.service.js";

// One email as each of these is passed, unless the monitor has its own.
export const WARN_AT_DAYS = [30, 14, 7, 1];
const DAY = 86_400_000;
const BATCH = 5;

const probes = { certificate: certificateExpiry, domain: domainExpiry };

// The mark passed, and whether it is one not yet warned about.
const step = (expires: Date, warned: number | null, marks: number[], now: Date) => {
  const days = Math.floor((expires.getTime() - now.getTime()) / DAY);
  // Smallest mark that covers the days left; null when still far off.
  const mark = [...marks].sort((a, b) => a - b).find((limit) => days <= limit) ?? null;
  return { days, mark, warn: mark !== null && (warned === null || mark < warned) };
};

export const checkExpiry = async (monitor: Monitor, now: Date, read = probes) => {
  const url = new URL(monitor.url ?? "");
  const [ssl, domain] = await Promise.all([read.certificate(url), read.domain(url)]);

  for (const [what, expires, warned, column] of [
    ["SSL certificate", ssl, monitor.sslWarnedDays, "sslWarnedDays"],
    ["Domain", domain, monitor.domainWarnedDays, "domainWarnedDays"],
  ] as const) {
    if (!expires) continue;
    const { days, mark, warn } = step(
      expires,
      warned,
      monitor.expiryDays ?? WARN_AT_DAYS,
      now,
    );
    // A renewal moves past every mark, so the next expiry warns again.
    await updateMonitor(monitor.id, { [column]: mark });
    if (warn && monitor.expiryAlerts) {
      await notifyExpiry(monitor, { what, expires, days: Math.max(days, 0) });
    }
  }

  await updateMonitor(monitor.id, {
    ...(ssl && { sslExpiresAt: ssl }),
    ...(domain && { domainExpiresAt: domain }),
  });
};

export const runExpiryChecks = async (now = new Date()) => {
  const due = await claimExpiryChecks(now, new Date(now.getTime() - DAY), BATCH);
  await Promise.all(
    due.map((monitor) =>
      checkExpiry(monitor, now).catch((error) =>
        console.error(`Expiry check of monitor ${monitor.pid} failed.`, error),
      ),
    ),
  );
  return due.length;
};
