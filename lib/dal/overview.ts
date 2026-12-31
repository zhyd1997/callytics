import { overviewQuery, type OverviewQuery } from "@/lib/schemas/overview";
import { fetchBookingPages } from "./bookingPages";

export function fetchBookingRange(token: string, query: OverviewQuery, fetchImpl = fetch) {
  return fetchBookingPages(token, overviewQuery.parse(query), "bookings.overview", fetchImpl);
}
