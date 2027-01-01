import dayjs from "dayjs";
import type { InsightsBooking } from "@/lib/schemas/insights";

export type ScheduleHours = {
  name: string;
  timeZone: string;
  availability: ReadonlyArray<{ days: readonly string[]; startTime: string; endTime: string }>;
  overrides: ReadonlyArray<{ date: string; startTime: string; endTime: string }>;
};
import { eachDate, localDate, rangeBounds, shift, type DateRange } from "./range";
import { isEligibleMeeting, validZone } from "./aggregate";

type Span = [number, number];

function union(spans: Span[]) {
  const result: Span[] = [];
  for (const [start, end] of spans.sort((a, b) => a[0] - b[0])) {
    if (end <= start) continue;
    const last = result.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else result.push([start, end]);
  }
  return result;
}

export function utilization(
  schedule: ScheduleHours, bookings: InsightsBooking[], range: DateRange, zone: string,
) {
  const tz = schedule.timeZone;
  if (!validZone(tz)) return null;
  const bounds = rangeBounds(range, zone);
  const hours: Span[] = [];
  const first = shift(localDate(bounds.start, tz), -1);
  const last = localDate(bounds.end - 1, tz);
  for (const date of eachDate(first, last)) {
    const overrides = schedule.overrides.filter((entry) => entry.date === date);
    const weekday = dayjs.utc(date).format("dddd");
    const intervals = overrides.length ? overrides :
      schedule.availability.filter((entry) => entry.days.some((day) => day === weekday));
    for (const { startTime, endTime } of intervals) {
      if (startTime === endTime) continue;
      const endDate = endTime === "24:00" || endTime < startTime ? shift(date, 1) : date;
      const start = dayjs.tz(date + " " + startTime, tz).valueOf();
      const end = dayjs.tz(endDate + " " + (endTime === "24:00" ? "00:00" : endTime), tz).valueOf();
      hours.push([Math.max(bounds.start, start), Math.min(bounds.end, end)]);
    }
  }
  const busy = union(bookings.filter(isEligibleMeeting).map((b) => [Date.parse(b.start), Date.parse(b.end)]));
  let cursor = 0, available = 0, used = 0;
  for (const [start, end] of union(hours)) {
    available += end - start;
    while (cursor < busy.length && busy[cursor][1] <= start) cursor++;
    for (let i = cursor; i < busy.length && busy[i][0] < end; i++) {
      used += Math.min(end, busy[i][1]) - Math.max(start, busy[i][0]);
    }
  }
  return {
    name: schedule.name, zone: tz,
    minutes: Math.round(available / 60000),
    used: Math.round(used / 60000),
    percent: available ? Math.round(100 * used / available) : null,
  };
}
