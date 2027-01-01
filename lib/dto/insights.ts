import { fetchCalProfile } from "@/lib/dal/calProfile";
import { CalRequestError } from "@/lib/dal/calProfile";
import {
  fetchEventTypes, fetchInsightsBookings, fetchKpiStats, fetchEventTrends, fetchAverageDuration,
} from "@/lib/dal/insights";
import { fetchDefaultSchedule } from "@/lib/dal/schedules";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import { createLogger } from "@/lib/logger/server";
import { buildInsights } from "./insights/build";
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

const insightsLogger = createLogger({ module: "insights", provider: "calcom" });

function logOptional<A extends unknown[], T>(label: string, load: (...args: A) => Promise<T>) {
  return async (...args: A) => {
    try {
      return await load(...args);
    } catch (error) {
      const status = error instanceof CalRequestError ? error.status : undefined;
      if (status === 401 || status === 403 || status === 404) {
        insightsLogger.warn({
          event: "insights.endpoint.unavailable",
          operation: label,
          endpoint: label.split(".")[0],
          status,
          reason: "permission-or-missing",
        });
      } else {
        insightsLogger.warn({
          event: "insights.endpoint.failed",
          operation: label,
          endpoint: label.split(".")[0],
          ...(typeof status === "number" && { status }),
          reason: "fallback",
        });
      }
      throw error;
    }
  };
}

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
