import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { request, requestAll } from "./client";
import { useRefreshPeople } from "./people-queries";
import type { AddedMember } from "./queries";
import type {
  AlertRow,
  AlertRule,
  Credentials,
  FileEventRow,
  LinkedProject,
  Metrics,
  Paged,
  ReportRow,
  RuleValues,
  ServerDetail,
  ServerMember,
  ServerRole,
  ServerSummary,
  SshLoginRow,
} from "./server-types";
import type { PageMeta, User } from "./types";

// Agents report once a minute, so this is as fresh as the data gets.
const LIVE = 30_000;

export const serverKeys = {
  all: ["servers"] as const,
  one: (pid: string) => ["servers", pid] as const,
  pages: (page?: number) =>
    page ? (["servers", "page", page] as const) : (["servers", "page"] as const),
  data: (pid: string, what: string, query = "") => ["servers", pid, what, query] as const,
  alerts: (query: string) => ["alerts", query] as const,
};

const toQuery = (values: Record<string, string | number | undefined>) =>
  new URLSearchParams(
    Object.entries(values).flatMap(([key, value]) =>
      value === undefined || value === "" ? [] : [[key, String(value)]],
    ),
  ).toString();

// All of them, for pickers.
export const useServers = () =>
  useQuery({
    queryKey: serverKeys.all,
    queryFn: () => requestAll<ServerSummary>("/servers", "servers"),
    refetchInterval: LIVE,
  });

export const useServerPage = (page: number) =>
  useQuery({
    queryKey: serverKeys.pages(page),
    queryFn: () =>
      request<PageMeta & { servers: ServerSummary[] }>("GET", `/servers?page=${page}`),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE,
  });

export const useServer = (pid: string) =>
  useQuery({
    queryKey: serverKeys.one(pid),
    queryFn: async () =>
      (await request<{ server: ServerDetail }>("GET", `/servers/${pid}`)).server,
    refetchInterval: LIVE,
  });

export interface ServerInput {
  name: string;
  hostname?: string;
  ipAddress?: string;
  description?: string;
  timezone?: string;
  status?: "active" | "disabled";
  alertEmails?: string[];
}

export const useCreateServer = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: ServerInput) =>
      request<{ server: ServerDetail; credentials: Credentials }>(
        "POST",
        "/servers",
        input,
      ),
    // The secret must not linger in the cache once the dialog closes.
    gcTime: 0,
    onSuccess: () => client.invalidateQueries({ queryKey: serverKeys.all }),
  });
};

export const useUpdateServer = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: Partial<ServerInput>) =>
      request("PATCH", `/servers/${pid}`, input),
    onSuccess: () => client.invalidateQueries({ queryKey: serverKeys.all }),
  });
};

export const useDeleteServer = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => request("DELETE", `/servers/${pid}`),
    onSuccess: () => {
      client.removeQueries({ queryKey: serverKeys.one(pid) });
      client.invalidateQueries({ queryKey: serverKeys.pages() });
      return client.invalidateQueries({ queryKey: serverKeys.all, exact: true });
    },
  });
};

export const useRotateCredentials = (pid: string) =>
  useMutation({
    mutationFn: async () =>
      (await request<{ credentials: Credentials }>("POST", `/servers/${pid}/credentials`))
        .credentials,
    gcTime: 0,
  });

export const useLinkProject = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (projectPid: string) =>
      request<{ projects: LinkedProject[] }>("POST", `/servers/${pid}/projects`, {
        projectPid,
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: serverKeys.one(pid) }),
  });
};

export const useUnlinkProject = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (projectPid: string) =>
      request("DELETE", `/servers/${pid}/projects/${projectPid}`),
    onSuccess: () => client.invalidateQueries({ queryKey: serverKeys.one(pid) }),
  });
};

export const useServerMembers = (pid: string, page: number) =>
  useQuery({
    queryKey: serverKeys.data(pid, "members", String(page)),
    queryFn: () =>
      request<PageMeta & { members: ServerMember[] }>(
        "GET",
        `/servers/${pid}/members?page=${page}`,
      ),
    placeholderData: keepPreviousData,
  });

export const useAddServerMember = (pid: string) => {
  const client = useQueryClient();
  const refreshPeople = useRefreshPeople();

  return useMutation({
    mutationFn: (input: { email: string; role: ServerRole }) =>
      request<AddedMember>("POST", `/servers/${pid}/members`, input),
    onSuccess: () => {
      refreshPeople();
      return client.invalidateQueries({ queryKey: serverKeys.all });
    },
  });
};

// Also used to leave a server, by passing your own pid.
export const useRemoveServerMember = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (userPid: string) =>
      request("DELETE", `/servers/${pid}/members/${userPid}`),
    onSuccess: (_, userPid) => {
      if (userPid !== client.getQueryData<User>(["me"])?.pid) {
        return client.invalidateQueries({ queryKey: serverKeys.all });
      }

      client.removeQueries({ queryKey: serverKeys.one(pid) });
      client.invalidateQueries({ queryKey: serverKeys.pages() });
      return client.invalidateQueries({ queryKey: serverKeys.all, exact: true });
    },
  });
};

export interface Range {
  from: string;
  to: string;
}

// Reads one kind of server data for a time range. The old result stays on
// screen while the next one loads.
const useServerData = <T>(
  pid: string,
  what: string,
  params: Record<string, string | number | undefined>,
) => {
  const query = toQuery(params);

  return useQuery({
    queryKey: serverKeys.data(pid, what, query),
    queryFn: () => request<T>("GET", `/servers/${pid}/${what}?${query}`),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE * 2,
  });
};

export const useMetrics = (pid: string, range: Range) =>
  useServerData<Metrics>(pid, "metrics", { ...range });

export const useReports = (pid: string, range: Range, flag: string, page: number) =>
  useServerData<Paged<ReportRow>>(pid, "reports", { ...range, flag, page });

export const useFileEvents = (
  pid: string,
  range: Range,
  filters: { kind: string; code: string; q: string; page: number },
) => useServerData<Paged<FileEventRow>>(pid, "file-events", { ...range, ...filters });

export const useSshLogins = (
  pid: string,
  range: Range,
  filters: { status: string; q: string; page: number },
) => useServerData<Paged<SshLoginRow>>(pid, "ssh-logins", { ...range, ...filters });

export const useReportPayload = (pid: string, reportPid: string | null) =>
  useQuery({
    queryKey: serverKeys.data(pid, "report", reportPid ?? ""),
    queryFn: async () =>
      (
        await request<{ payload: Record<string, unknown> }>(
          "GET",
          `/servers/${pid}/reports/${encodeURIComponent(reportPid ?? "")}`,
        )
      ).payload,
    enabled: reportPid !== null,
    staleTime: Number.POSITIVE_INFINITY,
  });

export const useAlertRules = (pid: string) =>
  useQuery({
    queryKey: serverKeys.data(pid, "alert-rules"),
    queryFn: async () =>
      (await request<{ rules: AlertRule[] }>("GET", `/servers/${pid}/alert-rules`)).rules,
  });

export const useSaveAlertRules = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (rules: Record<string, RuleValues>) =>
      request<{ rules: AlertRule[] }>("PUT", `/servers/${pid}/alert-rules`, { rules }),
    onSuccess: ({ rules }) =>
      client.setQueryData(serverKeys.data(pid, "alert-rules"), rules),
  });
};

export const useAlerts = (serverPid: string | undefined, page: number, perPage = 50) => {
  const query = toQuery({ serverPid, page, perPage });

  return useQuery({
    queryKey: serverKeys.alerts(query),
    queryFn: () => request<Paged<AlertRow>>("GET", `/alerts?${query}`),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE * 2,
  });
};

export const useAlert = (pid: string | null) =>
  useQuery({
    queryKey: serverKeys.alerts(`one:${pid}`),
    queryFn: async () =>
      (
        await request<{ alert: AlertRow & { body: string | null } }>(
          "GET",
          `/alerts/${pid}`,
        )
      ).alert,
    enabled: pid !== null,
  });
