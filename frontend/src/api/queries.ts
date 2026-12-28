import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, request } from "./client";
import type {
  Member,
  Project,
  ProjectRole,
  ProjectSummary,
  Session,
  User,
} from "./types";

export const keys = {
  me: ["me"] as const,
  projects: ["projects"] as const,
  project: (pid: string) => ["projects", pid] as const,
  members: (pid: string) => ["projects", pid, "members"] as const,
  sessions: ["sessions"] as const,
};

// `null` means nobody is signed in.
export const useMe = () =>
  useQuery({
    queryKey: keys.me,
    queryFn: async () => {
      try {
        return (await request<{ user: User }>("GET", "/auth/me")).user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000,
  });

export const useSignIn = (path: "login" | "register") => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { name?: string; email: string; password: string }) =>
      request<{ user: User }>("POST", `/auth/${path}`, input),
    onSuccess: ({ user }) => client.setQueryData(keys.me, user),
  });
};

// Leaving on purpose reloads the app, so nothing about this account (cached
// data, or the page to return to) is left for whoever signs in next.
const leaveApp = () => window.location.assign("/login");

export const useLogout = () =>
  useMutation({
    mutationFn: () => request("POST", "/auth/logout"),
    onSuccess: leaveApp,
  });

export const useSessions = () =>
  useQuery({
    queryKey: keys.sessions,
    queryFn: async () =>
      (await request<{ sessions: Session[] }>("GET", "/auth/sessions")).sessions,
  });

export const useRevokeSession = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (session: Session) => request("DELETE", `/auth/sessions/${session.pid}`),
    onSuccess: (_, session) => {
      if (session.current) leaveApp();
      else client.invalidateQueries({ queryKey: keys.sessions });
    },
  });
};

export const useProjects = () =>
  useQuery({
    queryKey: keys.projects,
    queryFn: async () =>
      (await request<{ projects: ProjectSummary[] }>("GET", "/projects")).projects,
  });

export const useProject = (pid: string) =>
  useQuery({
    queryKey: keys.project(pid),
    queryFn: async () =>
      (await request<{ project: Project }>("GET", `/projects/${pid}`)).project,
  });

export const useCreateProject = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (name: string) =>
      request<{ project: Project }>("POST", "/projects", { name }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.projects }),
  });
};

export const useRenameProject = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => request("PATCH", `/projects/${pid}`, { name }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.projects }),
  });
};

export const useDeleteProject = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => request("DELETE", `/projects/${pid}`),
    onSuccess: () => {
      client.removeQueries({ queryKey: keys.project(pid) });
      return client.invalidateQueries({ queryKey: keys.projects, exact: true });
    },
  });
};

export const useMembers = (pid: string) =>
  useQuery({
    queryKey: keys.members(pid),
    queryFn: async () =>
      (await request<{ members: Member[] }>("GET", `/projects/${pid}/members`)).members,
  });

export const useAddMember = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { email: string; role: ProjectRole }) =>
      request("POST", `/projects/${pid}/members`, input),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.projects }),
  });
};

// Also used to leave a project, by passing your own pid.
export const useRemoveMember = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (userPid: string) =>
      request("DELETE", `/projects/${pid}/members/${userPid}`),
    onSuccess: (_, userPid) => {
      if (userPid !== client.getQueryData<User>(keys.me)?.pid) {
        return client.invalidateQueries({ queryKey: keys.projects });
      }

      client.removeQueries({ queryKey: keys.project(pid) });
      return client.invalidateQueries({ queryKey: keys.projects, exact: true });
    },
  });
};
