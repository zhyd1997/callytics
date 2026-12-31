import { z } from "zod";
import type { InsightsFilterBody } from "@/lib/dal/insights";
import type { AverageDurationPoint, EventTrendPoint, KpiStats } from "@/lib/schemas/insights";
import { startOfWeek } from "@/modules/dashboard/overview/model";
import { buildSeries, compareCounts } from "./aggregate";
import { eachDate, type DateRange, type ResolvedInsightsQuery } from "./range";

export function insightsBody(
  range: DateRange, timeZone: string, id: "createdAt" | "startTime",
): InsightsFilterBody {
  return {
    scope: "user",
    timeZone,
    columnFilters: [{
      id, value: { type: "dr", data: { startDate: range.from, endDate: range.to, preset: "custom" } },
    }],
  };
}

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const civil = z.iso.date();

// Treat labels as calendar dates in the request time zone, never as UTC timestamps.
function parseLabel(label: string) {
  if (civil.safeParse(label).success) return label;
  const match = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/.exec(label);
  if (!match) return null;
  const month = String(1 + months.indexOf(match[1])).padStart(2, "0");
  return civil.safeParse(`${match[3]}-${month}-${match[2].padStart(2, "0")}`).data ?? null;
}

function indexDays<T extends { formattedDateFull: string }>(rows: T[], from: string, to: string) {
  const days = new Map<string, T>();
  for (const row of rows) {
    const date = parseLabel(row.formattedDateFull);
    if (!date || date < from || date > to || days.has(date)) return null;
    days.set(date, row);
  }
  return days;
}

export function officialTrends(
  kpi: KpiStats,
  rows: EventTrendPoint[],
  { range, previous, grain }: ResolvedInsightsQuery,
  zone: string,
  weekStart: number,
) {
  if (!previous || kpi.empty) return null;
  const days = indexDays(rows, previous.from, range.to);
  if (!days || days.size !== eachDate(previous.from, range.to).length) return null;
  const daily = (field: "Created" | "Completed" | "Rescheduled" | "Cancelled") => {
    const currentValues = new Map<string, number>();
    const previousValues = new Map<string, number>();
    let current = 0, prior = 0;
    for (const [date, row] of days) {
      const key = grain === "weekly" ? startOfWeek(date, weekStart) : date;
      const values = date < range.from ? previousValues : currentValues;
      values.set(key, (values.get(key) ?? 0) + row[field]);
      if (date < range.from) prior += row[field];
      else current += row[field];
    }
    return {
      current, prior,
      series: buildSeries({ current: range, previous, grain, zone, weekStart, currentValues, previousValues }),
    };
  };
  const created = daily("Created"), completed = daily("Completed");
  const rescheduled = daily("Rescheduled"), cancelled = daily("Cancelled");
  if (created.current !== kpi.created.count || completed.current !== kpi.completed.count ||
      rescheduled.current !== kpi.rescheduled.count || cancelled.current !== kpi.cancelled.count) return null;

  // The selected previous month can differ from the provider's comparison range.
  return {
    created: compareCounts(kpi.created.count, created.prior),
    completed: compareCounts(kpi.completed.count, completed.prior),
    rescheduled: compareCounts(kpi.rescheduled.count, rescheduled.prior),
    cancelled: compareCounts(kpi.cancelled.count, cancelled.prior),
    series: {
      created: created.series, completed: completed.series,
      rescheduled: rescheduled.series, cancelled: cancelled.series,
    },
    source: "insights-api" as const,
  };
}

export function officialDuration(
  rows: AverageDurationPoint[], range: DateRange,
  local: Array<{ date: string; label: string; average: number | null; count: number }>,
) {
  const days = indexDays(rows, range.from, range.to);
  if (!days || !local.some((day) => day.count)) return null;
  for (const day of local) {
    const value = days.get(day.date)?.Average;
    if (day.count ? value === undefined || value < 0 : !!value) return null;
  }
  return local.map((day) => ({ ...day, average: day.count ? days.get(day.date)!.Average : null }));
}
