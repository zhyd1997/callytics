import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { removeSelfMeetings } from "@/lib/utils/meetings";
import type { InsightsBooking } from "@/lib/schemas/insights";
import { duration, startOfWeek } from "@/modules/dashboard/overview/model";
import {
  dayCount,
  eachDate,
  inHalfOpen,
  localDate,
  rangeBounds,
  type DateRange,
} from "./range";

dayjs.extend(utc);
dayjs.extend(timezone);

export type Comparison = {
  current: number;
  previous: number | null;
  delta: number | null;
  direction: "up" | "down" | "flat" | "none";
};

export type SeriesPoint = {
  date: string;
  label: string;
  current: number | null;
  previous: number | null;
};

export type RankedItem = {
  id: number | null;
  name: string;
  value: number;
};

export type HeatCell = {
  weekday: number;
  hour: number;
  count: number;
  minutes: number;
};

export type ZoneHour = {
  hour: number;
  count: number;
  outside: boolean;
};

export type ZoneRow = {
  zone: string;
  label: string;
  count: number;
  outside: number;
  hours: ZoneHour[];
};

export type ClockFace = {
  zone: string;
  label: string;
  date: string;
  time: string;
  host: boolean;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function validZone(value: string | null | undefined) {
  if (!value || /^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function zoneCity(zone: string) {
  return zone.split("/").pop()?.replaceAll("_", " ") ?? zone;
}

export function compareCounts(current: number, previous: number | null): Comparison {
  if (previous === null) {
    return { current, previous, delta: null, direction: "none" };
  }
  if (previous === 0 && current === 0) {
    return { current, previous, delta: 0, direction: "flat" };
  }
  if (previous === 0) {
    return { current, previous, delta: null, direction: current > 0 ? "up" : "flat" };
  }
  const delta = ((current - previous) / previous) * 100;
  if (!Number.isFinite(delta)) {
    return { current, previous, delta: null, direction: "none" };
  }
  const rounded = Math.round(delta);
  return {
    current,
    previous,
    delta: rounded,
    direction: rounded > 0 ? "up" : rounded < 0 ? "down" : "flat",
  };
}

export function formatDelta(comparison: Comparison) {
  if (comparison.previous === null) return "No previous period";
  if (comparison.delta === null && comparison.previous === 0 && comparison.current > 0) {
    return "New";
  }
  if (comparison.delta === null) return "—";
  const sign = comparison.delta > 0 ? "↑" : comparison.delta < 0 ? "↓" : "→";
  return `${sign} ${Math.abs(comparison.delta)}%`;
}

export function comparisonTone(
  metric: "created" | "completed" | "rescheduled" | "cancelled",
  direction: Comparison["direction"],
) {
  if (direction === "none" || direction === "flat") return "neutral";
  if (metric === "cancelled" || metric === "rescheduled") {
    return direction === "up" ? "negative" : "positive";
  }
  return direction === "up" ? "positive" : "negative";
}

const typeId = (booking: InsightsBooking) => booking.eventTypeId ?? booking.eventType?.id ?? null;

export function eventTypeName(
  booking: InsightsBooking,
  catalog: Map<number, string>,
) {
  const id = typeId(booking);
  if (id !== null && catalog.has(id)) return catalog.get(id)!;
  return (
    booking.eventType?.title?.trim() ||
    booking.eventType?.slug?.replace(/[-_]/g, " ") ||
    (id === null ? "Meeting" : `Event type ${id}`)
  );
}

export function matchesEventType(booking: InsightsBooking, eventTypeId: number | null) {
  return eventTypeId === null || typeId(booking) === eventTypeId;
}

export function createdAt(booking: InsightsBooking) {
  return booking.createdAt ? Date.parse(booking.createdAt) : null;
}

export function changedAt(booking: InsightsBooking) {
  if (booking.updatedAt) return Date.parse(booking.updatedAt);
  return createdAt(booking);
}

export function isEligibleMeeting(booking: InsightsBooking) {
  return booking.status === "accepted" && !booking.rescheduledToUid;
}

export function isCompleted(booking: InsightsBooking, now: number) {
  return isEligibleMeeting(booking) && Date.parse(booking.end) <= now;
}

export function minutesOf(booking: InsightsBooking) {
  if (typeof booking.duration === "number") return booking.duration;
  return Math.max(0, Math.round((Date.parse(booking.end) - Date.parse(booking.start)) / 60000));
}

export function filterBookings(
  bookings: readonly InsightsBooking[],
  eventTypeId: number | null,
) {
  return removeSelfMeetings(bookings).filter((booking) => matchesEventType(booking, eventTypeId));
}

function inRange(time: number | null, bounds: { start: number; end: number }) {
  return time !== null && inHalfOpen(time, bounds.start, bounds.end);
}

export function countCreated(bookings: readonly InsightsBooking[], bounds: { start: number; end: number }) {
  return bookings.filter((booking) => inRange(createdAt(booking), bounds)).length;
}

export function countCompleted(
  bookings: readonly InsightsBooking[],
  bounds: { start: number; end: number },
  now: number,
) {
  return bookings.filter(
    (booking) => isCompleted(booking, now) && inRange(Date.parse(booking.start), bounds),
  ).length;
}

export function countRescheduled(
  bookings: readonly InsightsBooking[],
  bounds: { start: number; end: number },
) {
  return bookings.filter(
    (booking) => Boolean(booking.rescheduledFromUid) && inRange(createdAt(booking) ?? changedAt(booking), bounds),
  ).length;
}

export function countCancelled(
  bookings: readonly InsightsBooking[],
  bounds: { start: number; end: number },
) {
  return bookings.filter(
    (booking) =>
      booking.status === "cancelled" && !booking.rescheduledToUid && inRange(changedAt(booking), bounds),
  ).length;
}

export function missingCreatedAt(bookings: readonly InsightsBooking[]) {
  return bookings.some((booking) => !booking.createdAt);
}

function bucketKey(date: string, grain: "daily" | "weekly", weekStart: number) {
  return grain === "weekly" ? startOfWeek(date, weekStart) : date;
}

function labelFor(date: string, grain: "daily" | "weekly") {
  return grain === "weekly"
    ? dayjs.utc(date).format("MMM D")
    : dayjs.utc(date).format("MMM D");
}

export function buildSeries(options: {
  current: DateRange;
  previous: DateRange | null;
  grain: "daily" | "weekly";
  weekStart: number;
  zone: string;
  currentValues: Map<string, number>;
  previousValues: Map<string, number>;
}): SeriesPoint[] {
  const currentDates = eachDate(options.current.from, options.current.to);
  const previousDates = options.previous ? eachDate(options.previous.from, options.previous.to) : [];
  const currentKeys = unique(currentDates.map((date) => bucketKey(date, options.grain, options.weekStart)));
  const previousKeys = unique(previousDates.map((date) => bucketKey(date, options.grain, options.weekStart)));

  const points: SeriesPoint[] = currentKeys.map((key, index) => {
    const previousKey = previousKeys[index];
    return {
      date: key,
      label: labelFor(key, options.grain),
      current: options.currentValues.get(key) ?? 0,
      previous: previousKey === undefined ? null : (options.previousValues.get(previousKey) ?? 0),
    };
  });
  for (const key of previousKeys.slice(currentKeys.length)) {
    points.push({
      date: key,
      label: labelFor(key, options.grain),
      current: null,
      previous: options.previousValues.get(key) ?? 0,
    });
  }
  return points;
}

function unique(values: string[]) {
  return [...new Set(values)];
}

export function tallyByDate(
  bookings: readonly InsightsBooking[],
  bounds: { start: number; end: number },
  zone: string,
  grain: "daily" | "weekly",
  weekStart: number,
  timeOf: (booking: InsightsBooking) => number | null,
  include: (booking: InsightsBooking) => boolean = () => true,
) {
  const values = new Map<string, number>();
  for (const booking of bookings) {
    if (!include(booking)) continue;
    const time = timeOf(booking);
    if (!inRange(time, bounds) || time === null) continue;
    const key = bucketKey(localDate(time, zone), grain, weekStart);
    values.set(key, (values.get(key) ?? 0) + 1);
  }
  return values;
}

export function rankCreatedByEventType(
  bookings: readonly InsightsBooking[],
  bounds: { start: number; end: number },
  catalog: Map<number, string>,
): RankedItem[] {
  const counts = new Map<string, RankedItem>();
  for (const booking of bookings) {
    if (!inRange(createdAt(booking), bounds)) continue;
    const id = typeId(booking);
    const key = id === null ? "none" : String(id);
    const current = counts.get(key) ?? { id, name: eventTypeName(booking, catalog), value: 0 };
    current.value += 1;
    counts.set(key, current);
  }
  return [...counts.values()].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}

export function eligibleMeetings(
  bookings: readonly InsightsBooking[],
  bounds: { start: number; end: number },
) {
  return bookings.filter(
    (booking) => isEligibleMeeting(booking) && inRange(Date.parse(booking.start), bounds),
  );
}

export function meetingTotals(meetings: readonly InsightsBooking[]) {
  const count = meetings.length;
  const totalMinutes = meetings.reduce((sum, booking) => sum + minutesOf(booking), 0);
  return {
    count,
    totalMinutes,
    averageMinutes: count > 0 ? totalMinutes / count : null,
  };
}

export function rankDurationByEventType(
  meetings: readonly InsightsBooking[],
  catalog: Map<number, string>,
): RankedItem[] {
  const totals = new Map<string, RankedItem>();
  for (const booking of meetings) {
    const id = typeId(booking);
    const key = id === null ? "none" : String(id);
    const current = totals.get(key) ?? { id, name: eventTypeName(booking, catalog), value: 0 };
    current.value += minutesOf(booking);
    totals.set(key, current);
  }
  return [...totals.values()].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}

export function heatmap(
  meetings: readonly InsightsBooking[],
  zone: string,
): { cells: HeatCell[]; hours: number[]; peak: HeatCell | null; ties: number } {
  const cells = new Map<string, HeatCell>();
  for (const booking of meetings) {
    const local = dayjs.utc(booking.start).tz(zone);
    const weekday = local.day();
    const hour = local.hour();
    const key = `${weekday}-${hour}`;
    const cell = cells.get(key) ?? { weekday, hour, count: 0, minutes: 0 };
    cell.count += 1;
    cell.minutes += minutesOf(booking);
    cells.set(key, cell);
  }
  const list = [...cells.values()];
  const hours = list.length
    ? Array.from({ length: 24 }, (_, hour) => hour).filter(
        (hour) => hour >= Math.min(...list.map((cell) => cell.hour)) && hour <= Math.max(...list.map((cell) => cell.hour)),
      )
    : Array.from({ length: 12 }, (_, i) => i + 8);
  let peak: HeatCell | null = null;
  let ties = 0;
  for (const cell of list) {
    if (!peak || cell.count > peak.count) {
      peak = cell;
      ties = 1;
    } else if (cell.count === peak.count) {
      ties += 1;
    }
  }
  return { cells: list, hours, peak, ties };
}

export function heatmapObservation(
  peak: HeatCell | null,
  ties: number,
  count: number,
  timeFormat: 12 | 24,
) {
  if (!count) return "No eligible meetings started in this range.";
  if (!peak) return "Meeting start times are not concentrated in one hour.";
  if (ties > 1) {
    return `Several weekday hours share the peak of ${peak.count} meeting${peak.count === 1 ? "" : "s"}.`;
  }
  const start = formatHour(peak.hour, timeFormat);
  const end = formatHour((peak.hour + 1) % 24, timeFormat);
  return `Most meetings start on ${weekdayName(peak.weekday)}s between ${start} and ${end}.`;
}

export function weekdayName(day: number) {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][day] ?? "Day";
}

export function weekdayShort(day: number) {
  return WEEKDAYS[day] ?? "";
}

export function orderedWeekdays(weekStart: number) {
  return Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);
}

export function formatHour(hour: number, timeFormat: 12 | 24) {
  if (timeFormat === 12) {
    const suffix = hour < 12 ? "am" : "pm";
    const display = hour % 12 === 0 ? 12 : hour % 12;
    return `${display}${suffix}`;
  }
  return `${String(hour).padStart(2, "0")}:00`;
}

export function averageDurationSeries(
  meetings: readonly InsightsBooking[],
  range: DateRange,
  zone: string,
  grain: "daily" | "weekly",
  weekStart: number,
) {
  const totals = new Map<string, { minutes: number; count: number }>();
  for (const booking of meetings) {
    const key = bucketKey(localDate(Date.parse(booking.start), zone), grain, weekStart);
    const current = totals.get(key) ?? { minutes: 0, count: 0 };
    current.minutes += minutesOf(booking);
    current.count += 1;
    totals.set(key, current);
  }
  const keys = unique(eachDate(range.from, range.to).map((date) => bucketKey(date, grain, weekStart)));
  return keys.map((key) => {
    const bucket = totals.get(key);
    return {
      date: key,
      label: labelFor(key, grain),
      average: bucket && bucket.count ? bucket.minutes / bucket.count : null,
      count: bucket?.count ?? 0,
    };
  });
}

export function isOutsideHours(hour: number, minute: number, from: number, to: number) {
  const value = hour + minute / 60;
  if (from === to) return true;
  if (from < to) return value < from || value >= to;
  return value >= to && value < from;
}

export function guestObservations(meetings: readonly InsightsBooking[]) {
  const observations: Array<{
    uid: string;
    start: number;
    zone: string | null;
    valid: boolean;
  }> = [];
  let missing = 0;
  let invalid = 0;
  for (const booking of meetings) {
    const attendees = booking.attendees ?? [];
    if (!attendees.length) {
      missing += 1;
      observations.push({ uid: booking.uid, start: Date.parse(booking.start), zone: null, valid: false });
      continue;
    }
    for (const attendee of attendees) {
      const zone = attendee.timeZone?.trim() || null;
      if (!zone) {
        missing += 1;
        observations.push({ uid: booking.uid, start: Date.parse(booking.start), zone: null, valid: false });
      } else if (!validZone(zone)) {
        invalid += 1;
        observations.push({ uid: booking.uid, start: Date.parse(booking.start), zone, valid: false });
      } else {
        observations.push({ uid: booking.uid, start: Date.parse(booking.start), zone, valid: true });
      }
    }
  }
  return { observations, missing, invalid };
}

export function zoneRows(
  meetings: readonly InsightsBooking[],
  hoursFrom: number,
  hoursTo: number,
): { rows: ZoneRow[]; valid: number; outside: number; missing: number; invalid: number } {
  const { observations, missing, invalid } = guestObservations(meetings);
  const grouped = new Map<string, ZoneRow>();
  let valid = 0;
  let outside = 0;
  for (const observation of observations) {
    if (!observation.valid || !observation.zone) continue;
    valid += 1;
    const local = dayjs.utc(observation.start).tz(observation.zone);
    const hour = local.hour();
    const outsideHours = isOutsideHours(hour, local.minute(), hoursFrom, hoursTo);
    if (outsideHours) outside += 1;
    const row =
      grouped.get(observation.zone) ??
      ({
        zone: observation.zone,
        label: zoneCity(observation.zone),
        count: 0,
        outside: 0,
        hours: Array.from({ length: 24 }, (_, value) => ({
          hour: value,
          count: 0,
          outside: isOutsideHours(value, 0, hoursFrom, hoursTo),
        })),
      } satisfies ZoneRow);
    row.count += 1;
    if (outsideHours) row.outside += 1;
    row.hours[hour].count += 1;
    grouped.set(observation.zone, row);
  }
  return {
    rows: [...grouped.values()].sort((a, b) => b.count - a.count || a.zone.localeCompare(b.zone)),
    valid,
    outside,
    missing,
    invalid,
  };
}

export function clockComparison(options: {
  meetings: readonly InsightsBooking[];
  hostZone: string;
  timeFormat: 12 | 24;
  meetingUid: string | null;
}): { instant: number; uid: string | null; faces: ClockFace[]; sameMeeting: boolean } | null {
  const selected =
    (options.meetingUid && options.meetings.find((booking) => booking.uid === options.meetingUid)) ||
    options.meetings.find((booking) =>
      (booking.attendees ?? []).some((attendee) => validZone(attendee.timeZone)),
    ) ||
    options.meetings[0];
  if (!selected) return null;
  const instant = Date.parse(selected.start);
  const zones = [
    options.hostZone,
    ...new Set(
      (selected.attendees ?? [])
        .map((attendee) => attendee.timeZone?.trim())
        .filter((zone): zone is string => Boolean(zone && validZone(zone) && zone !== options.hostZone)),
    ),
  ].slice(0, 4);
  return {
    instant,
    uid: selected.uid,
    sameMeeting: true,
    faces: zones.map((zone) => ({
      zone,
      label: zoneCity(zone),
      date: dayjs.utc(instant).tz(zone).format("MMM D"),
      time: dayjs.utc(instant).tz(zone).format(options.timeFormat === 12 ? "h:mm A" : "HH:mm"),
      host: zone === options.hostZone,
    })),
  };
}

export function formatMinutes(minutes: number | null) {
  if (minutes === null) return "—";
  return duration(Math.round(minutes));
}

export function formatHours(minutes: number) {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours}h` : `${Math.round(hours)}h`;
}

export { dayCount, rangeBounds };
