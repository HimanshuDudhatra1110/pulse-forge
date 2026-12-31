// Sends the alert emails that are waiting, and tries failed ones again later.

import { listDueAlerts, updateAlert } from "../repositories/alert.repository.js";
import { mailSettings, sendMail } from "./mail.service.js";

// Minutes to wait after each failure. When they run out the email has failed.
export const RETRY_AFTER = [1, 5, 15, 60];
const BATCH = 50;
const AT_ONCE = 5;

type Due = Awaited<ReturnType<typeof listDueAlerts>>[number];

const attempt = async (alert: Due, now: Date) => {
  const outcome = await sendMail(alert.recipients, alert.subject, alert.body ?? "");
  const attempts = alert.attempts + 1;
  // Without a mail server there is nothing to wait for.
  const wait = mailSettings().configured ? RETRY_AFTER[alert.attempts] : undefined;
  const retry = !outcome.sent && wait !== undefined;

  await updateAlert(alert.id, {
    status: outcome.sent ? "sent" : retry ? "pending" : "failed",
    error: outcome.error,
    attempts,
    nextAttemptAt: retry ? new Date(now.getTime() + wait * 60_000) : null,
  });
};

const sendDue = async (now: Date) => {
  const due = await listDueAlerts(now, BATCH);
  for (let i = 0; i < due.length; i += AT_ONCE) {
    await Promise.all(due.slice(i, i + AT_ONCE).map((alert) => attempt(alert, now)));
  }
};

// Never two runs at once, or an email would go out twice.
let running: Promise<void> | null = null;

export const sendPendingAlerts = (now = new Date()) => {
  running ??= sendDue(now).finally(() => {
    running = null;
  });
  return running;
};
