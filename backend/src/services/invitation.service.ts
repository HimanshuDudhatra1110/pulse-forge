// Inviting people who have no account yet. The link goes by email; with no mail
// server it is handed to the inviter to pass on.

import { createHash, randomBytes } from "node:crypto";

import { env } from "../config/env.js";
import AppError from "../errors/AppError.js";
import {
  countInvitations,
  deleteInvitation,
  findInvitation,
  findInvitationByToken,
  listInvitations,
  listOpenInvitationsFor,
  saveInvitation,
} from "../repositories/invitation.repository.js";
import { addMember } from "../repositories/member.repository.js";
import { addServerMember } from "../repositories/serverMember.repository.js";
import { findUserByEmail, findUserByPid } from "../repositories/user.repository.js";
import { duplicateKey } from "../utils/db-errors.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import { inviteVariables } from "./email/variables.js";
import { renderEmail } from "./emailTemplate.service.js";
import { mailSettings, sendMail } from "./mail.service.js";
import { requireOwner } from "./project.service.js";
import { requireServerOwner } from "./server.service.js";

const DAYS = 7;

export type Place =
  | { kind: "people" }
  | { kind: "project"; id: number; name: string }
  | { kind: "server"; id: number; name: string };

export const scopeOf = (place: Place, inviterId: number) =>
  place.kind === "people" ? `u${inviterId}` : `${place.kind[0]}${place.id}`;

export const digest = (token: string) => createHash("sha256").update(token).digest("hex");

const describe = (place: Place) =>
  place.kind === "people" ? "PulseForge" : `the ${place.kind} ${place.name}`;

export interface InviteResult {
  email: string;
  emailSent: boolean;
  // Only when there is no mail server: otherwise the link must reach nobody but
  // the owner of the address, which is what proves it is theirs.
  link?: string;
}

export const sendInvitation = async (
  inviter: { id: number; name: string },
  email: string,
  place: Place,
  role: "owner" | "member" = "member",
): Promise<InviteResult> => {
  const token = randomBytes(32).toString("hex");

  await saveInvitation({
    scope: scopeOf(place, inviter.id),
    email,
    invitedBy: inviter.id,
    projectId: place.kind === "project" ? place.id : null,
    serverId: place.kind === "server" ? place.id : null,
    role,
    tokenHash: digest(token),
    expiresAt: new Date(Date.now() + DAYS * 86_400_000),
  });

  // After "#", so the secret never reaches a server log.
  const link = `${env.CLIENT_URL}/invite#token=${token}`;
  const message = await renderEmail(
    "account_invite",
    inviteVariables(inviter.name, describe(place), link, DAYS),
  );
  const outcome = message
    ? await sendMail([email], message.subject, message.html)
    : { sent: false };

  return {
    email,
    emailSent: outcome.sent,
    ...(!mailSettings().configured && { link }),
  };
};

// What the sign-up page shows about a link.
export const lookUpInvitation = async (token: string) => {
  const found = await findInvitationByToken(digest(token));
  if (!found) {
    throw new AppError(400, "LINK_INVALID", "This invitation is used up or has expired");
  }

  return {
    email: found.email,
    inviter: found.inviterName,
    project: found.projectName,
    server: found.serverName,
    hasAccount: Boolean(await findUserByEmail(found.email)),
  };
};

type Invitation = Awaited<ReturnType<typeof listOpenInvitationsFor>>[number];

// An owner who has since left, or been disabled, can no longer let anyone in.
const stillAllowed = async (invitation: Invitation) => {
  if (invitation.inviterStatus === "disabled") return false;

  try {
    if (invitation.projectPid) {
      await requireOwner(invitation.inviterPid, invitation.projectPid);
    }
    if (invitation.serverPid) {
      await requireServerOwner(invitation.inviterPid, invitation.serverPid);
    }
    return true;
  } catch (error) {
    if (error instanceof AppError) return false;
    throw error;
  }
};

const join = async (userId: number, invitation: Invitation) => {
  try {
    if (invitation.projectId) {
      await addMember(invitation.projectId, userId, invitation.role);
    }
    if (invitation.serverId) {
      await addServerMember(invitation.serverId, userId, invitation.role);
    }
  } catch (error) {
    // Already added another way.
    if (!duplicateKey(error)?.endsWith("_user_unique")) throw error;
  }
};

// Gives a new or newly verified account what it was invited to. Call it with
// `only` when the address is not proven, so that one link opens one door.
export const claimInvitations = async (
  user: { id: number; email: string },
  only?: number,
) => {
  const open = await listOpenInvitationsFor(user.email);

  for (const invitation of open) {
    if (only !== undefined && invitation.id !== only) continue;
    if (await stillAllowed(invitation)) await join(user.id, invitation);
    await deleteInvitation(invitation.id);
  }
};

export const getInvitations = async (scope: string, page: Page) => {
  const rows = await listInvitations(scope, toWindow(page));
  const now = Date.now();

  return {
    invitations: rows.map((row) => ({
      ...row,
      expired: row.expiresAt.getTime() <= now,
    })),
    ...pageMeta(await countInvitations(scope), page),
  };
};

export const resendInvitation = async (userPid: string, place: Place, pid: string) => {
  const user = await findUserByPid(userPid);
  const found = user && (await findInvitation(scopeOf(place, user.id), pid));
  if (!user || !found) throw new AppError(404, "NOT_FOUND", "Invitation not found");

  return sendInvitation(user, found.email, place, found.role);
};

export const cancelInvitation = async (scope: string, pid: string) => {
  const found = await findInvitation(scope, pid);
  if (!found) throw new AppError(404, "NOT_FOUND", "Invitation not found");
  await deleteInvitation(found.id);
};
