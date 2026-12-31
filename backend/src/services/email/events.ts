// The emails there are, and the {{variables}} each one can use. "html"
// variables are ready-made tables, inserted as they are; everything else is
// escaped.

export interface Variable {
  description: string;
  html: boolean;
}

export interface EmailEvent {
  label: string;
  description: string;
  hasSubject: boolean;
  // Whether one alert rule can have its own version.
  perRule: boolean;
  required: string[];
  variables: Record<string, Variable>;
}

const plain = (description: string): Variable => ({ description, html: false });
const html = (description: string): Variable => ({ description, html: true });

const COMMON = {
  app_name: plain("Name of this application"),
  app_url: plain("Web address of this application"),
};

const SERVER = {
  server: plain("Server name"),
  server_pid: plain("Server ID"),
  hostname: plain("Hostname (empty when unknown)"),
  ip_address: plain("IP address (empty when unknown)"),
  link: plain("Address of the server's page"),
  timezone: plain("Time zone of the times in the email"),
  ...COMMON,
};

const NO_DATA = {
  ...SERVER,
  silent: plain('How long the server has been silent, e.g. "12 minutes"'),
  limit: plain("Silence allowed before the alert"),
  last_seen: plain("When data was last received"),
  down_since: plain("When the server was first seen as down"),
  details: html("Table: server, hostname, IP, last data, down since"),
};

const MONITOR = {
  monitor: plain("Monitor name"),
  project: plain("Project name"),
  kind: plain('"API" or "Scheduled job"'),
  url: plain("Address being checked (APIs only)"),
  cause: plain("What went wrong"),
  since: plain("When the problem started (UTC)"),
  lasted: plain("How long it lasted (recovery)"),
  link: plain("Address of the monitor's page"),
  details: html("Table with the facts of this outage"),
  ...COMMON,
};

const ACCOUNT = {
  name: plain("The person's name"),
  link: plain("The one-time link"),
  expires: plain('How long the link works, e.g. "1 hour"'),
  ...COMMON,
};

const RULE = {
  ...SERVER,
  settings_link: plain("Address of the server's Alert settings tab"),
  prefix: plain("[Alert], [Reminder], [Recovered], [Critical] or [Critical reminder]"),
  tag: plain('Small heading above the title, e.g. "Server alert"'),
  colour: plain("Colour that belongs to the tag"),
  headline: plain("Title written for the alert rule"),
  lead: plain("Sentence explaining what happened"),
  alert: plain('Name of the alert rule, e.g. "CPU usage"'),
  level: plain('"warning" or "critical" for disk and load'),
  value: plain('Measured value, e.g. "94%"'),
  threshold: plain("The limit that was crossed"),
  duration: plain("How long the problem had to last"),
  mount: plain("Disk mount point"),
  count: plain('Number of files or logins, e.g. "3 files"'),
  boot: plain("When the server restarted"),
  since: plain("When the problem started"),
  lasted: plain("How long the problem lasted (recovery)"),
  details: html("Table with the facts of this alert"),
  files: html("Table of changed files (file changes only)"),
  logins: html("Table of new SSH logins (SSH login only)"),
};

const event = (
  label: string,
  description: string,
  variables: Record<string, Variable>,
  options: Partial<EmailEvent> = {},
): EmailEvent => ({
  label,
  description,
  variables,
  hasSubject: true,
  perRule: false,
  required: [],
  ...options,
});

export const EMAIL_EVENTS: Record<string, EmailEvent> = {
  layout: event(
    "Email layout",
    "The header, footer and frame around every email. The rest goes where {{content}} is.",
    {
      content: html("The email text"),
      title: plain("The subject"),
      ...COMMON,
    },
    { hasSubject: false, required: ["content"] },
  ),
  test_email: event("Test email", 'Sent by "Send a test email".', {
    requested_by: plain("Who asked for the test"),
    time: plain("When it was asked for"),
    ...COMMON,
  }),
  server_down: event("No data - first alert", "A server stopped sending data.", NO_DATA),
  server_reminder: event("No data - reminder", "The server is still silent.", NO_DATA),
  server_recovery: event(
    "No data - recovered",
    "The silent server is reporting again.",
    NO_DATA,
  ),
  monitor_down: event(
    "Monitor - down",
    "An API check fails, or a scheduled job does not call in.",
    MONITOR,
  ),
  monitor_recovery: event("Monitor - recovered", "The monitor is up again.", MONITOR),
  monitor_expiry: event(
    "Monitor - expiry warning",
    "A certificate or domain is close to running out.",
    {
      monitor: plain("Monitor name"),
      project: plain("Project name"),
      url: plain("Address being checked"),
      what: plain('"SSL certificate" or "Domain"'),
      days: plain('Time left, e.g. "7 days"'),
      expires: plain("When it runs out (UTC)"),
      link: plain("Address of the monitor's page"),
      details: html("Table with the facts"),
      ...COMMON,
    },
  ),
  account_invite: event(
    "Account - invitation",
    "Sent to someone added by email who has no account yet.",
    {
      inviter: plain("Who sent the invitation"),
      target: plain('What they are invited to, e.g. "the project Shop"'),
      link: plain("The one-time link"),
      expires: plain('How long the link works, e.g. "7 days"'),
      ...COMMON,
    },
    { required: ["link"] },
  ),
  account_verify: event("Account - confirm email", "Sent to a new account.", ACCOUNT, {
    required: ["link"],
  }),
  account_reset: event(
    "Account - reset password",
    "Sent when someone forgot their password.",
    ACCOUNT,
    { required: ["link"] },
  ),
  rule_alert: event("Alert rule - alert", "First email when an alert rule fires.", RULE, {
    perRule: true,
  }),
  rule_reminder: event(
    "Alert rule - reminder",
    "Repeated while the problem lasts.",
    RULE,
    {
      perRule: true,
    },
  ),
  rule_recovery: event(
    "Alert rule - recovered",
    "The problem of an alert rule is over.",
    RULE,
    {
      perRule: true,
    },
  ),
};

export const isEmailEvent = (name: string) => Object.hasOwn(EMAIL_EVENTS, name);
