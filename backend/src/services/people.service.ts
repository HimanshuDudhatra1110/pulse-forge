import AppError from "../errors/AppError.js";
import {
  addContact,
  countContacts,
  deleteContact,
  findContact,
  listContacts,
} from "../repositories/contact.repository.js";
import {
  deleteInvitationsFrom,
  openInvitationEmails,
} from "../repositories/invitation.repository.js";
import { findUserByEmail, findUserByPid } from "../repositories/user.repository.js";
import { type Page, pageMeta, toWindow } from "../utils/pagination.js";
import { sendInvitation } from "./invitation.service.js";

const signedIn = async (userPid: string) => {
  const user = await findUserByPid(userPid);
  if (!user) {
    throw new AppError(401, "SESSION_ENDED", "User no longer exists", "login");
  }
  return user;
};

const requireContact = async (ownerId: number, pid: string) => {
  const contact = await findContact(ownerId, pid);
  if (!contact) throw new AppError(404, "NOT_FOUND", "Person not found");
  return contact;
};

export const getPeople = async (userPid: string, page: Page) => {
  const { id } = await signedIn(userPid);
  const rows = await listContacts(id, toWindow(page));
  const invited = await openInvitationEmails(
    id,
    rows.filter((row) => row.name === null).map((row) => row.email),
  );

  return {
    people: rows.map((row) => ({
      ...row,
      status:
        row.name !== null ? "joined" : invited.has(row.email) ? "invited" : "expired",
    })),
    ...pageMeta(await countContacts(id), page),
  };
};

export const addPerson = async (userPid: string, email: string) => {
  const user = await signedIn(userPid);
  if (email === user.email.toLowerCase()) {
    throw new AppError(400, "OWN_EMAIL", "That is your own address");
  }
  if (!(await addContact(user.id, email))) {
    throw new AppError(409, "ALREADY_ADDED", "Already in your people");
  }

  if (await findUserByEmail(email)) return { invitation: null };
  return { invitation: await sendInvitation(user, email, { kind: "people" }) };
};

export const invitePersonAgain = async (userPid: string, pid: string) => {
  const user = await signedIn(userPid);
  const contact = await requireContact(user.id, pid);
  if (await findUserByEmail(contact.email)) {
    throw new AppError(409, "HAS_ACCOUNT", "They already have an account");
  }

  return { invitation: await sendInvitation(user, contact.email, { kind: "people" }) };
};

// Leaves their projects and servers as they are; only unaccepted invitations go.
export const removePerson = async (userPid: string, pid: string) => {
  const user = await signedIn(userPid);
  const contact = await requireContact(user.id, pid);
  await deleteInvitationsFrom(user.id, contact.email);
  await deleteContact(contact.id);
};
