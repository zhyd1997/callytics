import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { localDate, midnight, shift } from "@/modules/dashboard/overview/model";
import { z } from "zod";
import {
  insightsPreset,
  insightsTab,
  type InsightsPreset,
  type InsightsTab,
} from "@/lib/schemas/insights";
import type { PageQuery } from "@/modules/dashboard/overview/model";

dayjs.extend(utc);
dayjs.extend(timezone);

export type DateRange = {
  from: string;
  to: string;
  preset: InsightsPreset;
};

export type ResolvedInsightsQuery = {
  tab: InsightsTab;
  range: DateRange;
  previous: DateRange | null;
  eventTypeId: number | null;
  grain: "daily" | "weekly";
  metric: "created" | "completed" | "rescheduled" | "cancelled";
  hoursFrom: number;
  hoursTo: number;
  meetingUid: string | null;
  invalid: string[];
};

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

const civilDate = z.iso.date();
const civil = (value: string | undefined) => {
  if (!value || !civilDate.safeParse(value).success) return undefined;
  return value >= "1900-01-01" && value < "2100-01-01" ? value : undefined;
};

export const dayCount = (from: string, to: string) =>
  dayjs.utc(to).diff(dayjs.utc(from), "day") + 1;

export const eachDate = (from: string, to: string) => {
  const dates: string[] = [];
  for (let date = from; date <= to; date = shift(date, 1)) dates.push(date);
  return dates;
};

export function monthBounds(date: string) {
  const start = date.slice(0, 7) + "-01";
  const end = shift(dayjs.utc(start).add(1, "month").format("YYYY-MM-DD"), -1);
  return { start, end };
}

export function previousRange(range: DateRange): DateRange | null {
  if (range.preset === "last-month") {
    const previousMonth = shift(range.from, -1);
    const bounds = monthBounds(previousMonth);
    return { from: bounds.start, to: bounds.end, preset: "custom" };
  }
  const length = dayCount(range.from, range.to);
  if (length < 1) return null;
  const to = shift(range.from, -1);
  const from = shift(to, 1 - length);
  return { from, to, preset: "custom" };
}

export function resolveRange(
  params: PageQuery,
  today: string,
): { range: DateRange; invalid: string[] } {
  const invalid: string[] = [];
  const presetValue = first(params.range);
  const preset = insightsPreset.safeParse(presetValue).data ?? (presetValue ? undefined : "30d");
  if (presetValue && !preset) invalid.push("range");

  const fromParam = civil(first(params.from));
  const toParam = civil(first(params.to));
  if (first(params.from) && !fromParam) invalid.push("from");
  if (first(params.to) && !toParam) invalid.push("to");

  if (preset === "custom" || (fromParam && toParam && !presetValue)) {
    if (!fromParam || !toParam) {
      invalid.push("custom");
      return { range: defaultRange(today), invalid };
    }
    if (fromParam > toParam) {
      invalid.push("order");
      return { range: defaultRange(today), invalid };
    }
    if (dayCount(fromParam, toParam) > 366) {
      invalid.push("limit");
      return { range: defaultRange(today), invalid };
    }
    return { range: { from: fromParam, to: toParam, preset: "custom" }, invalid };
  }

  switch (preset ?? "30d") {
    case "7d":
      return { range: { from: shift(today, -6), to: today, preset: "7d" }, invalid };
    case "90d":
      return { range: { from: shift(today, -89), to: today, preset: "90d" }, invalid };
    case "this-month": {
      const bounds = monthBounds(today);
      return { range: { from: bounds.start, to: today, preset: "this-month" }, invalid };
    }
    case "last-month": {
      const bounds = monthBounds(shift(monthBounds(today).start, -1));
      return { range: { from: bounds.start, to: bounds.end, preset: "last-month" }, invalid };
    }
    default:
      return { range: defaultRange(today), invalid };
  }
}

export const defaultRange = (today: string): DateRange => ({
  from: shift(today, -29),
  to: today,
  preset: "30d",
});

export function resolveInsightsQuery(params: PageQuery, today: string): ResolvedInsightsQuery {
  const invalid: string[] = [];
  const tabValue = first(params.tab);
  const tab = insightsTab.safeParse(tabValue).data ?? "trends";
  if (tabValue && !insightsTab.safeParse(tabValue).success) invalid.push("tab");

  const { range, invalid: rangeInvalid } = resolveRange(params, today);
  invalid.push(...rangeInvalid);

  const eventRaw = first(params.eventTypeId);
  let eventTypeId: number | null = null;
  if (eventRaw) {
    const parsed = Number(eventRaw);
    if (Number.isInteger(parsed) && parsed > 0) eventTypeId = parsed;
    else invalid.push("eventTypeId");
  }

  const grainValue = first(params.grain);
  const grain = grainValue === "weekly" ? "weekly" : "daily";
  if (grainValue && grainValue !== "daily" && grainValue !== "weekly") invalid.push("grain");

  const metricValue = first(params.metric);
  const metric =
    metricValue === "completed" || metricValue === "rescheduled" || metricValue === "cancelled"
      ? metricValue
      : "created";
  if (
    metricValue &&
    metricValue !== "created" &&
    metricValue !== "completed" &&
    metricValue !== "rescheduled" &&
    metricValue !== "cancelled"
  ) {
    invalid.push("metric");
  }

  const hoursFrom = parseHour(first(params.hoursFrom), 9);
  const hoursTo = parseHour(first(params.hoursTo), 18);
  if (first(params.hoursFrom) && hoursFrom === null) invalid.push("hoursFrom");
  if (first(params.hoursTo) && hoursTo === null) invalid.push("hoursTo");

  return {
    tab,
    range,
    previous: previousRange(range),
    eventTypeId,
    grain,
    metric,
    hoursFrom: hoursFrom ?? 9,
    hoursTo: hoursTo ?? 18,
    meetingUid: first(params.meeting)?.trim() || null,
    invalid,
  };
}

function parseHour(value: string | undefined, fallback: number) {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 23) return null;
  return parsed;
}

export function rangeBounds(range: DateRange, zone: string) {
  return {
    start: midnight(range.from, zone),
    end: midnight(shift(range.to, 1), zone),
  };
}

export function rangeLabel(range: DateRange) {
  const from = dayjs.utc(range.from);
  const to = dayjs.utc(range.to);
  if (range.from === range.to) return from.format("MMM D, YYYY");
  if (from.year() === to.year() && from.month() === to.month()) {
    return `${from.format("MMM D")} – ${to.format("D, YYYY")}`;
  }
  if (from.year() === to.year()) return `${from.format("MMM D")} – ${to.format("MMM D, YYYY")}`;
  return `${from.format("MMM D, YYYY")} – ${to.format("MMM D, YYYY")}`;
}

export function presetLabel(preset: InsightsPreset) {
  return {
    "7d": "Last 7 days",
    "30d": "Last 30 days",
    "90d": "Last 90 days",
    "this-month": "This month",
    "last-month": "Last month",
    custom: "Custom range",
  }[preset];
}

export function inHalfOpen(time: number, start: number, end: number) {
  return time >= start && time < end;
}

export { localDate, midnight, shift };
