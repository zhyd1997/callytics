import "server-only";
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { getDashboardToken, withDashboardRequest } from "@/lib/auth/dashboard-access";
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
import { buildOverview } from "@/lib/dto/overviewBuild";
import { rangeLabel, resolveInsightsQuery } from "@/lib/insights/range";
import { createLogger, errorClassName } from "@/lib/logger/server";
import { localDate } from "@/modules/dashboard/overview/model";
import type { EventTypeOption, InsightsFilterModel, InsightsLoaders } from "@/lib/dto/insights/types";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import { pageQueryKey, parsePageQueryKey } from "./query";

const dashboardLogger = createLogger({ module: "dashboard" });
const insightsLogger = createLogger({ module: "insights", provider: "calcom" });

export type DashboardLoadFailure = {
  kind: "error";
  reconnect: boolean;
  limited: boolean;
};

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
      return buildOverview(profile, parsePageQueryKey(key), Date.now(), (query) =>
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
      return buildInsights(profile, params, Date.now(), load);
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
      const now = Date.now();
      const zone = profile.timeZone || "UTC";
      const today = localDate(now, zone);
      const query = resolveInsightsQuery(params, today);
      let eventTypes: EventTypeOption[] = [];
      try {
        const types = await loadDashboardEventTypes();
        eventTypes = types
          .map((type) => ({
            id: type.id,
            name: type.title?.trim() || type.slug?.replace(/[-_]/g, " ") || `Event type ${type.id}`,
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
      } catch {
        const insights = await loadDashboardInsights(params);
        if (insights.kind === "ok") eventTypes = insights.data.eventTypes;
      }
      if (query.eventTypeId !== null && !eventTypes.some((type) => type.id === query.eventTypeId)) {
        eventTypes = [
          ...eventTypes,
          { id: query.eventTypeId, name: `Event type ${query.eventTypeId}` },
        ].sort((a, b) => a.name.localeCompare(b.name));
      }
      return {
        range: query.range,
        rangeLabel: rangeLabel(query.range),
        eventTypeId: query.eventTypeId,
        eventTypes,
      } satisfies InsightsFilterModel;
    }),
  ),
);

export function loadDashboardInsightsFilters(params: PageQuery) {
  return loadDashboardInsightsFiltersByKey(pageQueryKey(params));
}
