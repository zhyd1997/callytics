import { z } from "zod";
import { fetchCalProfile } from "@/lib/dal/calProfile";
import { fetchBookingRange } from "@/lib/dal/overview";
import type { Booking, OverviewQuery } from "@/lib/schemas/overview";
import type { CalProfile } from "@/lib/types/cal";
import { removeSelfMeetings } from "@/lib/utils/meetings";
import {
  localDate,
  midnight,
  shift,
  startOfWeek,
  type Meeting,
  type Overview,
  type PageQuery,
} from "@/modules/dashboard/overview/model";

function joinUrl({ location, meetingUrl }: Booking) {
  const link = location?.trim() || meetingUrl?.trim();
  if (!link || !/^https:\/\/[^/\s]/i.test(link) || /[\s\\]/.test(link)) return;
  try {
    const url = new URL(link);
    if (!url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

const date = z.iso.date().refine((value) => value >= "1900-01-01" && value < "2100-01-01");

export async function buildOverview(
  profile: CalProfile,
  params: PageQuery,
  now: number,
  load: (query: OverviewQuery) => Promise<Booking[]>,
): Promise<Overview> {
  const zone = profile.timeZone || "UTC";
  const today = localDate(now, zone);
  const week = startOfWeek(date.safeParse(params.week).data ?? today, profile.weekStart);
  const day = date.safeParse(params.day).data ?? today;
  const until = shift(week, 7);
  const inWeek = day >= week && day < until;

  async function range(from: string, to: string): Promise<Meeting[]> {
    const start = midnight(from, zone);
    const end = midnight(to, zone);
    // afterStart may be strict. beforeEnd filters by END, so include two
    // extra local days for overnight meetings, then assign by start only.
    const bookings = await load({
      afterStart: new Date(start - 1000).toISOString(),
      beforeEnd: new Date(midnight(shift(to, 2), zone)).toISOString(),
    });
    return removeSelfMeetings(bookings)
      .flatMap((item) => {
        if (item.status !== "accepted" || item.rescheduledToUid) return [];
        const begins = Date.parse(item.start);
        const ends = Date.parse(item.end);
        if (begins < start || begins >= end || ends <= begins) return [];
        const date = localDate(begins, zone);
        const typeId = item.eventTypeId ?? item.eventType?.id ?? null;
        const typeName =
          item.eventType?.title?.trim() ||
          item.eventType?.slug?.replace(/[-_]/g, " ") ||
          (typeId === null ? "Meeting" : `Event type ${typeId}`);
        return [
          {
            uid: item.uid,
            title: item.title?.trim() || typeName,
            date,
            start: begins,
            end: ends,
            typeId,
            typeName,
            minutes: item.duration ?? Math.round((ends - begins) / 60000),
            join: date === day && ends > now ? joinUrl(item) : undefined,
          },
        ];
      })
      .sort((a, b) => a.start - b.start);
  }

  const [meetings, separateDay] = await Promise.all([
    range(week, until),
    inWeek ? undefined : range(day, shift(day, 1)),
  ]);
  return {
    name: profile.name || profile.username || "Cal.com",
    avatar: profile.avatarUrl,
    zone,
    fallback: !profile.timeZone,
    timeFormat: profile.timeFormat,
    today,
    week,
    day,
    now,
    nextMidnight: midnight(shift(today, 1), zone),
    meetings,
    separateDay,
  };
}

export async function loadOverview(
  token: string,
  params: PageQuery,
  now = Date.now(),
  fetchImpl = fetch,
) {
  const profile = await fetchCalProfile(token, fetchImpl);
  return buildOverview(profile, params, now, (query) => fetchBookingRange(token, query, fetchImpl));
}
