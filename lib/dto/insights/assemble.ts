import { filterBookings } from "@/lib/insights/aggregate";
import { rangeLabel } from "@/lib/insights/range";
import type { InsightsBooking } from "@/lib/schemas/insights";
import type { CalProfile } from "@/lib/types/cal";
import { buildPatternsView } from "./patterns";
import { buildTimeZonesView } from "./timeZones";
import { buildTrendsView } from "./trends";
import type {
  EventTypeSource,
  InsightsLoadPlan,
  InsightsLoadedData,
  InsightsView,
} from "./types";

export function catalogFrom(types: EventTypeSource[], bookings: readonly InsightsBooking[]) {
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

export function eventTypeOptions(catalog: Map<number, string>) {
  return [...catalog.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function assembleInsights(
  profile: CalProfile,
  now: number,
  plan: InsightsLoadPlan,
  loaded: InsightsLoadedData,
): InsightsView {
  const { zone, today, query } = plan;
  const notices: string[] = [];
  if (query.invalid.length) {
    notices.push("Some filters were invalid and were reset to safe defaults.");
  }

  const eventTypes = loaded.loadedEventTypes ?? [];
  const merged = new Map<string, InsightsBooking>();
  for (const booking of loaded.raw) merged.set(booking.uid, booking);
  const unfiltered = filterBookings([...merged.values()], null);
  const bookings = filterBookings(unfiltered, query.eventTypeId);
  const catalog = catalogFrom(eventTypes, unfiltered);
  const eventTypesForView = eventTypeOptions(catalog);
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
    eventTypes: eventTypesForView,
    unavailableEventType,
    grain: query.grain,
    metric: query.metric,
    hoursFrom: query.hoursFrom,
    hoursTo: query.hoursTo,
    invalid: query.invalid,
    notices,
  };

  if (query.tab === "trends") {
    const result = buildTrendsView({
      profile,
      now,
      plan,
      bookings,
      catalog,
      stats: loaded.stats,
      rows: loaded.rows,
    });
    view.trends = result.view;
    view.notices.push(...result.notices);
  }

  if (query.tab === "patterns") {
    view.patterns = buildPatternsView({
      profile,
      plan,
      bookings,
      catalog,
      averages: loaded.averages,
      hours: loaded.hours,
    });
  }

  if (query.tab === "time-zones") {
    const result = buildTimeZonesView({
      profile,
      plan,
      bookings,
    });
    view.timeZones = result.view;
    view.notices.push(...result.notices);
  }

  return view;
}
