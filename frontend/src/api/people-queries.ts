// Your list of people, and invitations to those with no account yet.

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { request, requestAll } from "./client";
import type { PageMeta, ProjectRole } from "./types";

export interface Person {
  pid: string;
  email: string;
  // Null until they sign up.
  name: string | null;
  status: "joined" | "invited" | "expired";
  addedAt: string;
}

export interface InviteResult {
  email: string;
  emailSent: boolean;
  // Given only when there is no mail server, to pass on by hand.
  link?: string;
}

export interface Invitation {
  pid: string;
  email: string;
  role: ProjectRole;
  invitedBy: string;
  expiresAt: string;
  expired: boolean;
}

const PEOPLE = ["people"] as const;
const INVITATIONS = ["invitations"] as const;

export const usePeople = (page: number) =>
  useQuery({
    queryKey: [...PEOPLE, page],
    queryFn: () =>
      request<PageMeta & { people: Person[] }>("GET", `/people?page=${page}`),
    placeholderData: keepPreviousData,
  });

export const useAllPeople = (enabled: boolean) =>
  useQuery({
    queryKey: [...PEOPLE, "all"],
    queryFn: () => requestAll<Person>("/people", "people"),
    enabled,
  });

// Anything that changes who is on the list or waiting to join.
export const useRefreshPeople = () => {
  const client = useQueryClient();

  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: PEOPLE }),
      client.invalidateQueries({ queryKey: INVITATIONS }),
    ]);
};

export const useAddPerson = () => {
  const refresh = useRefreshPeople();

  return useMutation({
    mutationFn: (input: { email: string }) =>
      request<{ invitation: InviteResult | null }>("POST", "/people", input),
    onSuccess: refresh,
  });
};

export const useInvitePerson = () => {
  const refresh = useRefreshPeople();

  return useMutation({
    mutationFn: (pid: string) =>
      request<{ invitation: InviteResult }>("POST", `/people/${pid}/invite`),
    onSuccess: refresh,
  });
};

export const useRemovePerson = () => {
  const refresh = useRefreshPeople();

  return useMutation({
    mutationFn: (pid: string) => request("DELETE", `/people/${pid}`),
    onSuccess: refresh,
  });
};

// `base` is "/projects/:pid" or "/servers/:pid".
export const useInvitations = (base: string, page: number, enabled: boolean) =>
  useQuery({
    queryKey: [...INVITATIONS, base, page],
    queryFn: () =>
      request<PageMeta & { invitations: Invitation[] }>(
        "GET",
        `${base}/invitations?page=${page}`,
      ),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useResendInvitation = (base: string) => {
  const refresh = useRefreshPeople();

  return useMutation({
    mutationFn: (pid: string) =>
      request<{ invitation: InviteResult }>("POST", `${base}/invitations/${pid}/resend`),
    onSuccess: refresh,
  });
};

export const useCancelInvitation = (base: string) => {
  const refresh = useRefreshPeople();

  return useMutation({
    mutationFn: (pid: string) => request("DELETE", `${base}/invitations/${pid}`),
    onSuccess: refresh,
  });
};
