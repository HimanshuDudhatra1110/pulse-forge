import { env } from "../../config/env.js";
import { plural } from "../../utils/format.js";

// Every alert rule is defined here. The settings screen, its defaults, its
// validation and the email wording are all built from this list; the engine
// only has to know how to judge it.
//
// threshold  the average of a number over `duration` minutes reaches the limit
// condition  something has been true for `duration` minutes
// event      something happened once (a reboot); nothing to recover from
// nodata     the server stopped reporting (judged by the monitor job)
// batch      new events are collected into one email, at most every `repeat`
// levels     warning and critical limits, per disk or per server

export type RuleKind =
  "threshold" | "condition" | "event" | "nodata" | "batch" | "levels";
export type RuleField =
  "threshold" | "thresholdCrit" | "duration" | "repeat" | "repeatCrit" | "recovery";
export type EmailType = "alert" | "reminder" | "recovery";

export interface RuleDefaults {
  threshold?: number;
  thresholdCrit?: number;
  duration?: number;
  repeat?: number;
  repeatCrit?: number;
  recovery?: boolean;
}

type Wording = Partial<
  Record<EmailType | "alert_critical" | "reminder_critical", string>
> & {
  alert: string;
};

export interface Rule {
  label: string;
  group: "Resources" | "Services" | "Server";
  kind: RuleKind;
  summary: string;
  tip: string;
  unit?: string;
  min?: number;
  max?: number;
  labels?: Partial<Record<RuleField, string>>;
  defaults: RuleDefaults;
  headline: Wording;
  lead: Wording;
}

const percentRule = { unit: "%", min: 1, max: 100 } as const;
const levelLabels = {
  threshold: "Warning at",
  thresholdCrit: "Critical at",
  repeat: "Remind (warning)",
  repeatCrit: "Remind (critical)",
  duration: "In a row for",
};

export const RULES = {
  cpu_usage: {
    label: "CPU usage",
    group: "Resources",
    kind: "threshold",
    summary: "Processor busy time",
    tip: "The alert is sent when the average over the chosen minutes reaches the limit, so a short spike does not trigger it.",
    ...percentRule,
    defaults: { threshold: 90, duration: 5, repeat: 60, recovery: true },
    headline: {
      alert: "High CPU usage on {server}",
      reminder: "CPU usage is still high on {server}",
      recovery: "CPU usage is back to normal on {server}",
    },
    lead: {
      alert:
        "CPU usage averaged {value} over the last {duration}, at or above your limit of {threshold}.",
      recovery:
        "CPU usage averaged {value} over the last {duration}, below your limit of {threshold}.",
    },
  },
  cpu_iowait: {
    label: "CPU I/O wait",
    group: "Resources",
    kind: "threshold",
    summary: "Processor waiting for the disk",
    tip: "Time the processor sits idle only because it waits for the disk. A high value usually means a slow disk, heavy swapping or a backup job.",
    ...percentRule,
    defaults: { threshold: 30, duration: 10, repeat: 60, recovery: true },
    headline: {
      alert: "High disk wait (I/O wait) on {server}",
      reminder: "Disk wait (I/O wait) is still high on {server}",
      recovery: "Disk wait (I/O wait) is back to normal on {server}",
    },
    lead: {
      alert:
        "CPU I/O wait averaged {value} over the last {duration}, at or above your limit of {threshold}. The server is spending a lot of time waiting for its disk.",
      recovery:
        "CPU I/O wait averaged {value} over the last {duration}, below your limit of {threshold}.",
    },
  },
  load_avg: {
    label: "Load average",
    group: "Resources",
    kind: "levels",
    summary: "Tasks waiting for the processor, per core",
    tip: "The 5-minute load average divided by the number of cores. 1 per core means the cores are exactly full; above that tasks queue up.",
    unit: " per core",
    min: 0.1,
    max: 50,
    labels: levelLabels,
    defaults: {
      threshold: 2,
      thresholdCrit: 3,
      duration: 5,
      repeat: 60,
      repeatCrit: 15,
      recovery: true,
    },
    headline: {
      alert: "Heavy load on {server}",
      alert_critical: "CRITICAL: very heavy load on {server}",
      reminder: "Load is still heavy on {server}",
      reminder_critical: "CRITICAL: load is still very heavy on {server}",
      recovery: "Load is back to normal on {server}",
    },
    lead: {
      alert:
        "The 5-minute load average was {value} for the last {duration}, at or above your warning limit of {threshold}.",
      alert_critical:
        "The 5-minute load average was {value} for the last {duration}, at or above your critical limit of {threshold}. The server is badly overloaded.",
      recovery:
        "The 5-minute load average is now {value}, below your warning limit of {threshold}.",
    },
  },
  memory_used: {
    label: "Memory used",
    group: "Resources",
    kind: "threshold",
    summary: "RAM in use",
    tip: "Memory in use, not counting cache the system can release. Near 100% the server swaps and Linux may kill programs.",
    ...percentRule,
    defaults: { threshold: 90, duration: 5, repeat: 60, recovery: true },
    headline: {
      alert: "Memory almost full on {server}",
      reminder: "Memory is still almost full on {server}",
      recovery: "Memory usage is back to normal on {server}",
    },
    lead: {
      alert:
        "Memory usage averaged {value} over the last {duration}, at or above your limit of {threshold}.",
      recovery:
        "Memory usage averaged {value} over the last {duration}, below your limit of {threshold}.",
    },
  },
  swap_used: {
    label: "Swap used",
    group: "Resources",
    kind: "threshold",
    summary: "Swap space in use (only servers that have swap)",
    tip: "A little swap is normal; when it keeps filling up the server is short of memory and becomes very slow.",
    ...percentRule,
    defaults: { threshold: 50, duration: 10, repeat: 60, recovery: true },
    headline: {
      alert: "Swap is filling up on {server}",
      reminder: "Swap is still filling up on {server}",
      recovery: "Swap usage is back to normal on {server}",
    },
    lead: {
      alert:
        "Swap usage averaged {value} over the last {duration}, at or above your limit of {threshold}. The server is probably running short of memory.",
      recovery:
        "Swap usage averaged {value} over the last {duration}, below your limit of {threshold}.",
    },
  },
  disk_used: {
    label: "Disk used",
    group: "Resources",
    kind: "levels",
    summary: "Space used on each disk, warning and critical",
    tip: "Checked for every disk separately. A full disk stops databases, logs and uploads from working.",
    ...percentRule,
    labels: levelLabels,
    defaults: {
      threshold: 85,
      thresholdCrit: 95,
      duration: 2,
      repeat: 360,
      repeatCrit: 60,
      recovery: true,
    },
    headline: {
      alert: "Disk {mount} is almost full on {server}",
      alert_critical: "CRITICAL: disk {mount} is nearly out of space on {server}",
      reminder: "Disk {mount} is still almost full on {server}",
      reminder_critical:
        "CRITICAL: disk {mount} is still nearly out of space on {server}",
      recovery: "Disk {mount} has enough space again on {server}",
    },
    lead: {
      alert:
        "The disk mounted at {mount} is {value} full, at or above your warning limit of {threshold}.",
      alert_critical:
        "The disk mounted at {mount} is {value} full, at or above your critical limit of {threshold}. Free up space soon, or services may stop.",
      recovery:
        "The disk mounted at {mount} is now {value} full, below your warning limit of {threshold}.",
    },
  },
  mysql_conn: {
    label: "MySQL connections",
    group: "Services",
    kind: "threshold",
    summary: "Share of the MySQL connection limit in use",
    tip: 'At 100% MySQL refuses new connections ("Too many connections"). Only servers that report MySQL statistics are checked.',
    ...percentRule,
    defaults: { threshold: 80, duration: 5, repeat: 60, recovery: true },
    headline: {
      alert: "MySQL is near its connection limit on {server}",
      reminder: "MySQL is still near its connection limit on {server}",
      recovery: "MySQL connections are back to normal on {server}",
    },
    lead: {
      alert:
        "MySQL connections averaged {value} of the allowed maximum over the last {duration}, at or above your limit of {threshold}.",
      recovery:
        "MySQL connections averaged {value} of the allowed maximum over the last {duration}, below your limit of {threshold}.",
    },
  },
  mysql_down: {
    label: "MySQL not responding",
    group: "Services",
    kind: "condition",
    summary: "MySQL statistics disappeared",
    tip: "Sent when the agent used to report MySQL statistics but cannot read them any more. Servers that never reported MySQL are ignored.",
    defaults: { duration: 3, repeat: 60, recovery: true },
    headline: {
      alert: "MySQL is not responding on {server}",
      reminder: "MySQL is still not responding on {server}",
      recovery: "MySQL is responding again on {server}",
    },
    lead: {
      alert:
        "The agent could not read MySQL statistics for the last {duration}, although it did before. MySQL may have stopped or crashed.",
      recovery: "MySQL statistics are arriving again, so MySQL is responding.",
    },
  },
  no_data: {
    label: "No data from server",
    group: "Server",
    kind: "nodata",
    summary: "The server stopped reporting",
    tip: "The most important alert: the server is down or unreachable, or its agent stopped. The status shown in the panel does not depend on this switch.",
    labels: { duration: "No data for at least", repeat: "Remind every" },
    defaults: { duration: env.OFFLINE_MINUTES, repeat: 60, recovery: true },
    // Its emails have their own templates.
    headline: { alert: "No data from {server}" },
    lead: { alert: "" },
  },
  reboot: {
    label: "Server rebooted",
    group: "Server",
    kind: "event",
    summary: "Server restarted",
    tip: "Sent once when the uptime counter starts again from zero. No reminder and no recovery email.",
    defaults: {},
    headline: { alert: "{server} was rebooted" },
    lead: {
      alert:
        "The server restarted at about {boot}. Its uptime counter was reset, so the system was rebooted or crashed and came back.",
    },
  },
  watcher_stopped: {
    label: "File watcher stopped",
    group: "Server",
    kind: "condition",
    summary: "File change detection is off",
    tip: "While the watcher is stopped, unwanted edits or an intrusion would go unnoticed.",
    defaults: { duration: 2, repeat: 60, recovery: true },
    headline: {
      alert: "File watcher stopped on {server}",
      reminder: "File watcher is still stopped on {server}",
      recovery: "File watcher is running again on {server}",
    },
    lead: {
      alert:
        "The agent reports that its file watcher has not been running for the last {duration}. File changes on this server are not being detected.",
      recovery: "The agent reports that its file watcher is running again.",
    },
  },
  file_changes: {
    label: "File changes",
    group: "Server",
    kind: "batch",
    summary: "Email with the list of changed files",
    tip: "Changes within the chosen minutes are collected into one email, so a deployment does not flood you. They are recorded either way.",
    labels: { repeat: "At most one email every" },
    defaults: { repeat: 5 },
    headline: { alert: "{count} changed on {server}" },
    lead: {
      alert:
        "The file monitor detected changes on this server. Files are listed below, newest first.",
    },
  },
  ssh_login: {
    label: "SSH login",
    group: "Server",
    kind: "batch",
    summary: "Email when someone connects to the server over SSH",
    tip: "Only accepted logins are emailed. Failed attempts are recorded but never emailed, because internet bots try constantly.",
    labels: { repeat: "At most one email every" },
    defaults: { repeat: 1 },
    headline: { alert: "SSH login on {server}" },
    lead: {
      alert:
        "Someone connected to this server over SSH. The connections are listed below, newest first. If you do not recognise a user or an IP address, act on it now.",
    },
  },
} satisfies Record<string, Rule>;

export type RuleKey = keyof typeof RULES;

export const ruleKeys = Object.keys(RULES) as RuleKey[];
export const isRuleKey = (key: string): key is RuleKey => Object.hasOwn(RULES, key);
export const getRule = (key: RuleKey): Rule => RULES[key];

export const DURATION_MIN = 1;
export const DURATION_MAX = 60;
export const REPEAT_MAX = 10_080; // one week

const FIELDS: Record<RuleKind, RuleField[]> = {
  threshold: ["threshold", "duration", "repeat", "recovery"],
  levels: ["threshold", "thresholdCrit", "duration", "repeat", "repeatCrit", "recovery"],
  condition: ["duration", "repeat", "recovery"],
  nodata: ["duration", "repeat", "recovery"],
  batch: ["repeat"],
  event: [],
};

export const ruleFields = (key: RuleKey) => FIELDS[getRule(key).kind];

export interface ResolvedRule {
  enabled: boolean;
  threshold: number;
  thresholdCrit: number;
  duration: number;
  repeat: number;
  repeatCrit: number;
  recovery: boolean;
}

export type StoredChoices = {
  [K in keyof ResolvedRule]?: ResolvedRule[K] | null;
};

// The server's own choices where set, the defaults elsewhere. Alerts are
// opt-in: every rule is off until switched on.
export const resolveRule = (key: RuleKey, stored?: StoredChoices): ResolvedRule => {
  const d = getRule(key).defaults;
  return {
    enabled: stored?.enabled ?? false,
    threshold: stored?.threshold ?? d.threshold ?? 0,
    thresholdCrit: stored?.thresholdCrit ?? d.thresholdCrit ?? 0,
    duration: stored?.duration ?? d.duration ?? 0,
    repeat: stored?.repeat ?? d.repeat ?? 0,
    repeatCrit: stored?.repeatCrit ?? d.repeatCrit ?? 0,
    recovery: stored?.recovery ?? d.recovery ?? false,
  };
};

export const formatValue = (key: RuleKey, value: number) =>
  `${Number(value.toFixed(1))}${getRule(key).unit ?? ""}`;

export const formatMinutes = (minutes: number) => plural(minutes, "minute");

export interface AlertContext {
  value?: number;
  threshold?: number;
  duration?: number;
  repeat?: number;
  level?: "warning" | "critical";
  mount?: string;
  cores?: number;
  load?: number;
  boot?: Date;
  since?: Date | null;
  lastedSeconds?: number;
  count?: number;
  noun?: "file" | "login";
  events?: number;
  files?: { path: string; events: string[]; time: Date }[];
  logins?: {
    username: string;
    sourceIp: string;
    sourcePort: number;
    authMethod: string | null;
    loginAt: Date;
  }[];
  truncated?: number;
}

// Title and first sentence of an alert email.
export const alertWording = (
  key: RuleKey,
  type: EmailType,
  context: AlertContext,
  serverName: string,
  bootTime: string,
) => {
  const rule = getRule(key);
  const critical =
    context.level === "critical" && type !== "recovery" ? `${type}_critical` : "";
  const pick = (wording: Wording) =>
    wording[critical as keyof Wording] ?? wording[type] ?? wording.alert;

  const values: Record<string, string> = {
    server: serverName,
    mount: context.mount ?? "",
    value: context.value === undefined ? "" : formatValue(key, context.value),
    threshold: context.threshold === undefined ? "" : formatValue(key, context.threshold),
    duration: context.duration === undefined ? "" : formatMinutes(context.duration),
    boot: bootTime,
    count:
      context.count === undefined ? "" : plural(context.count, context.noun ?? "file"),
  };
  const fill = (text: string) =>
    text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");

  return { headline: fill(pick(rule.headline)), lead: fill(pick(rule.lead)) };
};
