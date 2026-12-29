import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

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

export const useTemplates = () =>
  useQuery({
    queryKey: keys.templates,
    queryFn: () => request<TemplateList>("GET", "/admin/email-templates"),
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
