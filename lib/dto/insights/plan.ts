import {
  localDate,
  rangeBounds,
  resolveInsightsQuery,
  shift,
} from "@/lib/insights/range";
import type { CalProfile } from "@/lib/types/cal";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import type { InsightsLoadPlan } from "./types";

export function insightsLoadPlan(profile: CalProfile, params: PageQuery, now: number): InsightsLoadPlan {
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
