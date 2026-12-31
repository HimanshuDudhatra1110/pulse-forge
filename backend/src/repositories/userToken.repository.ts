import { and, eq, gt, lte } from "drizzle-orm";

import { db } from "../config/database.js";
import { users } from "../models/user.model.js";
import { userTokens } from "../models/userToken.model.js";

type Kind = "verify" | "reset";

export const saveUserToken = async (
  userId: number,
  kind: Kind,
  tokenHash: string,
  expiresAt: Date,
) => {
  await db
    .insert(userTokens)
    .values({ userId, kind, tokenHash, expiresAt })
    .onDuplicateKeyUpdate({ set: { tokenHash, expiresAt } });
};

// Finds and deletes in one go, so a link works once.
export const useUserToken = (kind: Kind, tokenHash: string) =>
  db.transaction(async (tx) => {
    const [found] = await tx
      .select({ id: userTokens.id, userId: userTokens.userId, email: users.email })
      .from(userTokens)
      .innerJoin(users, eq(users.id, userTokens.userId))
      .where(
        and(
          eq(userTokens.kind, kind),
          eq(userTokens.tokenHash, tokenHash),
          gt(userTokens.expiresAt, new Date()),
        ),
      )
      .for("update");
    if (found) await tx.delete(userTokens).where(eq(userTokens.id, found.id));
    return found;
  });

export const pruneUserTokens = async (now: Date) => {
  await db.delete(userTokens).where(lte(userTokens.expiresAt, now));
};
