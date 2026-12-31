import { z } from "zod";
import type { InsightsFilterBody } from "@/lib/dal/insights";
import type { AverageDurationPoint, EventTrendPoint, KpiStats } from "@/lib/schemas/insights";
import { startOfWeek } from "@/modules/dashboard/overview/model";
import { buildSeries, compareCounts } from "./aggregate";
import { eachDate, type DateRange } from "./range";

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
function parseLabel(label: string, year?: string) {
  if (civil.safeParse(label).success) return label;
  const dated = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/.exec(label);
  const short = year ? /^([A-Z][a-z]{2}) (\d{1,2})$/.exec(label) : null;
  const match = dated ?? short;
  if (!match) return null;
  const month = String(1 + months.indexOf(match[1])).padStart(2, "0");
  return civil.safeParse(`${dated ? match[3] : year}-${month}-${match[2].padStart(2, "0")}`).data ?? null;
}

function indexDays<T extends { formattedDateFull: string }>(rows: T[], from: string, to: string) {
  const days = new Map<string, T>();
  const year = from.slice(0, 4) === to.slice(0, 4) ? from.slice(0, 4) : undefined;
  for (const row of rows) {
    const date = parseLabel(row.formattedDateFull, year);
    if (!date || date < from || date > to || days.has(date)) return null;
    days.set(date, row);
  }
  return days;
}

export function officialCreated(
  kpi: KpiStats,
  rows: EventTrendPoint[],
  { range, previous, grain }: { range: DateRange; previous: DateRange | null; grain: "daily" | "weekly" },
  zone: string,
  weekStart: number,
) {
  if (!previous || kpi.empty) return null;
  const days = indexDays(rows, previous.from, range.to);
  if (!days || days.size !== eachDate(previous.from, range.to).length) return null;
  const currentValues = new Map<string, number>();
  const previousValues = new Map<string, number>();
  let current = 0, prior = 0;
  for (const [date, row] of days) {
    const key = grain === "weekly" ? startOfWeek(date, weekStart) : date;
    const values = date < range.from ? previousValues : currentValues;
    values.set(key, (values.get(key) ?? 0) + row.Created);
    if (date < range.from) prior += row.Created;
    else current += row.Created;
  }
  if (current !== kpi.created.count) return null;

  // The selected previous month can differ from the provider's comparison range.
  return {
    created: compareCounts(kpi.created.count, prior),
    series: buildSeries({ current: range, previous, grain, zone, weekStart, currentValues, previousValues }),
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
