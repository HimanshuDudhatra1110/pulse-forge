import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import sanitizeHtml from "sanitize-html";

import { env } from "../config/env.js";

// backend/storage/mail from both src/services and dist/services.
const OUTBOX = new URL("../../storage/mail/", import.meta.url);

const smtp = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE === "ssl",
      requireTLS: env.SMTP_SECURE === "starttls",
      ignoreTLS: env.SMTP_SECURE === "none",
      ...(env.SMTP_USER && {
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? "" },
      }),
      connectionTimeout: 15_000,
      socketTimeout: 30_000,
    })
  : null;

export const mailSettings = () => ({
  configured: Boolean(smtp),
  host: env.SMTP_HOST ?? null,
  port: env.SMTP_PORT,
  security: env.SMTP_SECURE,
  username: env.SMTP_USER ?? null,
  fromAddress: env.SMTP_FROM,
  fromName: env.SMTP_FROM_NAME,
});

export interface Delivery {
  sent: boolean;
  error: string | null;
}

// The same email for readers that show no HTML. One line per block.
export const toText = (html: string) =>
  sanitizeHtml(
    html
      .replace(/<head[\s\S]*?<\/head>/i, "")
      .replace(/<a [^>]*href="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
      .replace(/<\/(p|div|h[1-6]|li|tr|table)>|<br[^>]*>/gi, "$&\n")
      .replace(/<\/t[dh]>/gi, "$& "),
    { allowedTags: [], allowedAttributes: {} },
  )
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n[\s]*/g, "\n")
    .trim();

// Never throws: a mail problem must not stop the monitoring job.
export const sendMail = async (
  to: string[],
  subject: string,
  html: string,
): Promise<Delivery> => {
  const message = {
    from: { name: env.SMTP_FROM_NAME, address: env.SMTP_FROM },
    to,
    subject,
    html,
    text: toText(html),
    // Stops out-of-office replies to alerts.
    headers: { "Auto-Submitted": "auto-generated" },
  };

  try {
    if (smtp) {
      await smtp.sendMail(message);
      return { sent: true, error: null };
    }

    // No mail server: keep a copy to look at while developing.
    if (env.NODE_ENV === "development") {
      const builder = nodemailer.createTransport({ streamTransport: true, buffer: true });
      const built = await builder.sendMail(message);
      await mkdir(OUTBOX, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const name = `${stamp}-${randomBytes(3).toString("hex")}.eml`;
      await writeFile(fileURLToPath(new URL(name, OUTBOX)), built.message as Buffer);
    }

    return { sent: false, error: "No SMTP server is configured (SMTP_HOST)" };
  } catch (error) {
    return { sent: false, error: (error as Error).message.slice(0, 500) };
  }
};
