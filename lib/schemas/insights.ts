import { z } from "zod";

export type { Booking as InsightsBooking, BookingQuery as InsightsQuery } from "./bookings";
const civilDate = z.iso.date();

export const insightsTab = z.enum(["trends", "patterns", "time-zones"]);
export const insightsPreset = z.enum(["7d", "30d", "90d", "this-month", "last-month", "custom"]);
export const insightsGrain = z.enum(["daily", "weekly"]);
export const insightsMetric = z.enum(["created", "completed", "rescheduled", "cancelled"]);

export const eventTypeRecord = z.object({
  id: z.number().int(),
  title: z.string().nullish(),
  slug: z.string().nullish(),
  hidden: z.boolean().nullish(),
});

export const eventTypesPayload = z.object({
  status: z.literal("success"),
  data: z.array(eventTypeRecord),
});

const metric = z.object({
  count: z.number(),
  deltaPrevious: z.number(),
});

export const kpiStatsPayload = z.object({
  status: z.literal("success"),
  data: z.object({
    empty: z.boolean(),
    created: metric,
    scheduled: metric.optional(),
    completed: metric,
    rescheduled: metric,
    cancelled: metric,
    no_show: metric.optional(),
    no_show_guest: metric.optional(),
    rating: metric.optional(),
    csat: metric.optional(),
    previousRange: z
      .object({
        startDate: z.string(),
        endDate: z.string(),
      })
      .nullish(),
  }),
});

export const eventTrendsPayload = z.object({
  status: z.literal("success"),
  data: z.array(
    z.object({
      formattedDateFull: z.string(),
      isToday: z.boolean().optional(),
      Month: z.string().optional(),
      Created: z.number().int().nonnegative(),
      Completed: z.number().int().nonnegative(),
      Rescheduled: z.number().int().nonnegative(),
      Cancelled: z.number().int().nonnegative(),
      "No-Show (Host)": z.number().optional(),
      "No-Show (Guest)": z.number().optional(),
    }),
  ),
});

export const averageDurationPayload = z.object({
  status: z.literal("success"),
  data: z.array(
    z.object({
      Date: z.string(),
      formattedDateFull: z.string(),
      isToday: z.boolean().optional(),
      Average: z.number(),
    }),
  ),
});

export const insightsRequestBody = z.object({
  scope: z.literal("user"),
  selectedTeamId: z.number().int().positive().optional(),
  timeZone: z.string().min(1),
  columnFilters: z.array(
    z.object({
      id: z.enum(["createdAt", "startTime"]),
      value: z.object({
        type: z.literal("dr"),
        data: z.object({
          startDate: civilDate,
          endDate: civilDate,
          preset: z.literal("custom"),
        }),
      }),
    }),
  ),
});

export type EventTypeRecord = z.infer<typeof eventTypeRecord>;
export type InsightsFilterBody = z.infer<typeof insightsRequestBody>;
export type KpiStats = z.infer<typeof kpiStatsPayload>["data"];
export type EventTrendPoint = z.infer<typeof eventTrendsPayload>["data"][number];
export type AverageDurationPoint = z.infer<typeof averageDurationPayload>["data"][number];
export type InsightsTab = z.infer<typeof insightsTab>;
export type InsightsPreset = z.infer<typeof insightsPreset>;
export type InsightsGrain = z.infer<typeof insightsGrain>;
export type InsightsMetric = z.infer<typeof insightsMetric>;
