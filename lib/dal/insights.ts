import {
  CAL_API_BASE_URL,
  CAL_BOOKINGS_ENDPOINT,
  CAL_EVENT_TYPES_ENDPOINT,
  CAL_INSIGHTS_DURATION_ENDPOINT,
  CAL_INSIGHTS_KPI_ENDPOINT,
  CAL_INSIGHTS_TRENDS_ENDPOINT,
  EVENT_TYPES_VERSION,
  OVERVIEW_BOOKINGS_VERSION,
} from "@/constants/oauth";
import { CalRequestError, getCalJson } from "@/lib/dal/calProfile";
import { classifyBodyFailure, classifyFetchFailure, ErrorCode } from "@/lib/errors";
import { createLogger } from "@/lib/logger/server";
import {
  averageDurationPayload,
  eventTrendsPayload,
  eventTypesPayload,
  insightsPage,
  insightsQuery,
  kpiStatsPayload,
  type AverageDurationPoint,
  type EventTrendPoint,
  type EventTypeRecord,
  type InsightsBooking,
  type InsightsQuery,
  type KpiStats,
} from "@/lib/schemas/insights";

const calLogger = createLogger({ module: "calcom", provider: "calcom" });
const PAGE_LIMIT = 100;

export async function fetchInsightsBookings(
  token: string,
  query: InsightsQuery,
  fetchImpl = fetch,
) {
  const params = new URLSearchParams({ limit: "50" });
  for (const [key, value] of Object.entries(insightsQuery.parse(query))) {
    if (value !== undefined) params.set(key, value);
  }

  const seen = new Set<string>();
  const bookings = new Map<string, InsightsBooking>();
  const started = Date.now();

  for (let page = 0; page < PAGE_LIMIT; page++) {
    const url = `${CAL_API_BASE_URL}${CAL_BOOKINGS_ENDPOINT}?${params}`;
    const result = insightsPage.safeParse(
      await getCalJson(url, token, fetchImpl, OVERVIEW_BOOKINGS_VERSION, {
        operation: "bookings.insights",
        endpoint: "bookings",
      }),
    );
    if (!result.success) {
      throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, {
        operation: "bookings.insights",
        method: "GET",
        endpoint: "bookings",
        apiVersion: OVERVIEW_BOOKINGS_VERSION,
        durationMs: Date.now() - started,
        pageCount: page + 1,
      });
    }
    for (const entry of result.data.data) bookings.set(entry.uid, entry);
    const { hasMore, nextCursor } = result.data.pagination;
    if (!hasMore) {
      calLogger.debug({
        event: "cal.api.pagination.completed",
        operation: "bookings.insights",
        method: "GET",
        endpoint: "bookings",
        apiVersion: OVERVIEW_BOOKINGS_VERSION,
        pageCount: page + 1,
        durationMs: Date.now() - started,
      });
      return [...bookings.values()];
    }
    if (!nextCursor?.trim()) {
      throw new CalRequestError(502, ErrorCode.CAL_PAGINATION_CURSOR_MISSING, {
        operation: "bookings.insights",
        method: "GET",
        endpoint: "bookings",
        apiVersion: OVERVIEW_BOOKINGS_VERSION,
        durationMs: Date.now() - started,
        pageCount: page + 1,
      });
    }
    if (seen.has(nextCursor)) {
      throw new CalRequestError(502, ErrorCode.CAL_PAGINATION_CURSOR_REPEATED, {
        operation: "bookings.insights",
        method: "GET",
        endpoint: "bookings",
        apiVersion: OVERVIEW_BOOKINGS_VERSION,
        durationMs: Date.now() - started,
        pageCount: page + 1,
      });
    }
    seen.add(nextCursor);
    params.set("cursor", nextCursor);
  }

  throw new CalRequestError(502, ErrorCode.CAL_PAGINATION_LIMIT_EXCEEDED, {
    operation: "bookings.insights",
    method: "GET",
    endpoint: "bookings",
    apiVersion: OVERVIEW_BOOKINGS_VERSION,
    durationMs: Date.now() - started,
    pageCount: PAGE_LIMIT,
  });
}

export async function fetchEventTypes(token: string, fetchImpl = fetch) {
  const result = eventTypesPayload.safeParse(
    await getCalJson(CAL_EVENT_TYPES_ENDPOINT, token, fetchImpl, EVENT_TYPES_VERSION, {
      operation: "event-types.list",
      endpoint: "event-types",
    }),
  );
  if (!result.success) {
    throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, {
      operation: "event-types.list",
      method: "GET",
      endpoint: "event-types",
      apiVersion: EVENT_TYPES_VERSION,
    });
  }
  return result.data.data;
}

async function postCalJson(
  url: string,
  token: string,
  body: unknown,
  fetchImpl: typeof fetch,
  meta: { operation: string; endpoint: string },
) {
  const started = Date.now();
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
      redirect: "error",
    });
  } catch (error) {
    throw new CalRequestError(502, classifyFetchFailure(error), {
      ...meta,
      method: "POST",
      durationMs: Date.now() - started,
    });
  }

  if (!response.ok) {
    throw new CalRequestError(response.status, ErrorCode.CAL_API_REQUEST_FAILED, {
      ...meta,
      method: "POST",
      durationMs: Date.now() - started,
      upstreamStatus: response.status,
    });
  }

  try {
    const payload = (await response.json()) as unknown;
    calLogger.debug({
      event: "cal.api.request.succeeded",
      operation: meta.operation,
      method: "POST",
      endpoint: meta.endpoint,
      upstreamStatus: response.status,
      durationMs: Date.now() - started,
    });
    return payload;
  } catch (error) {
    throw new CalRequestError(502, classifyBodyFailure(error), {
      ...meta,
      method: "POST",
      durationMs: Date.now() - started,
      upstreamStatus: response.status,
    });
  }
}

export type InsightsFilterBody = {
  scope: "user";
  timeZone: string;
  columnFilters: Array<{
    id: "createdAt" | "startTime";
    value: {
      type: "dr";
      data: { startDate: string; endDate: string; preset: "custom" };
    };
  }>;
};

export async function fetchKpiStats(token: string, body: InsightsFilterBody, fetchImpl = fetch) {
  const result = kpiStatsPayload.safeParse(
    await postCalJson(CAL_INSIGHTS_KPI_ENDPOINT, token, body, fetchImpl, {
      operation: "insights.kpi",
      endpoint: "insights",
    }),
  );
  if (!result.success) {
    throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, {
      operation: "insights.kpi",
      method: "POST",
      endpoint: "insights",
    });
  }
  return result.data.data;
}

export async function fetchEventTrends(token: string, body: InsightsFilterBody, fetchImpl = fetch) {
  const result = eventTrendsPayload.safeParse(
    await postCalJson(CAL_INSIGHTS_TRENDS_ENDPOINT, token, body, fetchImpl, {
      operation: "insights.trends",
      endpoint: "insights",
    }),
  );
  if (!result.success) {
    throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, {
      operation: "insights.trends",
      method: "POST",
      endpoint: "insights",
    });
  }
  return result.data.data;
}

export async function fetchAverageDuration(
  token: string,
  body: InsightsFilterBody,
  fetchImpl = fetch,
) {
  const result = averageDurationPayload.safeParse(
    await postCalJson(CAL_INSIGHTS_DURATION_ENDPOINT, token, body, fetchImpl, {
      operation: "insights.duration",
      endpoint: "insights",
    }),
  );
  if (!result.success) {
    throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, {
      operation: "insights.duration",
      method: "POST",
      endpoint: "insights",
    });
  }
  return result.data.data;
}

export type { AverageDurationPoint, EventTrendPoint, EventTypeRecord, InsightsBooking, KpiStats };
