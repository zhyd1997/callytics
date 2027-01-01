import { rangeLabel, resolveInsightsQuery } from "@/lib/insights/range";
import type { InsightsBooking } from "@/lib/schemas/insights";
import type { CalProfile } from "@/lib/types/cal";
import { localDate, type PageQuery } from "@/modules/dashboard/overview/model";
import { catalogFrom, eventTypeOptions } from "./assemble";
import type { EventTypeOption, EventTypeSource, InsightsFilterModel } from "./types";

export function insightsFilterModel(
  profile: CalProfile,
  params: PageQuery,
  now: number,
  types: EventTypeSource[] | null,
  bookings: readonly InsightsBooking[] = [],
): InsightsFilterModel {
  const today = localDate(now, profile.timeZone || "UTC");
  const query = resolveInsightsQuery(params, today);
  const eventTypes: EventTypeOption[] = eventTypeOptions(catalogFrom(types ?? [], bookings));
  if (query.eventTypeId !== null && !eventTypes.some((type) => type.id === query.eventTypeId)) {
    eventTypes.push({ id: query.eventTypeId, name: `Event type ${query.eventTypeId}` });
    eventTypes.sort((a, b) => a.name.localeCompare(b.name));
  }
  return {
    range: query.range,
    rangeLabel: rangeLabel(query.range),
    eventTypeId: query.eventTypeId,
    eventTypes,
  };
}
