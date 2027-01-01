import { clockComparison, eligibleMeetings, zoneRows } from "@/lib/insights/aggregate";
import { localDate, rangeBounds } from "@/lib/insights/range";
import type { InsightsBooking } from "@/lib/schemas/insights";
import type { CalProfile } from "@/lib/types/cal";
import type { BuildResult, InsightsLoadPlan, TimeZonesView } from "./types";

function meetingOptions(
  meetings: readonly InsightsBooking[],
  zone: string,
  selectedUid: string | null,
) {
  const options = meetings.slice(0, 40).map((booking) => ({
    uid: booking.uid,
    label: `${localDate(Date.parse(booking.start), zone)} · ${booking.eventType?.title || booking.eventType?.slug || "Meeting"}`,
  }));
  const selected = selectedUid ? meetings.find((booking) => booking.uid === selectedUid) : undefined;
  if (selected && !options.some((item) => item.uid === selected.uid)) {
    options.push({
      uid: selected.uid,
      label: `${localDate(Date.parse(selected.start), zone)} · ${selected.eventType?.title || selected.eventType?.slug || "Meeting"}`,
    });
  }
  const fallback = meetings.find((booking) =>
    (booking.attendees ?? []).some((attendee) => attendee.timeZone),
  );
  if (fallback && !options.some((item) => item.uid === fallback.uid)) {
    options.push({
      uid: fallback.uid,
      label: `${localDate(Date.parse(fallback.start), zone)} · ${fallback.eventType?.title || fallback.eventType?.slug || "Meeting"}`,
    });
  }
  return options;
}

export function buildTimeZonesView({
  profile,
  plan,
  bookings,
}: {
  profile: CalProfile;
  plan: InsightsLoadPlan;
  bookings: InsightsBooking[];
}): BuildResult<TimeZonesView> {
  const { zone, query } = plan;
  const notices: string[] = [];
  const meetings = eligibleMeetings(bookings, rangeBounds(query.range, zone));
  const zones = zoneRows(meetings, query.hoursFrom, query.hoursTo);
  if (zones.missing || zones.invalid) {
    notices.push(
      `${zones.missing + zones.invalid} guest-booking observation${zones.missing + zones.invalid === 1 ? "" : "s"} lacked a valid IANA time zone and ${zones.missing + zones.invalid === 1 ? "was" : "were"} excluded from the denominator.`,
    );
  }
  return {
    view: {
      zones: zones.rows.length,
      guestBookings: zones.valid,
      outside: zones.outside,
      outsideShare: zones.valid ? Math.round((zones.outside / zones.valid) * 100) : null,
      missing: zones.missing,
      invalid: zones.invalid,
      rows: zones.rows,
      clocks: clockComparison({
        meetings,
        hostZone: zone,
        timeFormat: profile.timeFormat,
        meetingUid: query.meetingUid,
      }),
      meetings: meetingOptions(meetings, zone, query.meetingUid),
    },
    notices,
  };
}
