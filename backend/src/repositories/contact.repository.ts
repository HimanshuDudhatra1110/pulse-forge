import { and, asc, count, eq } from "drizzle-orm";

import { db } from "../config/database.js";
import { contacts } from "../models/contact.model.js";
import { users } from "../models/user.model.js";
import { duplicateKey } from "../utils/db-errors.js";
import type { Window } from "../utils/pagination.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";

// False when the address was already on the list.
export const addContact = async (ownerId: number, email: string) => {
  try {
    await insertWithPid(PID_LENGTH, (pid) =>
      db.insert(contacts).values({ pid, ownerId, email }),
    );
    return true;
  } catch (error) {
    if (duplicateKey(error) === "contacts_owner_email_unique") return false;
    throw error;
  }
};

// `name` is null until someone signs up with the address.
export const listContacts = (ownerId: number, window: Window) =>
  db
    .select({
      pid: contacts.pid,
      email: contacts.email,
      name: users.name,
      addedAt: contacts.createdAt,
    })
    .from(contacts)
    .leftJoin(users, eq(users.email, contacts.email))
    .where(eq(contacts.ownerId, ownerId))
    .orderBy(asc(contacts.createdAt), asc(contacts.id))
    .limit(window.limit)
    .offset(window.offset);

export const countContacts = async (ownerId: number) => {
  const [row] = await db
    .select({ total: count() })
    .from(contacts)
    .where(eq(contacts.ownerId, ownerId));

  return row?.total ?? 0;
};

export const findContact = async (ownerId: number, pid: string) => {
  const [contact] = await db
    .select()
    .from(contacts)
    .where(and(eq(contacts.ownerId, ownerId), eq(contacts.pid, pid)));

  return contact;
};

export const deleteContact = async (contactId: number) => {
  await db.delete(contacts).where(eq(contacts.id, contactId));
};
