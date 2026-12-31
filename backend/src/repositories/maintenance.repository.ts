import { and, count, desc, eq, gt, lte } from "drizzle-orm";

import { db } from "../config/database.js";
import { maintenanceWindows } from "../models/maintenance.model.js";
import type { Window } from "../utils/pagination.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";

export type Owner = { projectId: number } | { serverId: number };

const ownedBy = (owner: Owner) =>
  "projectId" in owner
    ? eq(maintenanceWindows.projectId, owner.projectId)
    : eq(maintenanceWindows.serverId, owner.serverId);

export const createWindow = (
  values: Omit<typeof maintenanceWindows.$inferInsert, "pid">,
) =>
  insertWithPid(PID_LENGTH, (pid) =>
    db.insert(maintenanceWindows).values({ ...values, pid }),
  );

export const listWindows = async (owner: Owner, window: Window) => {
  const [total] = await db
    .select({ total: count() })
    .from(maintenanceWindows)
    .where(ownedBy(owner));
  const rows = await db
    .select({
      pid: maintenanceWindows.pid,
      title: maintenanceWindows.title,
      startsAt: maintenanceWindows.startsAt,
      endsAt: maintenanceWindows.endsAt,
    })
    .from(maintenanceWindows)
    .where(ownedBy(owner))
    .orderBy(desc(maintenanceWindows.startsAt), desc(maintenanceWindows.id))
    .limit(window.limit)
    .offset(window.offset);

  return { rows, total: total?.total ?? 0 };
};

// The window covering `now`; the one ending last when several do.
export const findOpenWindow = async (owner: Owner, now: Date) => {
  const [open] = await db
    .select({ endsAt: maintenanceWindows.endsAt })
    .from(maintenanceWindows)
    .where(
      and(
        ownedBy(owner),
        lte(maintenanceWindows.startsAt, now),
        gt(maintenanceWindows.endsAt, now),
      ),
    )
    .orderBy(desc(maintenanceWindows.endsAt))
    .limit(1);

  return open;
};

export const deleteWindow = async (owner: Owner, windowPid: string) => {
  const [result] = await db
    .delete(maintenanceWindows)
    .where(and(ownedBy(owner), eq(maintenanceWindows.pid, windowPid)));
  return result.affectedRows > 0;
};
