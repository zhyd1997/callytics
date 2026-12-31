import { z } from "zod";
import { CAL_SCHEDULES_ENDPOINT, SCHEDULES_VERSION } from "@/constants/oauth";
import { ErrorCode } from "@/lib/errors";
import type { CalProfile } from "@/lib/types/cal";
import { CalRequestError, getCalJson } from "./calProfile";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const interval = z.object({ startTime: time, endTime: z.union([time, z.literal("24:00")]) });
const weekday = z.enum(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
const schedule = z.object({
  id: z.number().int().positive(),
  ownerId: z.number().int().positive(),
  name: z.string(),
  timeZone: z.string().min(1),
  availability: z.array(interval.extend({ days: z.array(weekday) })),
  isDefault: z.boolean(),
  overrides: z.array(interval.extend({ date: z.iso.date() })),
});
export type Schedule = z.infer<typeof schedule>;
const list = z.object({ status: z.literal("success"), data: z.array(schedule) });
const detail = z.object({ status: z.literal("success"), data: schedule });

export async function fetchDefaultSchedule(token: string, profile: CalProfile, fetchImpl = fetch) {
  const id = profile.defaultScheduleId;
  const meta = { operation: id ? "schedules.get" : "schedules.list", endpoint: "schedules" };
  const url = id ? `${CAL_SCHEDULES_ENDPOINT}/${id}` : CAL_SCHEDULES_ENDPOINT;
  const raw = await getCalJson(url, token, fetchImpl, SCHEDULES_VERSION, meta);
  const parsed = (id ? detail : list).safeParse(raw);
  if (!parsed.success) throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, meta);
  const data = parsed.data.data;
  const items = Array.isArray(data) ? data : [data];
  return items.find((item) => item.ownerId === profile.id && item.isDefault && (!id || item.id === id)) ?? null;
}
