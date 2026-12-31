import type { z } from "zod";
import { fetchBookingPages } from "./bookingPages";
import {
  CAL_EVENT_TYPES_ENDPOINT,
  CAL_INSIGHTS_DURATION_ENDPOINT,
  CAL_INSIGHTS_KPI_ENDPOINT,
  CAL_INSIGHTS_TRENDS_ENDPOINT,
  EVENT_TYPES_VERSION,
} from "@/constants/oauth";
import { CalRequestError, getCalJson } from "@/lib/dal/calProfile";
import { classifyBodyFailure, classifyFetchFailure, ErrorCode } from "@/lib/errors";
import { createLogger } from "@/lib/logger/server";
import {
  averageDurationPayload,
  eventTrendsPayload,
  eventTypesPayload,
  insightsRequestBody,
  kpiStatsPayload,
  type AverageDurationPoint,
  type EventTrendPoint,
  type EventTypeRecord,
  type InsightsBooking,
  type InsightsQuery,
  type KpiStats,
} from "@/lib/schemas/insights";

const calLogger = createLogger({ module: "calcom", provider: "calcom" });

export function fetchInsightsBookings(token: string, query: InsightsQuery, fetchImpl = fetch) {
  return fetchBookingPages(token, query, "bookings.insights", fetchImpl);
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
  body: InsightsFilterBody,
  fetchImpl: typeof fetch,
  meta: { operation: string; endpoint: string },
) {
  const parsedBody = insightsRequestBody.safeParse(body);
  if (!parsedBody.success) {
    throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, {
      ...meta,
      method: "POST",
    });
  }
  const payloadBody = parsedBody.data;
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
      body: JSON.stringify(payloadBody),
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

export type InsightsFilterBody = z.infer<typeof insightsRequestBody>;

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
