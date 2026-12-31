import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { request } from "./client";

export interface TemplateSummary {
  pid: string;
  slug: string;
  event: string;
  rule: string;
  ruleLabel: string | null;
  name: string;
  subject: string;
  status: "active" | "inactive";
  updatedAt: string;
}

export interface Template extends TemplateSummary {
  body: string;
}

export interface EmailEvent {
  key: string;
  label: string;
  description: string;
  hasSubject: boolean;
  perRule: boolean;
  required: string[];
  variables: Record<string, { description: string; html: boolean }>;
}

export interface TemplateList {
  templates: TemplateSummary[];
  events: EmailEvent[];
  rules: { key: string; label: string }[];
  total: number;
  page: number;
  perPage: number;
  pages: number;
}

export interface Draft {
  event: string;
  rule: string;
  subject: string;
  body: string;
}

export interface MailSettings {
  configured: boolean;
  host: string | null;
  port: number;
  security: string;
  username: string | null;
  fromAddress: string;
  fromName: string;
}

export interface Delivery {
  sent: boolean;
  error: string | null;
  to: string;
}

const keys = {
  templates: ["admin", "templates"] as const,
  template: (pid: string) => ["admin", "templates", pid] as const,
  mail: ["admin", "mail"] as const,
};

export const useTemplates = (page = 1) =>
  useQuery({
    queryKey: [...keys.templates, "list", page],
    queryFn: () => request<TemplateList>("GET", `/admin/email-templates?page=${page}`),
    placeholderData: keepPreviousData,
  });

export const useTemplate = (pid: string) =>
  useQuery({
    queryKey: keys.template(pid),
    queryFn: async () =>
      (await request<{ template: Template }>("GET", `/admin/email-templates/${pid}`))
        .template,
    // The editor holds unsaved text; a background reload must not replace it.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });

export const useCreateTemplate = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: { event: string; rule: string; name: string }) =>
      request<{ template: Template }>("POST", "/admin/email-templates", input),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.templates, exact: true }),
  });
};

export type TemplateChanges = Pick<Template, "name" | "subject" | "body" | "status">;

export const useSaveTemplate = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (changes: TemplateChanges) =>
      request<{ template: Template }>("PATCH", `/admin/email-templates/${pid}`, changes),
    onSuccess: ({ template }) => {
      client.setQueryData(keys.template(pid), template);
      return client.invalidateQueries({ queryKey: keys.templates, exact: true });
    },
  });
};

export const useResetTemplate = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () =>
      request<{ template: Template }>("POST", `/admin/email-templates/${pid}/reset`),
    onSuccess: ({ template }) => client.setQueryData(keys.template(pid), template),
  });
};

export const useDeleteTemplate = (pid: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => request("DELETE", `/admin/email-templates/${pid}`),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.templates, exact: true }),
  });
};

export const usePreviewTemplate = () =>
  useMutation({
    mutationFn: (draft: Draft) =>
      request<{ subject: string; html: string }>(
        "POST",
        "/admin/email-templates/preview",
        draft,
      ),
  });

export const useTestTemplate = () =>
  useMutation({
    mutationFn: (draft: Draft) =>
      request<Delivery>("POST", "/admin/email-templates/test", draft),
  });

export const useMailSettings = () =>
  useQuery({
    queryKey: keys.mail,
    queryFn: async () =>
      (await request<{ settings: MailSettings }>("GET", "/admin/email")).settings,
  });

export const useTestEmail = () =>
  useMutation({ mutationFn: () => request<Delivery>("POST", "/admin/email/test") });

export interface AccountRow {
  pid: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  status: "active" | "disabled";
  createdAt: string;
  projectCount: number;
}

export interface AccountAccess {
  pid: string;
  name: string;
  role: "owner" | "member";
}

export interface AccountDetail {
  user: Omit<AccountRow, "projectCount">;
  projects: AccountAccess[];
  servers: AccountAccess[];
}

export interface UserPage {
  rows: AccountRow[];
  total: number;
  page: number;
  perPage: number;
  pages: number;
}

export const useUsers = (search: string, page: number) =>
  useQuery({
    queryKey: ["admin", "users", "list", search, page],
    queryFn: () =>
      request<UserPage>(
        "GET",
        `/admin/users?${new URLSearchParams({ search, page: String(page) })}`,
      ),
    placeholderData: keepPreviousData,
  });

export const useUser = (userPid: string) =>
  useQuery({
    queryKey: ["admin", "users", "one", userPid],
    queryFn: () => request<AccountDetail>("GET", `/admin/users/${userPid}`),
  });

// Projects and servers are called "kind" here: both are given out the same way.
export type AccessKind = "projects" | "servers";

export const useAllOf = (kind: AccessKind) =>
  useQuery({
    queryKey: ["admin", "all", kind],
    // They can be made or renamed by anyone at any time.
    staleTime: 0,
    queryFn: async () =>
      (
        await request<Record<AccessKind, { pid: string; name: string }[]>>(
          "GET",
          `/admin/${kind}`,
        )
      )[kind],
  });

// Anything that changes accounts refreshes the lists that show them.
const useAccountMutation = <Input, Output>(send: (input: Input) => Promise<Output>) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: send,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      // The admin's own projects and member lists may have changed too.
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["servers"] });
    },
  });
};

export const useCreateUser = () =>
  useAccountMutation(
    (data: { name: string; email: string; password: string; role: string }) =>
      request<AccountDetail>("POST", "/admin/users", data),
  );

export const useEditUser = (userPid: string) =>
  useAccountMutation((changes: { name?: string; role?: string; status?: string }) =>
    request<AccountDetail>("PATCH", `/admin/users/${userPid}`, changes),
  );

export const useSetPassword = (userPid: string) =>
  useAccountMutation((password: string) =>
    request<{ message: string }>("POST", `/admin/users/${userPid}/password`, {
      password,
    }),
  );

export const useAddUserAccess = (userPid: string, kind: AccessKind) =>
  useAccountMutation(({ pid, role }: { pid: string; role: string }) =>
    request<AccountDetail>("POST", `/admin/users/${userPid}/${kind}`, {
      [kind === "projects" ? "projectPid" : "serverPid"]: pid,
      role,
    }),
  );

export const useRemoveUserAccess = (userPid: string, kind: AccessKind) =>
  useAccountMutation((pid: string) =>
    request<AccountDetail>("DELETE", `/admin/users/${userPid}/${kind}/${pid}`),
  );
