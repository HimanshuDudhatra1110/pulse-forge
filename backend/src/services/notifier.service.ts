import type { Server } from "../models/server.model.js";
import { logAlert } from "../repositories/alert.repository.js";
import type { AlertContext, EmailType, RuleKey } from "./alerts/rules.js";
import { noDataVariables, ruleVariables } from "./email/variables.js";
import { renderEmail } from "./emailTemplate.service.js";
import { sendMail } from "./mail.service.js";

type LoggedType = "down" | "reminder" | "recovery" | "alert";

// Sends an alert email and records it, whether or not it could be sent.
const deliver = async (
  server: Server,
  type: LoggedType,
  rule: RuleKey | null,
  email: { subject: string; html: string } | null,
) => {
  const recipients = server.alertEmails;
  const entry = { serverId: server.id, type, rule, recipients, createdAt: new Date() };

  if (!email) {
    await logAlert({
      ...entry,
      subject: `(${type} email switched off)`,
      status: "skipped",
      error: "This email's template is inactive",
    });
    return;
  }

  const outcome = recipients.length
    ? await sendMail(recipients, email.subject, email.html)
    : { sent: false, error: "No alert email addresses on this server" };

  await logAlert({
    ...entry,
    subject: email.subject.slice(0, 255),
    status: outcome.sent ? "sent" : recipients.length ? "failed" : "skipped",
    error: outcome.error,
    body: email.html,
  });
};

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
  await deliver(server, type, null, email);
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
  await deliver(server, type, rule, email);
};
