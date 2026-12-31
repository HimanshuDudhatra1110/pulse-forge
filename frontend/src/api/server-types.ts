import type { ProjectRole } from "./types";

export type ServerRole = ProjectRole;
export type Health = "online" | "offline" | "pending" | "disabled";

export interface ServerBase {
  pid: string;
  name: string;
  role: ServerRole;
  hostname: string | null;
  ipAddress: string | null;
  description: string | null;
  status: "active" | "disabled";
  timezone: string;
  alertEmails: string[];
  health: Health;
  lastSeenAt: string | null;
  agentHostname: string | null;
  os: string | null;
  kernel: string | null;
  cpuCores: number | null;
  uptimeSeconds: number | null;
  cpu: number | null;
  mem: number | null;
  disk: number | null;
  createdAt: string;
}

export interface ServerSummary extends ServerBase {
  openAlerts: number;
  fileChanges: number;
  trend: { cpu: (number | null)[]; mem: (number | null)[] };
}

export interface LinkedProject {
  pid: string;
  name: string;
}

export interface ServerDetail extends ServerBase {
  endpoint: string;
  projects: LinkedProject[];
  openAlerts: number;
  latest: { pid: string; collectedAt: string; payload: Record<string, unknown> } | null;
}

export interface Credentials {
  serverId: string;
  endpoint: string;
  apiToken: string;
  appSecret: string;
}

export interface MetricPoint {
  t: number;
  cpu: number | null;
  iowait: number | null;
  mem: number | null;
  swap: number | null;
  load1: number | null;
  load5: number | null;
  load15: number | null;
  disk: number | null;
  rx: number | null;
  tx: number | null;
  mysqlConnected: number | null;
  mysqlRunning: number | null;
  apacheBusy: number | null;
  apacheIdle: number | null;
  apacheRequests: number | null;
}

export interface Metrics {
  bucketSeconds: number;
  points: MetricPoint[];
  summary: {
    reports: number;
    expected: number;
    coverage: number;
    cpuAverage: number | null;
    cpuPeak: number | null;
    memAverage: number | null;
    memPeak: number | null;
    diskPeak: number | null;
    loadAverage: number | null;
    loadPeak: number | null;
    fileEvents: number;
    reportsWithFailures: number;
  };
}

export interface Paged<T> {
  rows: T[];
  total: number;
  page: number;
  perPage: number;
  pages: number;
}

export interface ReportRow {
  pid: string;
  collectedAt: string;
  cpuUsage: number | null;
  memUsedPct: number | null;
  diskMaxPct: number | null;
  diskMaxMount: string | null;
  load1: number | null;
  mysqlConnPct: number | null;
  apacheReqPerMin: number | null;
  failedServices: string | null;
  fileEventCount: number;
  sshLoginCount: number;
}

export interface FileEventRow {
  eventAt: string;
  event: string;
  path: string;
  codeLike: boolean;
  monitorMode: string | null;
}

export interface SshLoginRow {
  loginAt: string;
  username: string;
  sourceIp: string;
  sourcePort: number;
  authMethod: string | null;
  status: string;
}

export interface ServerMember {
  pid: string;
  name: string;
  email: string;
  role: ServerRole;
  joinedAt: string;
}

export type RuleField =
  "threshold" | "thresholdCrit" | "duration" | "repeat" | "repeatCrit" | "recovery";

export interface RuleValues {
  enabled?: boolean | null;
  threshold?: number | null;
  thresholdCrit?: number | null;
  duration?: number | null;
  repeat?: number | null;
  repeatCrit?: number | null;
  recovery?: boolean | null;
}

export interface AlertRule {
  key: string;
  label: string;
  group: "Resources" | "Services" | "Server";
  kind: "threshold" | "condition" | "event" | "nodata" | "batch" | "levels";
  summary: string;
  tip: string;
  unit?: string;
  min?: number;
  max?: number;
  labels?: Partial<Record<RuleField, string>>;
  fields: RuleField[];
  defaults: Required<{ [K in keyof RuleValues]: NonNullable<RuleValues[K]> }>;
  choices: RuleValues;
}

export interface AlertRow {
  pid: string;
  type: "down" | "reminder" | "recovery" | "alert";
  rule: string | null;
  subject: string;
  status: "pending" | "sent" | "failed" | "skipped";
  error: string | null;
  recipients: string[];
  createdAt: string;
  // One of the two is set.
  serverPid: string | null;
  monitorPid: string | null;
  projectPid: string | null;
  sourceName: string;
}
