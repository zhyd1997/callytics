import { z } from "zod";

const text = z.string().trim().min(1).catch("");
const weekDays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function validZone(value: string) {
  if (!value || /^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const profilePayload = z.object({
  status: z.literal("success"),
  data: z.object({
    id: z.number().int().positive(),
    defaultScheduleId: z.number().int().positive().nullish(),
    name: text,
    username: text,
    email: z.email().nullish(),
    avatarUrl: z.url({ protocol: /^https$/ }).catch(""),
    timeZone: text.refine(validZone).catch(""),
    weekStart: text.transform((day) => {
      const index = weekDays.indexOf(day.toLowerCase());
      return index < 0 ? 1 : index;
    }),
    timeFormat: z.union([z.literal(12), z.literal(24)]).catch(24),
  }),
});

export type CalProfile = z.output<typeof profilePayload>["data"];
