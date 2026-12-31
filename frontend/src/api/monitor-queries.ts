import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { request } from "./client";
import type { PageMeta } from "./types";

export type MonitorState = "pending" | "up" | "down";

export interface Monitor {
  pid: string;
  kind: "http" | "heartbeat";
  name: string;
  status: "active" | "paused";
  state: MonitorState;
  url: string | null;
  method: "GET" | "HEAD" | "POST";
  expectedStatus: number | null;
  keyword: string | null;
  timeoutMs: number;
  intervalSeconds: number;
  graceSeconds: number;
  failureThreshold: number;
  alertEmails: string[];
  expiryAlerts: boolean;
  expiryDays: number[];
  sslExpiresAt: string | null;
  domainExpiresAt: string | null;
  // Heartbeats only, and only for owners.
  pingUrl: string | null;
  lastCheckedAt: string | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  createdAt: string;
}

export interface MonitorDetail {
  monitor: Monitor;
  uptime: { day: number | null; week: number | null; month: number | null };
  response: { t: number; latencyMs: number | null; failed: number }[];
}

export interface Incident {
  pid: string;
  startedAt: string;
  resolvedAt: string | null;
  cause: string;
  acknowledgedAt: string | null;
  monitorPid: string;
  monitorName: string;
}

export interface StatusMonitor {
  pid: string;
  name: string;
  kind: Monitor["kind"];
  status: Monitor["status"];
  state: MonitorState;
  uptime: number | null;
  days: { date: string; uptime: number | null }[];
}

// Checks run every minute at most, so this keeps the screen current.
const LIVE = 15_000;

const keys = {
  project: (project: string) => ["monitoring", project] as const,
  list: (project: string, page: number) => ["monitoring", project, "list", page] as const,
  one: (project: string, pid: string) => ["monitoring", project, "one", pid] as const,
  incidents: (project: string, monitor: string, page: number) =>
    ["monitoring", project, "incidents", monitor, page] as const,
  status: (project: string) => ["monitoring", project, "status"] as const,
};

export const useMonitors = (project: string, page: number) =>
  useQuery({
    queryKey: keys.list(project, page),
    queryFn: () =>
      request<PageMeta & { monitors: Monitor[] }>(
        "GET",
        `/projects/${project}/monitors?page=${page}`,
      ),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE,
  });

export const useMonitor = (project: string, pid: string) =>
  useQuery({
    queryKey: keys.one(project, pid),
    queryFn: () => request<MonitorDetail>("GET", `/projects/${project}/monitors/${pid}`),
    refetchInterval: LIVE,
  });

export const useIncidents = (project: string, page: number, monitor = "") =>
  useQuery({
    queryKey: keys.incidents(project, monitor, page),
    queryFn: () =>
      request<PageMeta & { rows: Incident[] }>(
        "GET",
        `/projects/${project}/incidents?page=${page}${monitor && `&monitorPid=${monitor}`}`,
      ),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE,
  });

export const useStatusPage = (project: string) =>
  useQuery({
    queryKey: keys.status(project),
    queryFn: () =>
      request<{ monitors: StatusMonitor[] }>("GET", `/projects/${project}/status`),
    refetchInterval: LIVE,
  });

const useMonitorMutation = <Input, Output>(
  project: string,
  send: (input: Input) => Promise<Output>,
) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: send,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.project(project) }),
  });
};

export const useSaveMonitor = (project: string, pid?: string) =>
  useMonitorMutation(project, (values: Record<string, unknown>) =>
    request<{ monitor: Monitor }>(
      pid ? "PATCH" : "POST",
      `/projects/${project}/monitors${pid ? `/${pid}` : ""}`,
      values,
    ),
  );

export const useMonitorStatus = (project: string, pid: string) =>
  useMonitorMutation(project, (status: Monitor["status"]) =>
    request("PUT", `/projects/${project}/monitors/${pid}/status`, { status }),
  );

// Deleting leaves the page, so only the lists are refreshed.
export const useDeleteMonitor = (project: string, pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => request("DELETE", `/projects/${project}/monitors/${pid}`),
    onSuccess: () => {
      client.removeQueries({ queryKey: keys.one(project, pid) });
      return client.invalidateQueries({ queryKey: keys.project(project) });
    },
  });
};
