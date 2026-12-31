// Links sent by email: confirming an address and resetting a forgotten password.

import { createHash, randomBytes } from "node:crypto";

import { env } from "../config/env.js";
import AppError from "../errors/AppError.js";
import {
  findUserByEmailWithPassword,
  updateUser,
} from "../repositories/user.repository.js";
import { saveUserToken, useUserToken } from "../repositories/userToken.repository.js";
import { hashPassword } from "./auth.service.js";
import { accountVariables } from "./email/variables.js";
import { renderEmail } from "./emailTemplate.service.js";
import { claimInvitations } from "./invitation.service.js";
import { sendMail } from "./mail.service.js";
import { endAllSessions } from "./session.service.js";

const LINKS = {
  verify: { page: "verify-email", event: "account_verify", hours: 48 },
  reset: { page: "reset-password", event: "account_reset", hours: 1 },
} as const;

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export const sendAccountLink = async (
  user: { id: number; name: string; email: string },
  kind: keyof typeof LINKS,
) => {
  const { page, event, hours } = LINKS[kind];
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + hours * 3_600_000);
  await saveUserToken(user.id, kind, digest(token), expires);

  // After "#", so the secret never reaches a server log.
  const link = `${env.CLIENT_URL}/${page}#token=${token}`;
  const email = await renderEmail(event, accountVariables(user.name, link, hours));
  if (!email) return;

  const outcome = await sendMail([user.email], email.subject, email.html);
  if (!outcome.sent && env.NODE_ENV === "production") {
    console.error(`Sending a ${kind} email failed: ${outcome.error}`);
  }
};

// Says nothing about whether the address has an account. Not awaited by the
// caller's response, so timing says nothing either.
export const requestLink = async (email: string, kind: keyof typeof LINKS) => {
  const user = await findUserByEmailWithPassword(email);
  if (!user || user.status === "disabled") return;
  if (kind === "verify" && user.isEmailVerified) return;
  await sendAccountLink(user, kind);
};

const redeem = async (kind: keyof typeof LINKS, token: string) => {
  const found = await useUserToken(kind, digest(token));
  if (!found) {
    throw new AppError(400, "LINK_INVALID", "This link is used up or has expired");
  }
  return found;
};

export const verifyEmail = async (token: string) => {
  const { userId, email } = await redeem("verify", token);
  await updateUser(userId, { isEmailVerified: true });
  await claimInvitations({ id: userId, email }).catch((error) =>
    console.error("Applying invitations failed.", error),
  );
};

export const resetPassword = async (token: string, password: string) => {
  const { userId } = await redeem("reset", token);
  // Following the link also shows the address is theirs.
  await updateUser(userId, {
    password: await hashPassword(password),
    isEmailVerified: true,
  });
  await endAllSessions(userId);
};
