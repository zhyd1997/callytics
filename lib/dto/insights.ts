import { fetchCalProfile } from "@/lib/dal/calProfile";
import {
  fetchEventTypes, fetchInsightsBookings, fetchKpiStats, fetchEventTrends, fetchAverageDuration,
} from "@/lib/dal/insights";
import { fetchDefaultSchedule } from "@/lib/dal/schedules";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import { buildInsights } from "./insights/build";
import { logOptional } from "./insights/optional";
import type { InsightsLoaders } from "./insights/types";

export type {
  EventTypeOption,
  InsightsFilterModel,
  InsightsView,
  PatternsView,
  TimeZonesView,
  TrendsView,
} from "./insights/types";
export { buildInsights } from "./insights/build";
export { catalogFrom, eventTypeOptions } from "./insights/assemble";

export async function loadInsights(
  token: string,
  params: PageQuery,
  now = Date.now(),
  fetchImpl = fetch,
) {
  const profile = await fetchCalProfile(token, fetchImpl);
  const load: InsightsLoaders = {
    bookings: (query) => fetchInsightsBookings(token, query, fetchImpl),
    eventTypes: logOptional("event-types.list", () => fetchEventTypes(token, fetchImpl)),
    kpi: logOptional("insights.kpi", (body) => fetchKpiStats(token, body, fetchImpl)),
    trends: logOptional("insights.trends", (body) => fetchEventTrends(token, body, fetchImpl)),
    duration: logOptional("insights.duration", (body) => fetchAverageDuration(token, body, fetchImpl)),
    schedule: logOptional("schedules.default", () => fetchDefaultSchedule(token, profile, fetchImpl)),
  };
  return buildInsights(profile, params, now, load);
}
