import { env } from "../../config/env.js";
import type { Monitor } from "../../models/monitor.model.js";
import type { Server } from "../../models/server.model.js";
import { escapeHtml, formatDuration, formatTime, plural } from "../../utils/format.js";
import {
  type AlertContext,
  alertWording,
  type EmailType,
  formatMinutes,
  formatValue,
  getRule,
  type RuleKey,
} from "../alerts/rules.js";

export type Variables = Record<string, string>;
export type EmailServer = Pick<
  Server,
  "pid" | "name" | "hostname" | "ipAddress" | "timezone" | "lastSeenAt" | "downSince"
>;

const siteUrl = () => env.CLIENT_URL.replace(/\/$/, "");

export const commonVariables = (): Variables => ({
  app_name: "PulseForge",
  app_url: siteUrl(),
});

const grey = (text: string) => ` <span style="color:#9ca3af;">${escapeHtml(text)}</span>`;
const row = (label: string, value: string) =>
  `<tr><td style="padding:6px 16px 6px 0;color:#6b7280;white-space:nowrap;">${escapeHtml(label)}</td><td style="padding:6px 0;">${value}</td></tr>`;
const table = (rows: string[]) =>
  `<table role="presentation" cellspacing="0" cellpadding="0" style="font-size:14px;margin:0 0 20px;">${rows.join("")}</table>`;

const serverVariables = (server: EmailServer): Variables => ({
  server: server.name,
  server_pid: server.pid,
  hostname: server.hostname ?? "",
  ip_address: server.ipAddress ?? "",
  link: `${siteUrl()}/servers/${server.pid}`,
  timezone: server.timezone,
});

const serverRows = (server: EmailServer) => [
  row("Server", escapeHtml(server.name) + grey(`(${server.pid})`)),
  ...(server.hostname ? [row("Hostname", escapeHtml(server.hostname))] : []),
];

export const noDataVariables = (
  server: EmailServer,
  type: "down" | "reminder" | "recovery",
  silentSeconds: number,
  limitMinutes: number,
): Variables => {
  const zone = server.timezone;
  const lastSeen = server.lastSeenAt ? formatTime(server.lastSeenAt, zone) : "Never";
  const downSince =
    type !== "recovery" && server.downSince ? formatTime(server.downSince, zone) : "";

  return {
    ...serverVariables(server),
    silent: silentSeconds > 0 ? formatDuration(silentSeconds) : "a short while",
    limit: formatMinutes(limitMinutes),
    last_seen: lastSeen,
    down_since: downSince,
    details: table([
      ...serverRows(server),
      ...(server.ipAddress ? [row("IP address", escapeHtml(server.ipAddress))] : []),
      row("Last data received", escapeHtml(lastSeen)),
      ...(downSince ? [row("Down since", escapeHtml(downSince))] : []),
      row("Time zone", escapeHtml(zone)),
    ]),
  };
};

const EVENT_WORDS: [RegExp, string][] = [
  [/^CREATE$/, "created"],
  [/^DELETE/, "deleted"],
  [/^(MODIFY|CLOSE_WRITE)$/, "modified"],
  [/^MOVED/, "moved"],
  [/^ATTRIB$/, "permissions changed"],
];

// inotify flags in plain words.
const eventWords = (events: string[]) => {
  const words = new Set(
    events
      .flatMap((event) => event.split(","))
      .flatMap((flag) =>
        EVENT_WORDS.filter(([p]) => p.test(flag)).map(([, word]) => word),
      ),
  );
  return words.size ? [...words].join(", ") : "changed";
};

const CELL = "padding:6px 12px 6px 0;border-bottom:1px solid #e5e7eb;";
const listTable = (rows: string) =>
  `<table role="presentation" cellspacing="0" cellpadding="0" style="font-size:13px;margin:0 0 20px;width:100%;border-top:1px solid #e5e7eb;">${rows}</table>`;
const more = (n: number, word: string, tab: string) =>
  `<p style="margin:-8px 0 20px;font-size:13px;color:#6b7280;">...and ${plural(n, `more ${word}`)}. See the ${tab} tab for the full list.</p>`;

const fileTable = (context: AlertContext, zone: string) => {
  if (!context.files?.length) return "";
  const rows = context.files
    .map(
      (file) =>
        `<tr><td style="${CELL}font-family:Consolas,Menlo,monospace;word-break:break-all;">${escapeHtml(file.path)}</td>` +
        `<td style="${CELL}white-space:nowrap;color:#374151;">${escapeHtml(eventWords(file.events))}</td>` +
        `<td style="${CELL}white-space:nowrap;color:#6b7280;">${escapeHtml(formatTime(file.time, zone))}</td></tr>`,
    )
    .join("");
  return (
    listTable(rows) +
    (context.truncated ? more(context.truncated, "file", "File changes") : "")
  );
};

const loginTable = (context: AlertContext, zone: string) => {
  if (!context.logins?.length) return "";
  const head = ["User", "From", "Method", "Time"]
    .map((label) => `<td style="${CELL}color:#6b7280;">${label}</td>`)
    .join("");
  const rows = context.logins
    .map(
      (login) =>
        `<tr><td style="${CELL}font-family:Consolas,Menlo,monospace;font-weight:600;">${escapeHtml(login.username)}</td>` +
        `<td style="${CELL}font-family:Consolas,Menlo,monospace;">${escapeHtml(login.sourceIp)}${login.sourcePort ? grey(`:${login.sourcePort}`) : ""}</td>` +
        `<td style="${CELL}color:#374151;">${escapeHtml(login.authMethod ?? "-")}</td>` +
        `<td style="${CELL}white-space:nowrap;color:#6b7280;">${escapeHtml(formatTime(login.loginAt, zone))}</td></tr>`,
    )
    .join("");
  return (
    listTable(`<tr>${head}</tr>${rows}`) +
    (context.truncated ? more(context.truncated, "login", "SSH logins") : "")
  );
};

export const ruleVariables = (
  server: EmailServer,
  key: RuleKey,
  type: EmailType,
  context: AlertContext,
): Variables => {
  const rule = getRule(key);
  const zone = server.timezone;
  const recovered = type === "recovery";
  const critical = !recovered && context.level === "critical";
  const boot = context.boot ? formatTime(context.boot, zone) : "";
  const { headline, lead } = alertWording(key, type, context, server.name, boot);

  let colour = recovered
    ? "#1f8a5b"
    : critical
      ? "#a61e1e"
      : type === "reminder"
        ? "#b7791f"
        : "#c0392b";
  let tag = recovered
    ? "Recovered"
    : critical
      ? type === "reminder"
        ? "Critical reminder"
        : "Critical alert"
      : type === "reminder"
        ? "Reminder"
        : "Server alert";
  if (key === "file_changes") [colour, tag] = ["#b7791f", "File changes"];
  if (key === "ssh_login") [colour, tag] = ["#c0392b", "SSH login"];

  const prefix = recovered
    ? "[Recovered]"
    : type === "reminder"
      ? critical
        ? "[Critical reminder]"
        : "[Reminder]"
      : critical
        ? "[Critical]"
        : "[Alert]";

  const value = context.value === undefined ? "" : formatValue(key, context.value);
  const threshold =
    context.threshold === undefined ? "" : formatValue(key, context.threshold);
  const since =
    context.since && rule.kind !== "event" ? formatTime(context.since, zone) : "";
  const lasted = context.lastedSeconds ? formatDuration(context.lastedSeconds) : "";
  const duration = context.duration === undefined ? "" : formatMinutes(context.duration);

  const rows = [...serverRows(server), row("Alert", escapeHtml(rule.label))];
  if (key === "file_changes") {
    rows.push(
      row(
        "Changed files",
        String(context.count ?? 0) + grey(`(${context.events ?? 0} change events)`),
      ),
    );
  }
  if (key === "ssh_login") rows.push(row("New logins", String(context.count ?? 0)));
  if (rule.kind === "threshold" && value && threshold) {
    rows.push(
      row(
        recovered ? "Latest average" : "Average",
        escapeHtml(value) + grey(`over ${duration}`),
      ),
    );
    rows.push(row("Your limit", escapeHtml(threshold)));
  }
  if (rule.kind === "levels" && value && threshold) {
    if (context.mount !== undefined)
      rows.push(row("Mount point", escapeHtml(context.mount)));
    rows.push(
      row(context.mount === undefined ? "Load (5 min)" : "Used", escapeHtml(value)),
    );
    if (context.cores !== undefined && context.load !== undefined) {
      rows.push(
        row(
          "Load / cores",
          String(Number(context.load.toFixed(2))) +
            grey(`on ${plural(context.cores, "core")}`),
        ),
      );
    }
    rows.push(row(critical ? "Critical limit" : "Warning limit", escapeHtml(threshold)));
  }
  if (since) rows.push(row("Problem since", escapeHtml(since)));
  if (recovered && lasted) rows.push(row("Lasted", escapeHtml(lasted)));
  if (type === "alert" && rule.kind !== "event" && context.repeat) {
    rows.push(
      row(
        "Reminders",
        `every ${escapeHtml(formatMinutes(context.repeat))} while the problem lasts`,
      ),
    );
  }
  rows.push(row("Time zone", escapeHtml(zone)));

  return {
    ...serverVariables(server),
    settings_link: `${siteUrl()}/servers/${server.pid}/alerts`,
    prefix,
    tag,
    colour,
    headline,
    lead,
    alert: rule.label,
    level: context.level ?? "",
    value,
    threshold,
    duration,
    mount: context.mount ?? "",
    count:
      context.count === undefined ? "" : plural(context.count, context.noun ?? "file"),
    boot,
    since,
    lasted,
    details: table(rows),
    files: fileTable(context, zone),
    logins: loginTable(context, zone),
  };
};

export type EmailMonitor = Pick<Monitor, "pid" | "name" | "kind" | "url">;

export interface MonitorContext {
  cause: string;
  since: Date;
  lastedSeconds?: number;
}

export const monitorVariables = (
  monitor: EmailMonitor,
  project: { pid: string; name: string },
  context: MonitorContext,
): Variables => {
  const kind = monitor.kind === "http" ? "API" : "Scheduled job";
  // Projects have no time zone of their own.
  const since = formatTime(context.since, "UTC");
  const lasted = context.lastedSeconds ? formatDuration(context.lastedSeconds) : "";

  return {
    ...commonVariables(),
    monitor: monitor.name,
    project: project.name,
    kind,
    url: monitor.url ?? "",
    cause: context.cause,
    since,
    lasted,
    link: `${siteUrl()}/projects/${project.pid}/monitors/${monitor.pid}`,
    details: table([
      row(kind, escapeHtml(monitor.name)),
      row("Project", escapeHtml(project.name)),
      ...(monitor.url ? [row("Address", escapeHtml(monitor.url))] : []),
      row("Reason", escapeHtml(context.cause)),
      row("Problem since", escapeHtml(`${since} (UTC)`)),
      ...(lasted ? [row("Lasted", escapeHtml(lasted))] : []),
    ]),
  };
};

export const inviteVariables = (
  inviter: string,
  target: string,
  link: string,
  days: number,
): Variables => ({
  ...commonVariables(),
  inviter,
  target,
  link,
  expires: plural(days, "day"),
});

export const accountVariables = (
  name: string,
  link: string,
  hours: number,
): Variables => ({
  ...commonVariables(),
  name,
  link,
  expires: hours === 1 ? "1 hour" : `${hours} hours`,
});

export const expiryVariables = (
  monitor: EmailMonitor,
  project: { pid: string; name: string },
  context: { what: string; expires: Date; days: number },
): Variables => ({
  ...commonVariables(),
  monitor: monitor.name,
  project: project.name,
  url: monitor.url ?? "",
  what: context.what,
  days: plural(context.days, "day"),
  expires: formatTime(context.expires, "UTC"),
  link: `${siteUrl()}/projects/${project.pid}/monitors/${monitor.pid}`,
  details: table([
    row("Monitor", escapeHtml(monitor.name)),
    row("Project", escapeHtml(project.name)),
    row("Address", escapeHtml(monitor.url ?? "")),
    row("Expires", escapeHtml(`${formatTime(context.expires, "UTC")} (UTC)`)),
  ]),
});
