import { z } from "zod";

const instant = z.iso.datetime({ offset: true });
export const overviewQuery = z.strictObject({
  afterStart: instant,
  beforeEnd: instant,
  status: z.enum(["upcoming", "recurring", "past", "cancelled", "unconfirmed"]).optional(),
});

const people = z.array(z.object({ email: z.string().nullish() })).nullish();
const booking = z.object({
  uid: z.string().trim().min(1),
  title: z.string().nullish(),
  status: z.enum([
    "accepted",
    "cancelled",
    "rejected",
    "pending",
    "unconfirmed",
    "awaiting_host",
    "awaiting_payment",
  ]),
  start: instant,
  end: instant,
  duration: z.number().nonnegative().nullish(),
  eventTypeId: z.number().int().nullish(),
  eventType: z
    .object({
      id: z.number().int().nullish(),
      title: z.string().nullish(),
      slug: z.string().nullish(),
    })
    .nullish(),
  hosts: people,
  attendees: people,
  rescheduledToUid: z.string().nullish(),
  location: z.string().nullish(),
  meetingUrl: z.string().nullish(),
});

export const overviewPage = z.object({
  status: z.literal("success"),
  data: z.array(booking),
  pagination: z.object({
    hasMore: z.boolean(),
    nextCursor: z.string().min(1).nullish(),
  }),
});

export type OverviewQuery = z.infer<typeof overviewQuery>;
export type Booking = z.infer<typeof booking>;
