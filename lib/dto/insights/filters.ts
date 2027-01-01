import { rangeLabel, resolveInsightsQuery } from "@/lib/insights/range";
import type { InsightsBooking } from "@/lib/schemas/insights";
import type { CalProfile } from "@/lib/types/cal";
import { localDate, type PageQuery } from "@/modules/dashboard/overview/model";
import { catalogFrom, eventTypeOptions } from "./assemble";
import type { EventTypeOption, EventTypeSource, InsightsFilterModel } from "./types";

const fallbackEventTypeName = (id: number) => `Event type ${id}`;

export function reconcileEventTypeCatalog(
  catalogs: readonly (readonly EventTypeOption[])[],
  selectedId: number | null,
): EventTypeOption[] {
  const merged = new Map<number, string>();
  for (const catalog of catalogs) {
    for (const item of catalog) {
      const current = merged.get(item.id);
      if (
        !current ||
        (current === fallbackEventTypeName(item.id) && item.name !== fallbackEventTypeName(item.id))
      ) {
        merged.set(item.id, item.name);
      }
    }
  }
  if (selectedId !== null && !merged.has(selectedId)) {
    merged.set(selectedId, fallbackEventTypeName(selectedId));
  }
  return [...merged.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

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
