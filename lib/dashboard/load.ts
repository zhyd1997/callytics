import "server-only";
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import {
  getDashboardNow,
  getDashboardToken,
  withDashboardRequest,
} from "@/lib/auth/dashboard-access";
import { fetchCalProfile, CalRequestError } from "@/lib/dal/calProfile";
import { CalBookingsApiError } from "@/lib/dal/calBookings";
import { fetchBookingRange } from "@/lib/dal/overview";
import {
  fetchAverageDuration,
  fetchEventTrends,
  fetchEventTypes,
  fetchInsightsBookings,
  fetchKpiStats,
} from "@/lib/dal/insights";
import { fetchDefaultSchedule } from "@/lib/dal/schedules";
import { classifyDashboardLoadError, shouldLogDashboardFailure } from "@/lib/dashboard-errors";
import { buildInsights } from "@/lib/dto/insights/build";
import { insightsFilterModel } from "@/lib/dto/insights/filters";
import { logOptional } from "@/lib/dto/insights/optional";
import { buildOverview } from "@/lib/dto/overviewBuild";
import { createLogger, errorClassName } from "@/lib/logger/server";
import type { InsightsLoaders } from "@/lib/dto/insights/types";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import { pageQueryKey, parsePageQueryKey } from "./query";

const dashboardLogger = createLogger({ module: "dashboard" });

export type DashboardLoadFailure = {
  kind: "error";
  reconnect: boolean;
  limited: boolean;
};

async function withDashboardLoad<T>(operation: "overview" | "insights" | "profile", load: () => Promise<T>) {
  const started = Date.now();
  try {
    return { kind: "ok" as const, data: await load() };
  } catch (error) {
    unstable_rethrow(error);
    const classified = classifyDashboardLoadError(error);
    if (shouldLogDashboardFailure(error)) {
      const calError =
        error instanceof CalRequestError || error instanceof CalBookingsApiError ? error : undefined;
      dashboardLogger.error({
        event: "dashboard.load.failed",
        operation,
        ...(classified.code && { code: classified.code }),
        ...(typeof classified.status === "number" && { status: classified.status }),
        ...(typeof calError?.upstreamStatus === "number" && {
          upstreamStatus: calError.upstreamStatus,
        }),
        ...(calError?.endpoint && { endpoint: calError.endpoint }),
        ...(calError?.apiVersion && { apiVersion: calError.apiVersion }),
        ...(calError && "pageCount" in calError && typeof calError.pageCount === "number"
          ? { pageCount: calError.pageCount }
          : {}),
        durationMs: Date.now() - started,
        errorClass: errorClassName(error),
      });
    }
    return {
      kind: "error" as const,
      reconnect: classified.reconnect,
      limited: classified.limited,
    };
  }
}

export const loadDashboardProfile = cache(async () =>
  withDashboardRequest(async () => {
    const token = await getDashboardToken();
    return fetchCalProfile(token);
  }),
);

const loadDashboardOverviewByKey = cache(async (key: string) =>
  withDashboardRequest(() =>
    withDashboardLoad("overview", async () => {
      const token = await getDashboardToken();
      const profile = await loadDashboardProfile();
      return buildOverview(profile, parsePageQueryKey(key), getDashboardNow(), (query) =>
        fetchBookingRange(token, query),
      );
    }),
  ),
);

export function loadDashboardOverview(params: PageQuery) {
  return loadDashboardOverviewByKey(pageQueryKey(params));
}

const loadDashboardInsightsByKey = cache(async (key: string) =>
  withDashboardRequest(() =>
    withDashboardLoad("insights", async () => {
      const token = await getDashboardToken();
      const profile = await loadDashboardProfile();
      const params = parsePageQueryKey(key);
      const load: InsightsLoaders = {
        bookings: (query) => fetchInsightsBookings(token, query),
        eventTypes: logOptional("event-types.list", () => loadDashboardEventTypes()),
        kpi: logOptional("insights.kpi", (body) => fetchKpiStats(token, body)),
        trends: logOptional("insights.trends", (body) => fetchEventTrends(token, body)),
        duration: logOptional("insights.duration", (body) => fetchAverageDuration(token, body)),
        schedule: logOptional("schedules.default", () => fetchDefaultSchedule(token, profile)),
      };
      return buildInsights(profile, params, getDashboardNow(), load);
    }),
  ),
);

export function loadDashboardInsights(params: PageQuery) {
  return loadDashboardInsightsByKey(pageQueryKey(params));
}

export const loadDashboardEventTypes = cache(async () =>
  withDashboardRequest(async () => {
    const token = await getDashboardToken();
    return fetchEventTypes(token);
  }),
);

const loadDashboardInsightsFiltersByKey = cache(async (key: string) =>
  withDashboardRequest(() =>
    withDashboardLoad("insights", async () => {
      const profile = await loadDashboardProfile();
      const params = parsePageQueryKey(key);
      const now = getDashboardNow();
      try {
        const types = await loadDashboardEventTypes();
        return insightsFilterModel(profile, params, now, types);
      } catch {
        const insights = await loadDashboardInsights(params);
        if (insights.kind === "ok") {
          return {
            range: insights.data.range,
            rangeLabel: insights.data.rangeLabel,
            eventTypeId: insights.data.eventTypeId,
            eventTypes: insights.data.eventTypes,
          };
        }
        return insightsFilterModel(profile, params, now, null);
      }
    }),
  ),
);

export function loadDashboardInsightsFilters(params: PageQuery) {
  return loadDashboardInsightsFiltersByKey(pageQueryKey(params));
}
