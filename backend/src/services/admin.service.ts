import AppError from "../errors/AppError.js";
import { findUserByPid } from "../repositories/user.repository.js";
import { previewTemplate, renderEmail } from "./emailTemplate.service.js";
import { sendMail } from "./mail.service.js";

// The platform admin: a user whose role is ADMIN (set with `npm run admin:grant`).
export const requirePlatformAdmin = async (userPid: string) => {
  const user = await findUserByPid(userPid);
  if (user?.role !== "ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Only a platform admin can do this");
  }
  return user;
};

export const sendTestEmail = async (userPid: string) => {
  const user = await requirePlatformAdmin(userPid);
  const email = await renderEmail("test_email", {
    requested_by: user.name,
    time: new Date().toUTCString(),
  });
  if (!email)
    return { sent: false, error: "The test email template is inactive", to: user.email };

  return { ...(await sendMail([user.email], email.subject, email.html)), to: user.email };
};

// Sends an unsaved template, filled with example values, to the admin.
export const sendTemplateTest = async (
  userPid: string,
  input: { event: string; rule: string; subject: string; body: string },
) => {
  const user = await requirePlatformAdmin(userPid);
  const email = await previewTemplate(input);
  const outcome = await sendMail([user.email], `[Test] ${email.subject}`, email.html);
  return { ...outcome, to: user.email };
};
