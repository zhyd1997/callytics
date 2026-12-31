import assert from "node:assert/strict";
import test from "node:test";
import { fetchBookingRange } from "@/lib/dal/overview";
import { CalRequestError } from "@/lib/dal/calProfile";
import { fetchCalBookings, CalBookingsApiError } from "@/lib/dal/calBookings";
import { ErrorCode } from "@/lib/errors";
import type { Booking } from "@/lib/schemas/overview";

const slot: Booking = {
  uid: "a",
  status: "accepted",
  title: "Planning",
  duration: 30,
  start: "2026-03-08T16:00:00Z",
  end: "2026-03-08T16:30:00Z",
  eventType: null,
  meetingUrl: null,
  rescheduledToUid: null,
  location: null,
};
const query = { afterStart: slot.start, beforeEnd: slot.end };
const page = (data: Booking[], hasMore = false, nextCursor: string | null = null) => ({
  status: "success",
  data,
  pagination: { hasMore, nextCursor },
});

const mockPages = (pages: unknown[]) => {
  const fetchImpl: typeof fetch = async (url) => {
    if (String(url).includes("/bookings")) {
      const data = pages.shift();
      return data instanceof Response ? data : Response.json(data);
    }
    return Response.json({ status: "success", data: [] });
  };
  return fetchImpl;
};

test("overview pagination failures expose distinct error codes", async () => {
  await assert.rejects(
    fetchBookingRange("test", query, mockPages([page([slot], true)])),
    (error: unknown) =>
      error instanceof CalRequestError &&
      error.code === ErrorCode.CAL_PAGINATION_CURSOR_MISSING &&
      error.status === 502,
  );

  await assert.rejects(
    fetchBookingRange("test", query, mockPages([page([slot], true, "A"), page([], true, "A")])),
    (error: unknown) =>
      error instanceof CalRequestError &&
      error.code === ErrorCode.CAL_PAGINATION_CURSOR_REPEATED,
  );

  await assert.rejects(
    fetchBookingRange("test", query, mockPages([{ ...page([]), status: "error" }])),
    (error: unknown) =>
      error instanceof CalRequestError &&
      error.code === ErrorCode.CAL_API_INVALID_RESPONSE,
  );

  await assert.rejects(
    fetchBookingRange(
      "test",
      query,
      mockPages(Array.from({ length: 100 }, (_, i) => page([], true, String(i)))),
    ),
    (error: unknown) =>
      error instanceof CalRequestError &&
      error.code === ErrorCode.CAL_PAGINATION_LIMIT_EXCEEDED,
  );
});

test("legacy bookings classify invalid JSON and upstream failures", async () => {
  await assert.rejects(
    fetchCalBookings({
      accessToken: "test",
      fetchImpl: async () => new Response("not-json", { status: 200 }),
    }),
    (error: unknown) =>
      error instanceof CalBookingsApiError &&
      error.code === ErrorCode.CAL_API_INVALID_JSON,
  );

  await assert.rejects(
    fetchCalBookings({
      accessToken: "test",
      fetchImpl: async () => Response.json({ error: "denied" }, { status: 403 }),
    }),
    (error: unknown) =>
      error instanceof CalBookingsApiError &&
      error.code === ErrorCode.CAL_API_REQUEST_FAILED &&
      error.status === 403 &&
      error.details === undefined,
  );
});
