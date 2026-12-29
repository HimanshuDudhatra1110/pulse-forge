import { z } from "zod";
import AppError from "../errors/AppError.js";
import type { EmailTemplate } from "../models/emailTemplate.model.js";
import {
  countTemplates,
  deleteTemplate,
  findTemplate,
  findTemplateByPid,
  insertTemplate,
  listTemplates,
  updateTemplate,
} from "../repositories/emailTemplate.repository.js";
import { duplicateKey } from "../utils/db-errors.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import { getRule, isRuleKey, type RuleKey, ruleKeys } from "./alerts/rules.js";
import {
  DEFAULT_TEMPLATES,
  defaultText,
  SHIPPED_RULE_TEMPLATES,
} from "./email/defaults.js";
import { EMAIL_EVENTS, isEmailEvent } from "./email/events.js";
import { checkTemplate, cleanHtml, fillBody, fillSubject } from "./email/render.js";
import { sampleVariables } from "./email/samples.js";
import { commonVariables, type Variables } from "./email/variables.js";

const slugFor = (event: string, rule: string) =>
  [event, rule].filter(Boolean).join("-").replaceAll("_", "-");

const addTemplate = async (
  event: string,
  rule: string,
  text: { name: string; subject: string; body: string },
  status: "active" | "inactive" = "active",
) => insertTemplate({ event, rule, slug: slugFor(event, rule), status, ...text });

// Fills the table on first start and adds any built-in email that is missing.
export const ensureTemplates = async () => {
  const firstTime = (await countTemplates()) === 0;

  for (const [event, text] of Object.entries(DEFAULT_TEMPLATES)) {
    if (!(await findTemplate(event, ""))) await addTemplate(event, "", text);
  }

  // Only once: an admin who deletes one does not get it back.
  if (firstTime) {
    for (const { event, rule, ...text } of SHIPPED_RULE_TEMPLATES) {
      await addTemplate(event, rule, text);
    }
  }
};

const compose = async (
  event: string,
  content: { subject: string; body: string },
  values: Variables,
  layout?: string,
) => {
  const all = { ...commonVariables(), ...values };
  const subject = fillSubject(event, content.subject, all);
  const body = fillBody(event, content.body, all);
  const frame =
    layout ??
    (await findTemplate("layout", ""))?.body ??
    DEFAULT_TEMPLATES.layout?.body ??
    "{{content}}";

  return {
    subject,
    html: fillBody("layout", frame, {
      ...commonVariables(),
      content: body,
      title: subject,
    }),
  };
};

// The one way to turn a template into an email. A rule's own template wins when
// it is active. Null means the email is switched off and must not be sent.
export const renderEmail = async (event: string, values: Variables, rule = "") => {
  const custom = rule ? await findTemplate(event, rule) : undefined;
  const template =
    custom?.status === "active" ? custom : ((await findTemplate(event, "")) ?? undefined);

  if (template && template.status !== "active") return null;

  const content = template ?? DEFAULT_TEMPLATES[event];
  return content ? compose(event, content, values) : null;
};

const toPublic = (template: EmailTemplate) => ({
  pid: template.pid,
  slug: template.slug,
  event: template.event,
  rule: template.rule,
  ruleLabel: isRuleKey(template.rule) ? getRule(template.rule).label : null,
  name: template.name,
  subject: template.subject,
  status: template.status,
  updatedAt: template.updatedAt,
});

const requireTemplate = async (pid: string) => {
  const template = await findTemplateByPid(pid);
  if (!template) throw new AppError(404, "NOT_FOUND", "Template not found");
  return template;
};

// The list is small and bounded, so it is cut into pages here.
export const getTemplates = async (page: Page) => {
  const all = await listTemplates();
  const { limit, offset } = toWindow(page);

  return {
    templates: all.slice(offset, offset + limit).map(toPublic),
    ...pageMeta(all.length, page),
  };
};

export const getEvents = () => ({
  events: Object.entries(EMAIL_EVENTS).map(([key, event]) => ({ key, ...event })),
  rules: ruleKeys
    .filter((key) => getRule(key).kind !== "nodata")
    .map((key) => ({ key, label: getRule(key).label })),
});

export const getTemplate = async (pid: string) => {
  const template = await requireTemplate(pid);
  return { ...toPublic(template), body: template.body };
};

// A rule's own version starts as a copy of the general template.
export const createRuleTemplate = async (event: string, rule: RuleKey, name: string) => {
  if (!EMAIL_EVENTS[event]?.perRule || getRule(rule).kind === "nodata") {
    throw new AppError(
      400,
      "BAD_REQUEST",
      "This email cannot have a version for that rule",
    );
  }

  const general = await findTemplate(event, "");
  const text = general ?? DEFAULT_TEMPLATES[event];
  if (!text) throw new AppError(400, "BAD_REQUEST", "Unknown email type");

  try {
    const pid = await addTemplate(event, rule, {
      name,
      subject: text.subject,
      body: text.body,
    });
    return getTemplate(pid);
  } catch (error) {
    if (duplicateKey(error)) {
      throw new AppError(409, "BAD_REQUEST", "That rule already has its own template");
    }
    throw error;
  }
};

const assertValid = (event: string, subject: string, body: string) => {
  const errors = checkTemplate(event, subject, body);
  if (errors.length) {
    // Same shape as any other failed validation.
    throw new z.ZodError(
      errors.map((e) => ({
        code: "custom",
        path: [e.field],
        message: e.message,
        input: undefined,
      })),
    );
  }
};

export const saveTemplate = async (
  pid: string,
  changes: { name: string; subject: string; body: string; status: "active" | "inactive" },
) => {
  const template = await requireTemplate(pid);
  const body = cleanHtml(template.event, changes.body);
  assertValid(template.event, changes.subject, body);

  await updateTemplate(template.id, {
    ...changes,
    body,
    // Switching the frame off would leave emails without one.
    status: template.event === "layout" ? "active" : changes.status,
  });
  return getTemplate(pid);
};

export const resetTemplate = async (pid: string) => {
  const template = await requireTemplate(pid);
  const text = defaultText(template.event, template.rule);
  if (!text) throw new AppError(400, "BAD_REQUEST", "This template has no default");

  await updateTemplate(template.id, { subject: text.subject, body: text.body });
  return getTemplate(pid);
};

export const removeTemplate = async (pid: string) => {
  const template = await requireTemplate(pid);
  if (!template.rule) {
    throw new AppError(400, "BAD_REQUEST", "General templates cannot be deleted");
  }
  await deleteTemplate(template.id);
};

// An unsaved template with example values, exactly as it would be sent.
export const previewTemplate = async (input: {
  event: string;
  rule: string;
  subject: string;
  body: string;
}) => {
  if (!isEmailEvent(input.event))
    throw new AppError(400, "BAD_REQUEST", "Unknown email type");

  const rule = isRuleKey(input.rule) ? input.rule : "";
  const body = cleanHtml(input.event, input.body);
  assertValid(input.event, input.subject, body);
  const values = sampleVariables(input.event, rule);

  if (input.event === "layout") {
    return compose(
      "test_email",
      DEFAULT_TEMPLATES.test_email as { subject: string; body: string },
      sampleVariables("test_email", ""),
      body,
    );
  }

  return compose(input.event, { subject: input.subject, body }, values);
};
