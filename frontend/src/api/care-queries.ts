// Incident follow-up, maintenance windows and the dashboard.

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { request } from "./client";
import type { Incident } from "./monitor-queries";
import type { AlertRow, Health } from "./server-types";
import type { PageMeta } from "./types";

export interface IncidentDetail {
  incident: Incident & { acknowledgedBy: string | null };
  notes: { body: string; createdAt: string; author: string | null }[];
}

export interface MaintenanceWindow {
  pid: string;
  title: string;
  startsAt: string;
  endsAt: string;
}

export interface Dashboard {
  monitors: {
    total: number;
    up: number;
    down: number;
    pending: number;
    paused: number;
  };
  incidents: (Incident & { projectPid: string; projectName: string })[];
  servers: { pid: string; name: string; health: Health; lastSeenAt: string | null }[];
  alerts: AlertRow[];
}

export const useDashboard = () =>
  useQuery({
    queryKey: ["dashboard"],
    queryFn: () => request<Dashboard>("GET", "/dashboard"),
    refetchInterval: 30_000,
  });

export const useIncident = (project: string, pid: string) =>
  useQuery({
    queryKey: ["monitoring", project, "incident", pid],
    queryFn: () =>
      request<IncidentDetail>("GET", `/projects/${project}/incidents/${pid}`),
  });

// Acknowledging and adding a note both answer with the incident as it now is.
export const useIncidentAction = (project: string, pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (note: string | null) =>
      request<IncidentDetail>(
        "POST",
        `/projects/${project}/incidents/${pid}/${note === null ? "acknowledge" : "notes"}`,
        note === null ? undefined : { body: note },
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: ["monitoring", project] }),
  });
};

// `base` is "/projects/{pid}" or "/servers/{pid}".
export const useWindows = (base: string, page: number) =>
  useQuery({
    queryKey: ["maintenance", base, page],
    queryFn: () =>
      request<PageMeta & { rows: MaintenanceWindow[] }>(
        "GET",
        `${base}/maintenance?page=${page}`,
      ),
    placeholderData: keepPreviousData,
  });

const useWindowMutation = <Input>(
  base: string,
  send: (input: Input) => Promise<unknown>,
) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: send,
    onSuccess: () => client.invalidateQueries({ queryKey: ["maintenance", base] }),
  });
};

export const useAddWindow = (base: string) =>
  useWindowMutation(base, (values: Omit<MaintenanceWindow, "pid">) =>
    request("POST", `${base}/maintenance`, values),
  );

export const useRemoveWindow = (base: string) =>
  useWindowMutation(base, (pid: string) =>
    request("DELETE", `${base}/maintenance/${pid}`),
  );
