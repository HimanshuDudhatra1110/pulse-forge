import sanitizeHtml from "sanitize-html";

import { escapeHtml } from "../../utils/format.js";
import { EMAIL_EVENTS } from "./events.js";
import type { Variables } from "./variables.js";

const VARIABLE = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi;

// Only names of our own: {{constructor}} must not find an object's built-ins.
const own = <T>(record: Record<string, T> | undefined, name: string) =>
  record && Object.hasOwn(record, name) ? record[name] : undefined;

// Replaces {{name}}. Unknown or missing variables become empty.
const fill = (event: string, text: string, values: Variables, asHtml: boolean) =>
  text.replace(VARIABLE, (_, raw: string) => {
    const name = raw.toLowerCase();
    const value = own(values, name) ?? "";
    if (!asHtml) return value.replace(/[\r\n]+/g, " ");
    return own(EMAIL_EVENTS[event]?.variables, name)?.html ? value : escapeHtml(value);
  });

export const fillSubject = (event: string, subject: string, values: Variables) => {
  // A subject is one line of text; the ready-made tables would show as tags.
  const textOnly = Object.fromEntries(
    Object.entries(values).filter(
      ([name]) => !own(EMAIL_EVENTS[event]?.variables, name)?.html,
    ),
  );
  return fill(event, subject, textOnly, false).trim();
};

export const fillBody = (event: string, body: string, values: Variables) =>
  fill(event, body, values, true);

// Strips anything that could run or submit, keeping the inline styles emails need.
export const cleanHtml = (event: string, input: string) => {
  const source = input
    .replace(/\r\n?/g, "\n")
    // Browsers and editors encode {{link}} or prefix it with http:// in links.
    .replace(/%7B%7B/gi, "{{")
    .replace(/%7D%7D/gi, "}}")
    .replace(/(href|src)="(?:https?:)?\/\/(\{\{\s*[a-z0-9_]+\s*\}\})"/gi, '$1="$2"');

  const cleaned = sanitizeHtml(source, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      "html",
      "head",
      "title",
      "body",
      "img",
      "h1",
      "h2",
      "center",
    ],
    allowedAttributes: {
      "*": [
        "style",
        "align",
        "valign",
        "width",
        "height",
        "cellpadding",
        "cellspacing",
        "border",
        "role",
        "bgcolor",
        "class",
        "lang",
        "dir",
        "colspan",
        "rowspan",
      ],
      a: ["href", "target", "rel", "style"],
      img: ["src", "alt", "width", "height", "style"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    parseStyleAttributes: false,
  }).trim();

  return event === "layout" ? `<!doctype html>\n${cleaned}` : cleaned;
};

// Field name to message; empty when the template can be saved.
export const checkTemplate = (event: string, subject: string, body: string) => {
  const errors: { field: "subject" | "body"; message: string }[] = [];
  const definition = own(EMAIL_EVENTS, event);
  if (!definition) return [{ field: "body" as const, message: "Unknown email type" }];

  if (definition.hasSubject && !subject) {
    errors.push({ field: "subject", message: "Enter a subject" });
  }
  const hasText = /<img/i.test(body) || body.replace(/<[^>]*>/g, "").trim() !== "";
  if (!hasText) errors.push({ field: "body", message: "The email text is empty" });

  for (const [field, content] of [
    ["subject", subject],
    ["body", body],
  ] as const) {
    const names = [...content.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)].map(
      (m) => m[1] ?? "",
    );
    const unknown = [...new Set(names)].filter(
      (n) => !own(definition.variables, n.toLowerCase()),
    );
    const tables = names.filter((n) => own(definition.variables, n.toLowerCase())?.html);

    if (unknown.length) {
      errors.push({
        field,
        message: `Unknown variable: ${unknown.map((n) => `{{${n}}}`).join(", ")}`,
      });
    } else if (field === "subject" && tables.length) {
      errors.push({
        field,
        message: `{{${tables[0]}}} is a table and only works in the email text`,
      });
    }
  }

  for (const required of definition.required) {
    if (!new RegExp(`\\{\\{\\s*${required}\\s*\\}\\}`, "i").test(body)) {
      errors.push({
        field: "body",
        message: `The email text must contain {{${required}}}`,
      });
    }
  }

  return errors;
};
