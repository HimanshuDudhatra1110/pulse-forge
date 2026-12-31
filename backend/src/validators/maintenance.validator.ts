import { z } from "zod";

const MAX_DAYS = 31;

const when = z.iso.datetime("Choose a date and time").transform((v) => new Date(v));

export const maintenanceSchema = z
  .object({
    title: z.string().trim().min(2, "Say what the work is").max(150),
    startsAt: when,
    endsAt: when,
  })
  .refine((v) => v.endsAt > v.startsAt, {
    path: ["endsAt"],
    message: "The end must be after the start",
  })
  .refine((v) => v.endsAt.getTime() - v.startsAt.getTime() <= MAX_DAYS * 86_400_000, {
    path: ["endsAt"],
    message: `At most ${MAX_DAYS} days`,
  });

export const noteSchema = z.object({
  body: z.string().trim().min(1, "Write the note first").max(2000),
});
