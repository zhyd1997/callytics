import { z } from "zod";
import { BOOKING_DETAIL_VERSION, CAL_API_BASE_URL, CAL_BOOKINGS_ENDPOINT } from "@/constants/oauth";
import { ErrorCode } from "@/lib/errors";
import { bookingRecord } from "@/lib/schemas/bookings";
import { CalRequestError, getCalJson } from "./calProfile";

export const bookingUid = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const detail = bookingRecord.pick({ uid: true, status: true, start: true, end: true }).extend({
  hosts: z.array(z.object({ id: z.number().int() })),
  attendees: z.array(z.object({})).nullish(),
  createdAt: z.iso.datetime({ offset: true }).nullish(),
});
const payload = z.object({ status: z.literal("success"), data: z.union([detail, z.array(detail)]) });

export async function fetchBookingDetail(
  token: string, uid: string, accountId: number, fetchImpl = fetch,
) {
  const url = `${CAL_API_BASE_URL}${CAL_BOOKINGS_ENDPOINT}/${bookingUid.parse(uid)}`;
  const raw = await getCalJson(url, token, fetchImpl, BOOKING_DETAIL_VERSION, {
    operation: "booking.get", endpoint: "booking",
  });
  const parsed = payload.safeParse(raw);
  if (!parsed.success) {
    throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, {
      operation: "booking.get",
      method: "GET",
      endpoint: "booking",
      apiVersion: BOOKING_DETAIL_VERSION,
    });
  }
  const data = parsed.data.data;
  const row = (Array.isArray(data) ? data : [data]).find((entry) =>
    entry.uid === uid && entry.hosts.some((host) => host.id === accountId),
  );
  if (!row) return null;
  return {
    status: row.status,
    start: Date.parse(row.start),
    end: Date.parse(row.end),
    guests: row.attendees?.length ?? null,
    created: row.createdAt ? Date.parse(row.createdAt) : null,
  };
}
