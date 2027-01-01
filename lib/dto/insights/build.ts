import { insightsBody } from "@/lib/insights/official";
import type { CalProfile } from "@/lib/types/cal";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import { assembleInsights } from "./assemble";
import { insightsLoadPlan } from "./plan";
import type { InsightsLoaders, InsightsSyncLoaders, InsightsView } from "./types";

async function optional<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch {
    return null;
  }
}

export async function buildInsights(
  profile: CalProfile,
  params: PageQuery,
  now: number,
  load: InsightsLoaders,
): Promise<InsightsView> {
  const plan = insightsLoadPlan(profile, params, now);
  const { kpi, trends, duration, schedule, eventTypes: listTypes } = load;
  const useTrends = plan.isTrends && plan.unfilteredView && !!kpi && !!trends;
  const [loadedEventTypes, initial, extraStart, extraUpdated, stats, rows, averages, hours] =
    await Promise.all([
      listTypes ? optional(listTypes) : null,
      load.bookings(plan.isTrends ? plan.createdBounds : plan.startQuery),
      plan.isTrends ? load.bookings(plan.startQuery) : Promise.resolve([]),
      plan.isTrends ? load.bookings(plan.updatedQuery) : Promise.resolve([]),
      useTrends ? optional(() => kpi(insightsBody(plan.query.range, plan.zone, "createdAt"))) : null,
      useTrends ? optional(() => trends(insightsBody(plan.span, plan.zone, "createdAt"))) : null,
      plan.isPatterns && plan.unfilteredView && plan.query.grain === "daily" && duration
        ? optional(() => duration(insightsBody(plan.query.range, plan.zone, "startTime")))
        : null,
      plan.isPatterns && schedule ? optional(schedule) : null,
    ]);
  return assembleInsights(profile, now, plan, {
    loadedEventTypes,
    raw: initial.concat(extraStart, extraUpdated),
    stats,
    rows,
    averages,
    hours,
  });
}

export function buildInsightsSync(
  profile: CalProfile,
  params: PageQuery,
  now: number,
  load: InsightsSyncLoaders,
): InsightsView {
  const plan = insightsLoadPlan(profile, params, now);
  const loadedEventTypes = load.eventTypes ? load.eventTypes() : null;
  const initial = load.bookings(plan.isTrends ? plan.createdBounds : plan.startQuery);
  const extraPages = plan.isTrends
    ? [load.bookings(plan.startQuery), load.bookings(plan.updatedQuery)]
    : [];
  const hours = plan.isPatterns && load.schedule ? load.schedule() : null;
  return assembleInsights(profile, now, plan, {
    loadedEventTypes,
    raw: initial.concat(...extraPages),
    stats: null,
    rows: null,
    averages: null,
    hours,
  });
}
