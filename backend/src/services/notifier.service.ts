import type { Monitor } from "../models/monitor.model.js";
import type { Server } from "../models/server.model.js";
import { logAlert } from "../repositories/alert.repository.js";
import { findProjectById } from "../repositories/project.repository.js";
import type { AlertContext, EmailType, RuleKey } from "./alerts/rules.js";
import {
  expiryVariables,
  type MonitorContext,
  monitorVariables,
  noDataVariables,
  ruleVariables,
} from "./email/variables.js";
import { renderEmail } from "./emailTemplate.service.js";

type LoggedType = "down" | "reminder" | "recovery" | "alert";

// Records an alert email. Sending is the queue's job (alertQueue.service), so a
// slow or broken mail server never holds up the checks.
const deliver = async (
  source: { serverId?: number; monitorId?: number; alertEmails: string[]; what: string },
  type: LoggedType,
  rule: RuleKey | null,
  email: { subject: string; html: string } | null,
) => {
  const { what, alertEmails: recipients, ...from } = source;
  const now = new Date();
  const entry = { ...from, type, rule, recipients, createdAt: now };

  if (!email) {
    await logAlert({
      ...entry,
      subject: `(${type} email switched off)`,
      status: "skipped",
      error: "This email's template is inactive",
    });
    return;
  }

  await logAlert({
    ...entry,
    subject: email.subject.slice(0, 255),
    body: email.html,
    ...(recipients.length
      ? { status: "pending", nextAttemptAt: now }
      : { status: "skipped", error: `No alert email addresses on this ${what}` }),
  });
};

const ofServer = (server: Server) => ({
  serverId: server.id,
  alertEmails: server.alertEmails,
  what: "server",
});

export const notifyNoData = async (
  server: Server,
  type: "down" | "reminder" | "recovery",
  silentSeconds: number,
  limitMinutes: number,
) => {
  const email = await renderEmail(
    `server_${type}`,
    noDataVariables(server, type, silentSeconds, limitMinutes),
  );
  await deliver(ofServer(server), type, null, email);
};

export const notifyRule = async (
  server: Server,
  rule: RuleKey,
  type: EmailType,
  context: AlertContext,
) => {
  const email = await renderEmail(
    `rule_${type}`,
    ruleVariables(server, rule, type, context),
    rule,
  );
  await deliver(ofServer(server), type, rule, email);
};

export const notifyMonitor = async (
  monitor: Monitor,
  type: "down" | "recovery",
  context: MonitorContext,
) => {
  const project = await findProjectById(monitor.projectId);
  if (!project) return;

  const email = await renderEmail(
    `monitor_${type}`,
    monitorVariables(monitor, project, context),
  );
  await deliver(
    { monitorId: monitor.id, alertEmails: monitor.alertEmails, what: "monitor" },
    type,
    null,
    email,
  );
};

export const notifyExpiry = async (
  monitor: Monitor,
  context: { what: string; expires: Date; days: number },
) => {
  const project = await findProjectById(monitor.projectId);
  if (!project) return;

  const email = await renderEmail(
    "monitor_expiry",
    expiryVariables(monitor, project, context),
  );
  await deliver(
    { monitorId: monitor.id, alertEmails: monitor.alertEmails, what: "monitor" },
    "alert",
    null,
    email,
  );
};
