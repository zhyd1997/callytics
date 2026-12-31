import { CAL_API_BASE_URL, CAL_BOOKINGS_ENDPOINT, OVERVIEW_BOOKINGS_VERSION } from "@/constants/oauth";
import { overviewQuery, overviewPage, type OverviewQuery, type Booking } from "@/lib/schemas/overview";
import { getCalJson, CalRequestError } from "./calProfile";
import { ErrorCode } from "@/lib/errors";
import { createLogger } from "@/lib/logger/server";

const calLogger = createLogger({ module: "calcom", provider: "calcom" });

const PAGE_LIMIT = 100;

export async function fetchBookingRange(token: string, query: OverviewQuery, fetchImpl = fetch) {
  const params = new URLSearchParams({ limit: "50" });
  for (const [key, value] of Object.entries(overviewQuery.parse(query))) {
    if (value !== undefined) params.set(key, value);
  }

  const seen = new Set<string>();
  const bookings = new Map<string, Booking>();
  const started = Date.now();

  for (let page = 0; page < PAGE_LIMIT; page++) {
    const url = `${CAL_API_BASE_URL}${CAL_BOOKINGS_ENDPOINT}?${params}`;
    const result = overviewPage.safeParse(
      await getCalJson(url, token, fetchImpl, OVERVIEW_BOOKINGS_VERSION, {
        operation: "bookings.overview",
        endpoint: "bookings",
      }),
    );
    if (!result.success) {
      throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, {
        operation: "bookings.overview",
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
        operation: "bookings.overview",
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
        operation: "bookings.overview",
        method: "GET",
        endpoint: "bookings",
        apiVersion: OVERVIEW_BOOKINGS_VERSION,
        durationMs: Date.now() - started,
        pageCount: page + 1,
      });
    }
    if (seen.has(nextCursor)) {
      throw new CalRequestError(502, ErrorCode.CAL_PAGINATION_CURSOR_REPEATED, {
        operation: "bookings.overview",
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
    operation: "bookings.overview",
    method: "GET",
    endpoint: "bookings",
    apiVersion: OVERVIEW_BOOKINGS_VERSION,
    durationMs: Date.now() - started,
    pageCount: PAGE_LIMIT,
  });
}
