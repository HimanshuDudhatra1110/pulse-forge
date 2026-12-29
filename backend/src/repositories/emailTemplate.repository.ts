import { and, asc, count, eq } from "drizzle-orm";

import { db } from "../config/database.js";
import { emailTemplates } from "../models/emailTemplate.model.js";
import { insertWithPid, PID_LENGTH } from "../utils/pid.js";

export const listTemplates = () =>
  db
    .select()
    .from(emailTemplates)
    .orderBy(asc(emailTemplates.event), asc(emailTemplates.rule));

export const countTemplates = async () => {
  const [row] = await db.select({ total: count() }).from(emailTemplates);
  return row?.total ?? 0;
};

export const findTemplateByPid = async (pid: string) => {
  const [template] = await db
    .select()
    .from(emailTemplates)
    .where(eq(emailTemplates.pid, pid));
  return template;
};

export const findTemplate = async (event: string, rule: string) => {
  const [template] = await db
    .select()
    .from(emailTemplates)
    .where(and(eq(emailTemplates.event, event), eq(emailTemplates.rule, rule)));

  return template;
};

export const insertTemplate = (values: Omit<typeof emailTemplates.$inferInsert, "pid">) =>
  insertWithPid(PID_LENGTH, (pid) =>
    db.insert(emailTemplates).values({ ...values, pid }),
  );

export const updateTemplate = async (
  id: number,
  changes: Partial<typeof emailTemplates.$inferInsert>,
) => {
  await db.update(emailTemplates).set(changes).where(eq(emailTemplates.id, id));
};

export const deleteTemplate = async (id: number) => {
  await db.delete(emailTemplates).where(eq(emailTemplates.id, id));
};
