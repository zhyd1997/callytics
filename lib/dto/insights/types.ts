import type { ScheduleHours } from "@/lib/insights/utilization";
import type {
  ClockFace,
  Comparison,
  HeatCell,
  RankedItem,
  SeriesPoint,
  ZoneRow,
} from "@/lib/insights/aggregate";
import type { DateRange, ResolvedInsightsQuery } from "@/lib/insights/range";
import type {
  AverageDurationPoint,
  EventTrendPoint,
  InsightsBooking,
  InsightsFilterBody,
  InsightsQuery,
  KpiStats,
} from "@/lib/schemas/insights";

export type EventTypeOption = { id: number; name: string };

export type InsightsFilterModel = {
  range: DateRange;
  rangeLabel: string;
  eventTypeId: number | null;
  eventTypes: EventTypeOption[];
};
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
  schedule: {
    name: string;
    zone: string;
    minutes: number;
    used: number;
    percent: number | null;
  } | null;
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

export type InsightsLoadPlan = {
  zone: string;
  today: string;
  query: ResolvedInsightsQuery;
  isTrends: boolean;
  isPatterns: boolean;
  unfilteredView: boolean;
  span: DateRange;
  createdBounds: { afterCreatedAt: string; beforeCreatedAt: string };
  startQuery: { afterStart: string; beforeEnd: string };
  updatedQuery: { afterUpdatedAt: string; beforeUpdatedAt: string };
};

export type InsightsLoadedData = {
  loadedEventTypes: EventTypeSource[] | null;
  raw: InsightsBooking[];
  stats: KpiStats | null;
  rows: EventTrendPoint[] | null;
  averages: AverageDurationPoint[] | null;
  hours: ScheduleHours | null;
};

export type BuildResult<T> = {
  view: T;
  notices: string[];
};
