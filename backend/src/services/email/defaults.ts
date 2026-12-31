// The built-in wording. It is copied into the email_templates table, where the
// platform admin edits it; "Reset to default" copies it back.

export interface TemplateText {
  name: string;
  subject: string;
  body: string;
}

const tag = (colour: string, text: string) =>
  `<p style="margin:0 0 6px;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:${colour};">${text}</p>`;
const heading = (text: string) =>
  `<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#111827;">${text}</h1>`;
const paragraph = (text: string) => `<p style="margin:0 0 16px;">${text}</p>`;
const button = (href: string, label: string) =>
  `<p style="margin:0 0 20px;"><a href="${href}" style="display:inline-block;padding:10px 18px;background:#047857;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px;">${label}</a></p>`;

const noDataBody = (colour: string, label: string, title: string, lead: string) =>
  [
    tag(colour, label),
    heading(title),
    paragraph(lead),
    "<div>{{details}}</div>",
    button("{{link}}", "View server"),
  ].join("\n");

// The general wording carries both lists: the one that does not apply is empty.
const ruleBody = (...lists: ("files" | "logins")[]) =>
  [
    tag("{{colour}}", "{{tag}}"),
    heading("{{headline}}"),
    paragraph("{{lead}}"),
    "<div>{{details}}</div>",
    ...lists.map((list) => `<div>{{${list}}}</div>`),
    button("{{link}}", "View server"),
    '<p style="margin:20px 0 0;font-size:12px;color:#6b7280;">You can change or turn off this alert on the server\'s <a href="{{settings_link}}" style="color:#6b7280;">Alert settings</a> tab.</p>',
  ].join("\n");

const LAYOUT = `<!doctype html>
<html><head><title>{{title}}</title></head><body style="margin:0;padding:24px;background:#f4f5f7;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;">
<tr><td style="padding:20px 28px;border-bottom:1px solid #eef0f3;font-weight:600;font-size:15px;color:#374151;">{{app_name}}</td></tr>
<tr><td style="padding:28px;font-size:14px;line-height:1.6;">{{content}}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #eef0f3;font-size:12px;color:#9ca3af;">This is an automated message from {{app_name}}.</td></tr>
</table></td></tr></table>
</body></html>`;

const NO_DATA_LEAD =
  "We have not received any health data from this server for <strong>{{silent}}</strong> (limit: {{limit}}). The server may be down, or its agent may have stopped.";
const RULE_SUBJECT = "{{prefix}} {{headline}}";

export const DEFAULT_TEMPLATES: Record<string, TemplateText> = {
  layout: { name: "Email layout", subject: "", body: LAYOUT },
  test_email: {
    name: "Test email",
    subject: "{{app_name}} - test email",
    body: [
      paragraph(
        "This is a test email from <strong>{{app_name}}</strong>, requested by {{requested_by}} on {{time}}.",
      ),
      '<p style="margin:0;">If you can read this, alert emails will be delivered.</p>',
    ].join("\n"),
  },
  monitor_down: {
    name: "Monitor - down",
    subject: "[Down] {{monitor}} ({{project}})",
    body: [
      tag("#c0392b", "{{kind}} down"),
      heading("{{monitor}} is down"),
      paragraph("{{cause}}."),
      "<div>{{details}}</div>",
      button("{{link}}", "View monitor"),
    ].join("\n"),
  },
  monitor_recovery: {
    name: "Monitor - recovered",
    subject: "[Recovered] {{monitor}} ({{project}})",
    body: [
      tag("#1f8a5b", "Recovered"),
      heading("{{monitor}} is up again"),
      paragraph("It was down for {{lasted}}."),
      "<div>{{details}}</div>",
      button("{{link}}", "View monitor"),
    ].join("\n"),
  },
  monitor_expiry: {
    name: "Monitor - expiry warning",
    subject: "[Expiring] {{what}} of {{monitor}} runs out in {{days}}",
    body: [
      tag("#b7791f", "Expiry warning"),
      heading("{{what}} runs out in {{days}}"),
      paragraph("Renew it before {{expires}} (UTC) to keep {{monitor}} working."),
      "<div>{{details}}</div>",
      button("{{link}}", "View monitor"),
    ].join("\n"),
  },
  account_invite: {
    name: "Account - invitation",
    subject: "{{inviter}} invited you to {{app_name}}",
    body: [
      heading("You are invited"),
      paragraph("{{inviter}} invited you to {{target}}."),
      button("{{link}}", "Create your account"),
      paragraph(
        "The link works once, for {{expires}}. If you were not expecting this, ignore this email.",
      ),
    ].join("\n"),
  },
  account_verify: {
    name: "Account - confirm email",
    subject: "Confirm your {{app_name}} email address",
    body: [
      heading("Confirm your email"),
      paragraph("Hello {{name}}, confirm this address to start using {{app_name}}."),
      button("{{link}}", "Confirm email"),
      paragraph(
        "The link works once, for {{expires}}. If you did not ask for this, ignore this email.",
      ),
    ].join("\n"),
  },
  account_reset: {
    name: "Account - reset password",
    subject: "Reset your {{app_name}} password",
    body: [
      heading("Reset your password"),
      paragraph("Hello {{name}}, choose a new password for your account."),
      button("{{link}}", "Choose a new password"),
      paragraph(
        "The link works once, for {{expires}}. If you did not ask for this, ignore this email.",
      ),
    ].join("\n"),
  },
  server_down: {
    name: "No data - first alert",
    subject: "[Alert] No data from {{server}}",
    body: noDataBody(
      "#c0392b",
      "Server alert",
      "No data received from {{server}}",
      NO_DATA_LEAD,
    ),
  },
  server_reminder: {
    name: "No data - reminder",
    subject: "[Still down] No data from {{server}}",
    body: noDataBody(
      "#c0392b",
      "Server alert",
      "{{server}} is still not reporting",
      NO_DATA_LEAD,
    ),
  },
  server_recovery: {
    name: "No data - recovered",
    subject: "[Recovered] {{server}} is reporting again",
    body: noDataBody(
      "#1f8a5b",
      "Recovered",
      "{{server}} is reporting again",
      "Data from this server is arriving again after being silent for about <strong>{{silent}}</strong>.",
    ),
  },
  rule_alert: {
    name: "Alert rule - alert",
    subject: RULE_SUBJECT,
    body: ruleBody("files", "logins"),
  },
  rule_reminder: {
    name: "Alert rule - reminder",
    subject: RULE_SUBJECT,
    body: ruleBody("files", "logins"),
  },
  rule_recovery: {
    name: "Alert rule - recovered",
    subject: RULE_SUBJECT,
    body: ruleBody("files", "logins"),
  },
};

// Custom wording for one rule that ships with the application.
export const SHIPPED_RULE_TEMPLATES: (TemplateText & { event: string; rule: string })[] =
  [
    {
      event: "rule_alert",
      rule: "ssh_login",
      name: "SSH login - alert",
      subject: RULE_SUBJECT,
      body: ruleBody("logins"),
    },
  ];

export const defaultText = (event: string, rule: string): TemplateText | undefined =>
  rule
    ? (SHIPPED_RULE_TEMPLATES.find((t) => t.event === event && t.rule === rule) ??
      DEFAULT_TEMPLATES[event])
    : DEFAULT_TEMPLATES[event];
