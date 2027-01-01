import { officialDuration } from "@/lib/insights/official";
import { utilization, type ScheduleHours } from "@/lib/insights/utilization";
import {
  averageDurationSeries,
  eligibleMeetings,
  formatHours,
  formatMinutes,
  heatmap,
  heatmapObservation,
  meetingTotals,
  rankDurationByEventType,
} from "@/lib/insights/aggregate";
import { rangeBounds } from "@/lib/insights/range";
import type { AverageDurationPoint, InsightsBooking } from "@/lib/schemas/insights";
import type { CalProfile } from "@/lib/types/cal";
import type { InsightsLoadPlan, PatternsView } from "./types";

export function buildPatternsView({
  profile,
  plan,
  bookings,
  catalog,
  averages,
  hours,
}: {
  profile: CalProfile;
  plan: InsightsLoadPlan;
  bookings: InsightsBooking[];
  catalog: Map<number, string>;
  averages: AverageDurationPoint[] | null;
  hours: ScheduleHours | null;
}): PatternsView {
  const { zone, query } = plan;
  const meetings = eligibleMeetings(bookings, rangeBounds(query.range, zone));
  const totals = meetingTotals(meetings);
  const heat = heatmap(meetings, zone);
  const localSeries = averageDurationSeries(meetings, query.range, zone, query.grain, profile.weekStart);
  const daily = averages && officialDuration(averages, query.range, localSeries);
  return {
    scheduledMinutes: totals.totalMinutes,
    meetings: totals.count,
    averageMinutes: totals.averageMinutes,
    scheduledLabel: formatHours(totals.totalMinutes),
    averageLabel: formatMinutes(totals.averageMinutes),
    heatmap: heat.cells,
    hours: heat.hours,
    observation: heatmapObservation(heat.peak, heat.ties, totals.count, profile.timeFormat),
    durationRanking: rankDurationByEventType(meetings, catalog),
    durationSeries: daily ?? localSeries,
    durationSource: daily ? "insights-api" : "bookings",
    schedule: hours ? utilization(hours, bookings, query.range, zone) : null,
  };
}
