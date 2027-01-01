import { officialCreated } from "@/lib/insights/official";
import {
  buildSeries,
  compareCounts,
  countCancelled,
  countCompleted,
  countCreated,
  countRescheduled,
  createdAt,
  missingCreatedAt,
  rankCreatedByEventType,
  tallyByDate,
} from "@/lib/insights/aggregate";
import { rangeBounds, type DateRange } from "@/lib/insights/range";
import type { EventTrendPoint, InsightsBooking, KpiStats } from "@/lib/schemas/insights";
import type { CalProfile } from "@/lib/types/cal";
import type { BuildResult, InsightsLoadPlan, TrendsView } from "./types";

function createdSeries(
  bookings: InsightsBooking[],
  current: DateRange,
  previous: DateRange | null,
  zone: string,
  grain: "daily" | "weekly",
  weekStart: number,
  metric: "created" | "completed" | "rescheduled" | "cancelled",
  now: number,
) {
  const currentBounds = rangeBounds(current, zone);
  const previousBounds = previous ? rangeBounds(previous, zone) : null;
  const spec = {
    created: {
      timeOf: createdAt,
      include: () => true,
    },
    completed: {
      timeOf: (booking: InsightsBooking) => Date.parse(booking.start),
      include: (booking: InsightsBooking) => booking.status === "accepted" && !booking.rescheduledToUid && Date.parse(booking.end) <= now,
    },
    rescheduled: {
      timeOf: (booking: InsightsBooking) => createdAt(booking) ?? (booking.updatedAt ? Date.parse(booking.updatedAt) : null),
      include: (booking: InsightsBooking) => Boolean(booking.rescheduledFromUid),
    },
    cancelled: {
      timeOf: (booking: InsightsBooking) =>
        booking.updatedAt ? Date.parse(booking.updatedAt) : createdAt(booking),
      include: (booking: InsightsBooking) => booking.status === "cancelled" && !booking.rescheduledToUid,
    },
  }[metric];

  return buildSeries({
    current,
    previous,
    grain,
    weekStart,
    zone,
    currentValues: tallyByDate(bookings, currentBounds, zone, grain, weekStart, spec.timeOf, spec.include),
    previousValues: previousBounds
      ? tallyByDate(bookings, previousBounds, zone, grain, weekStart, spec.timeOf, spec.include)
      : new Map(),
  });
}

export function buildTrendsView({
  profile,
  now,
  plan,
  bookings,
  catalog,
  stats,
  rows,
}: {
  profile: CalProfile;
  now: number;
  plan: InsightsLoadPlan;
  bookings: InsightsBooking[];
  catalog: Map<number, string>;
  stats: KpiStats | null;
  rows: EventTrendPoint[] | null;
}): BuildResult<TrendsView> {
  const { zone, query } = plan;
  const notices: string[] = [];
  const remoteCreated = stats && rows
    ? officialCreated(stats, rows, query, zone, profile.weekStart)
    : null;
  const currentBounds = rangeBounds(query.range, zone);
  const previousBounds = query.previous ? rangeBounds(query.previous, zone) : null;
  const createdAtAvailable = !missingCreatedAt(bookings) || bookings.length === 0;
  if (!createdAtAvailable) {
    notices.push(remoteCreated
      ? "Bookings without creation times are excluded from the event type ranking."
      : "Some bookings are missing a creation timestamp and are omitted from Created totals.");
  }

  const ranking = rankCreatedByEventType(bookings, currentBounds, catalog);
  const breakdown = { ranking, rankingLabel: "Created by event type", createdAtAvailable };
  const created = remoteCreated?.created ?? compareCounts(
    countCreated(bookings, currentBounds),
    previousBounds ? countCreated(bookings, previousBounds) : null,
  );
  const completed = compareCounts(
    countCompleted(bookings, currentBounds, now),
    previousBounds ? countCompleted(bookings, previousBounds, now) : null,
  );
  const rescheduled = compareCounts(
    countRescheduled(bookings, currentBounds),
    previousBounds ? countRescheduled(bookings, previousBounds) : null,
  );
  const cancelled = compareCounts(
    countCancelled(bookings, currentBounds),
    previousBounds ? countCancelled(bookings, previousBounds) : null,
  );

  return {
    view: {
      created,
      completed,
      rescheduled,
      cancelled,
      series: {
        created: remoteCreated?.series ?? createdSeries(bookings, query.range, query.previous, zone, query.grain, profile.weekStart, "created", now),
        completed: createdSeries(bookings, query.range, query.previous, zone, query.grain, profile.weekStart, "completed", now),
        rescheduled: createdSeries(bookings, query.range, query.previous, zone, query.grain, profile.weekStart, "rescheduled", now),
        cancelled: createdSeries(bookings, query.range, query.previous, zone, query.grain, profile.weekStart, "cancelled", now),
      },
      ...breakdown,
      source: remoteCreated ? "mixed" : "bookings",
    },
    notices,
  };
}
