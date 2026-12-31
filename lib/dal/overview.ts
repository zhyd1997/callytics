import { CAL_API_BASE_URL, CAL_BOOKINGS_ENDPOINT, OVERVIEW_BOOKINGS_VERSION } from "@/constants/oauth";
import { overviewQuery, overviewPage, type OverviewQuery, type Booking } from "@/lib/schemas/overview";
import { getCalJson, CalRequestError } from "./calProfile";

export async function fetchBookingRange(token: string, query: OverviewQuery, fetchImpl = fetch) {
  const params = new URLSearchParams({ limit: "50" });
  for (const [key, value] of Object.entries(overviewQuery.parse(query))) {
    if (value !== undefined) params.set(key, value);
  }

  const seen = new Set<string>();
  const bookings = new Map<string, Booking>();
  for (let page = 0; page < 100; page++) {
    const url = `${CAL_API_BASE_URL}${CAL_BOOKINGS_ENDPOINT}?${params}`;
    const result = overviewPage.safeParse(
      await getCalJson(url, token, fetchImpl, OVERVIEW_BOOKINGS_VERSION),
    );
    if (!result.success) throw new CalRequestError(502);
    for (const entry of result.data.data) bookings.set(entry.uid, entry);
    const { hasMore, nextCursor } = result.data.pagination;
    if (!hasMore) return [...bookings.values()];
    if (!nextCursor?.trim() || seen.has(nextCursor)) break;
    seen.add(nextCursor);
    params.set("cursor", nextCursor);
  }
  throw new CalRequestError(502);
}
