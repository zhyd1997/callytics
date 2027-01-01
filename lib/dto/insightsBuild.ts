import { utilization, type ScheduleHours } from "@/lib/insights/utilization";
import { insightsBody, officialCreated, officialDuration } from "@/lib/insights/official";
import {
  averageDurationSeries,
  buildSeries,
  clockComparison,
  compareCounts,
  countCancelled,
  countCompleted,
  countCreated,
  countRescheduled,
  createdAt,
  eligibleMeetings,
  filterBookings,
  formatHours,
  formatMinutes,
  heatmap,
  heatmapObservation,
  meetingTotals,
  missingCreatedAt,
  rankCreatedByEventType,
  rankDurationByEventType,
  tallyByDate,
  zoneRows,
  type ClockFace,
  type Comparison,
  type HeatCell,
  type RankedItem,
  type SeriesPoint,
  type ZoneRow,
} from "@/lib/insights/aggregate";
import {
  localDate,
  rangeBounds,
  rangeLabel,
  resolveInsightsQuery,
  shift,
  type DateRange,
  type ResolvedInsightsQuery,
} from "@/lib/insights/range";
import type {
  AverageDurationPoint,
  EventTrendPoint,
  InsightsBooking,
  InsightsFilterBody,
  InsightsQuery,
  KpiStats,
} from "@/lib/schemas/insights";
import type { CalProfile } from "@/lib/types/cal";
import type { PageQuery } from "@/modules/dashboard/overview/model";

export type EventTypeOption = { id: number; name: string };
export type EventTypeSource = { id: number; title?: string | null; slug?: string | null };

export type TrendsView = {
  created: Comparison;
  completed: Comparison;
  rescheduled: Comparison;
  cancelled: Comparison;
  series: Record<"created" | "completed" | "rescheduled" | "cancelled", SeriesPoint[]>;
  ranking: RankedItem[];
  rankingLabel: string;
  createdAtAvailable: boolean;
  source: "bookings" | "mixed";
};

export type PatternsView = {
  schedule: ReturnType<typeof utilization>;
  scheduledMinutes: number;
  meetings: number;
  averageMinutes: number | null;
  scheduledLabel: string;
  averageLabel: string;
  heatmap: HeatCell[];
  hours: number[];
  observation: string;
  durationRanking: RankedItem[];
  durationSeries: Array<{ date: string; label: string; average: number | null; count: number }>;
  durationSource: "insights-api" | "bookings";
};

export type TimeZonesView = {
  zones: number;
  guestBookings: number;
  outside: number;
  outsideShare: number | null;
  missing: number;
  invalid: number;
  rows: ZoneRow[];
  clocks: { instant: number; uid: string | null; faces: ClockFace[]; sameMeeting: boolean } | null;
  meetings: Array<{ uid: string; label: string }>;
};

export type InsightsView = {
  name: string;
  avatar: string;
  zone: string;
  fallback: boolean;
  timeFormat: 12 | 24;
  weekStart: number;
  today: string;
  tab: "trends" | "patterns" | "time-zones";
  range: DateRange;
  rangeLabel: string;
  previous: DateRange | null;
  previousLabel: string | null;
  eventTypeId: number | null;
  eventTypes: EventTypeOption[];
  unavailableEventType: boolean;
  grain: "daily" | "weekly";
  metric: "created" | "completed" | "rescheduled" | "cancelled";
  hoursFrom: number;
  hoursTo: number;
  invalid: string[];
  notices: string[];
  trends?: TrendsView;
  patterns?: PatternsView;
  timeZones?: TimeZonesView;
};

export type InsightsLoaders = {
  bookings: (query: InsightsQuery) => Promise<InsightsBooking[]>;
  kpi?: (body: InsightsFilterBody) => Promise<KpiStats>;
  trends?: (body: InsightsFilterBody) => Promise<EventTrendPoint[]>;
  duration?: (body: InsightsFilterBody) => Promise<AverageDurationPoint[]>;
  schedule?: () => Promise<ScheduleHours | null>;
  eventTypes?: () => Promise<EventTypeSource[]>;
};

export type InsightsSyncLoaders = {
  bookings: (query: InsightsQuery) => InsightsBooking[];
  eventTypes?: () => EventTypeSource[];
  schedule?: () => ScheduleHours | null;
};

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

function catalogFrom(types: EventTypeSource[], bookings: readonly InsightsBooking[]) {
  const catalog = new Map<number, string>();
  for (const type of types) {
    catalog.set(type.id, type.title?.trim() || type.slug?.replace(/[-_]/g, " ") || `Event type ${type.id}`);
  }
  for (const booking of bookings) {
    const id = booking.eventTypeId ?? booking.eventType?.id;
    if (id && !catalog.has(id)) {
      catalog.set(
        id,
        booking.eventType?.title?.trim() ||
          booking.eventType?.slug?.replace(/[-_]/g, " ") ||
          `Event type ${id}`,
      );
    }
  }
  return catalog;
}

async function optional<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch {
    return null;
  }
}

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

export function insightsLoadPlan(profile: CalProfile, params: PageQuery, now: number) {
  const zone = profile.timeZone || "UTC";
  const today = localDate(now, zone);
  const query = resolveInsightsQuery(params, today);
  const isTrends = query.tab === "trends";
  const isPatterns = query.tab === "patterns";
  const unfilteredView = query.eventTypeId === null;
  const span = { ...query.range, from: query.previous?.from ?? query.range.from };
  const bounds = rangeBounds(isTrends ? span : query.range, zone);
  const paddedEnd = rangeBounds({ ...query.range, to: shift(query.range.to, 2) }, zone).end;
  const createdBounds = {
    afterCreatedAt: new Date(bounds.start - 1000).toISOString(),
    beforeCreatedAt: new Date(bounds.end).toISOString(),
  };
  // Include meetings crossing the first midnight when measuring schedule occupancy.
  const startQuery = {
    afterStart: new Date(isPatterns
      ? rangeBounds({ ...query.range, from: shift(query.range.from, -2) }, zone).start
      : bounds.start - 1000).toISOString(),
    beforeEnd: new Date(paddedEnd).toISOString(),
  };
  const updatedQuery = {
    afterUpdatedAt: createdBounds.afterCreatedAt,
    beforeUpdatedAt: createdBounds.beforeCreatedAt,
  };
  return {
    zone,
    today,
    query,
    isTrends,
    isPatterns,
    unfilteredView,
    span,
    createdBounds,
    startQuery,
    updatedQuery,
  };
}

export function finishInsights(
  profile: CalProfile,
  now: number,
  plan: ReturnType<typeof insightsLoadPlan>,
  loaded: {
    loadedEventTypes: EventTypeSource[] | null;
    raw: InsightsBooking[];
    stats: KpiStats | null;
    rows: EventTrendPoint[] | null;
    averages: AverageDurationPoint[] | null;
    hours: ScheduleHours | null;
  },
): InsightsView {
  const { zone, today, query } = plan;
  const notices: string[] = [];
  if (query.invalid.length) {
    notices.push("Some filters were invalid and were reset to safe defaults.");
  }

  const eventTypes = loaded.loadedEventTypes ?? [];
  const remoteCreated = loaded.stats && loaded.rows
    ? officialCreated(loaded.stats, loaded.rows, query, zone, profile.weekStart)
    : null;
  const merged = new Map<string, InsightsBooking>();
  for (const booking of loaded.raw) merged.set(booking.uid, booking);
  const unfiltered = filterBookings([...merged.values()], null);
  const bookings = filterBookings(unfiltered, query.eventTypeId);
  const catalog = catalogFrom(eventTypes, unfiltered);
  const eventTypeOptions = [...catalog.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const unavailableEventType =
    loaded.loadedEventTypes !== null &&
    query.eventTypeId !== null &&
    !loaded.loadedEventTypes.some((type) => type.id === query.eventTypeId);

  if (unavailableEventType) {
    notices.push("The selected event type is unavailable.");
  } else if (query.eventTypeId !== null && bookings.length === 0) {
    notices.push("No bookings match the selected event type.");
  }

  const view: InsightsView = {
    name: profile.name || profile.username || "Cal.com",
    avatar: profile.avatarUrl,
    zone,
    fallback: !profile.timeZone,
    timeFormat: profile.timeFormat,
    weekStart: profile.weekStart,
    today,
    tab: query.tab,
    range: query.range,
    rangeLabel: rangeLabel(query.range),
    previous: query.previous,
    previousLabel: query.previous ? rangeLabel(query.previous) : null,
    eventTypeId: query.eventTypeId,
    eventTypes: eventTypeOptions,
    unavailableEventType,
    grain: query.grain,
    metric: query.metric,
    hoursFrom: query.hoursFrom,
    hoursTo: query.hoursTo,
    invalid: query.invalid,
    notices,
  };

  if (query.tab === "trends") {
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

    view.trends = {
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
    };
  }

  if (query.tab === "patterns") {
    const meetings = eligibleMeetings(bookings, rangeBounds(query.range, zone));
    const totals = meetingTotals(meetings);
    const heat = heatmap(meetings, zone);
    const localSeries = averageDurationSeries(meetings, query.range, zone, query.grain, profile.weekStart);
    const daily = loaded.averages && officialDuration(loaded.averages, query.range, localSeries);
    view.patterns = {
      scheduledMinutes: totals.totalMinutes,
      meetings: totals.count,
      averageMinutes: totals.averageMinutes,
      scheduledLabel: formatHours(totals.totalMinutes),
      averageLabel: formatMinutes(totals.averageMinutes),
      heatmap: heat.cells,
      hours: heat.hours,
      observation: heatmapObservation(heat.peak, heat.ties, totals.count, profile.timeFormat),
      durationRanking: rankDurationByEventType(meetings, catalog),
      durationSeries: daily ?? localSeries,
      durationSource: daily ? "insights-api" : "bookings",
      schedule: loaded.hours ? utilization(loaded.hours, bookings, query.range, zone) : null,
    };
  }

  if (query.tab === "time-zones") {
    const meetings = eligibleMeetings(bookings, rangeBounds(query.range, zone));
    const zones = zoneRows(meetings, query.hoursFrom, query.hoursTo);
    view.timeZones = {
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
    };
    if (zones.missing || zones.invalid) {
      notices.push(
        `${zones.missing + zones.invalid} guest-booking observation${zones.missing + zones.invalid === 1 ? "" : "s"} lacked a valid IANA time zone and ${zones.missing + zones.invalid === 1 ? "was" : "were"} excluded from the denominator.`,
      );
    }
  }

  return view;
}

export async function buildInsights(
  profile: CalProfile,
  params: PageQuery,
  now: number,
  load: InsightsLoaders,
): Promise<InsightsView> {
  const plan = insightsLoadPlan(profile, params, now);
  const { kpi, trends, duration, schedule, eventTypes: listTypes } = load;
  const useTrends = plan.isTrends && plan.unfilteredView && !!kpi && !!trends;
  const [loadedEventTypes, initial, stats, rows, averages, hours] = await Promise.all([
    listTypes ? optional(listTypes) : null,
    load.bookings(plan.isTrends ? plan.createdBounds : plan.startQuery),
    useTrends ? optional(() => kpi(insightsBody(plan.query.range, plan.zone, "createdAt"))) : null,
    useTrends ? optional(() => trends(insightsBody(plan.span, plan.zone, "createdAt"))) : null,
    plan.isPatterns && plan.unfilteredView && plan.query.grain === "daily" && duration
      ? optional(() => duration(insightsBody(plan.query.range, plan.zone, "startTime"))) : null,
    plan.isPatterns && schedule ? optional(schedule) : null,
  ]);
  const extraPages = plan.isTrends
    ? await Promise.all([load.bookings(plan.startQuery), load.bookings(plan.updatedQuery)])
    : [];
  return finishInsights(profile, now, plan, {
    loadedEventTypes,
    raw: initial.concat(...extraPages),
    stats,
    rows,
    averages,
    hours,
  });
}

export function buildInsightsSync(
  profile: CalProfile,
  params: PageQuery,
  now: number,
  load: InsightsSyncLoaders,
): InsightsView {
  const plan = insightsLoadPlan(profile, params, now);
  const loadedEventTypes = load.eventTypes ? load.eventTypes() : null;
  const initial = load.bookings(plan.isTrends ? plan.createdBounds : plan.startQuery);
  const extraPages = plan.isTrends
    ? [load.bookings(plan.startQuery), load.bookings(plan.updatedQuery)]
    : [];
  const hours = plan.isPatterns && load.schedule ? load.schedule() : null;
  return finishInsights(profile, now, plan, {
    loadedEventTypes,
    raw: initial.concat(...extraPages),
    stats: null,
    rows: null,
    averages: null,
    hours,
  });
}

export type { ResolvedInsightsQuery };
