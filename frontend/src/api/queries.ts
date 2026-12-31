import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { offerToSavePassword } from "@/lib/save-password";
import { ApiError, request, requestAll } from "./client";
import { type InviteResult, useRefreshPeople } from "./people-queries";
import type {
  Member,
  PageMeta,
  Project,
  ProjectRole,
  ProjectSummary,
  Session,
  User,
} from "./types";

// Someone with an account joins at once; anyone else is sent an invitation.
export type AddedMember = { invitation?: InviteResult };

export const keys = {
  me: ["me"] as const,
  projects: ["projects"] as const,
  project: (pid: string) => ["projects", pid] as const,
  projectPages: (page?: number) =>
    page ? (["projects", "page", page] as const) : (["projects", "page"] as const),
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
    mutationFn: (input: {
      name?: string;
      email: string;
      password: string;
      inviteToken?: string;
    }) =>
      // A new account may have to confirm its address before it is signed in.
      request<{ user: User | null; verify?: boolean }>("POST", `/auth/${path}`, input),
    onSuccess: ({ user }, { email, password }) => {
      client.setQueryData(keys.me, user);
      offerToSavePassword(email, password);
    },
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

export const useSessions = (page = 1) =>
  useQuery({
    queryKey: [...keys.sessions, page],
    queryFn: () =>
      request<PageMeta & { sessions: Session[] }>("GET", `/auth/sessions?page=${page}`),
    placeholderData: keepPreviousData,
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

export const useRevokeOtherSessions = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => request("DELETE", "/auth/sessions"),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.sessions }),
  });
};

// All of them, for the project switcher and pickers.
export const useProjects = () =>
  useQuery({
    queryKey: keys.projects,
    queryFn: () => requestAll<ProjectSummary>("/projects", "projects"),
  });

export const useProjectPage = (page: number) =>
  useQuery({
    queryKey: keys.projectPages(page),
    queryFn: () =>
      request<PageMeta & { projects: ProjectSummary[] }>("GET", `/projects?page=${page}`),
    placeholderData: keepPreviousData,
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
      client.invalidateQueries({ queryKey: keys.projectPages() });
      return client.invalidateQueries({ queryKey: keys.projects, exact: true });
    },
  });
};

export const useMembers = (pid: string, page = 1) =>
  useQuery({
    queryKey: [...keys.members(pid), page],
    queryFn: () =>
      request<PageMeta & { members: Member[] }>(
        "GET",
        `/projects/${pid}/members?page=${page}`,
      ),
    placeholderData: keepPreviousData,
  });

export const useAddMember = (pid: string) => {
  const client = useQueryClient();
  const refreshPeople = useRefreshPeople();

  return useMutation({
    mutationFn: (input: { email: string; role: ProjectRole }) =>
      request<AddedMember>("POST", `/projects/${pid}/members`, input),
    onSuccess: () => {
      refreshPeople();
      return client.invalidateQueries({ queryKey: keys.projects });
    },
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
      client.invalidateQueries({ queryKey: keys.projectPages() });
      return client.invalidateQueries({ queryKey: keys.projects, exact: true });
    },
  });
};

export const useChangePassword = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      request<{ message: string }>("POST", "/auth/password", data),
    // The other devices are gone from the list now.
    onSuccess: () => client.invalidateQueries({ queryKey: keys.sessions }),
  });
};

export const useAccountLink = (
  path: "forgot-password" | "resend-verification" | "reset-password" | "verify-email",
) =>
  useMutation({
    mutationFn: (input: { email?: string; token?: string; password?: string }) =>
      request<{ message: string }>("POST", `/auth/${path}`, input),
  });
