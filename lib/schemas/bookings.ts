import { z } from "zod";

const instant = z.iso.datetime({ offset: true });

export const bookingQuery = z.strictObject({
  afterStart: instant.optional(),
  beforeEnd: instant.optional(),
  afterCreatedAt: instant.optional(),
  beforeCreatedAt: instant.optional(),
  afterUpdatedAt: instant.optional(),
  beforeUpdatedAt: instant.optional(),
  eventTypeId: z.string().regex(/^\d+$/).optional(),
  status: z.enum(["upcoming", "recurring", "past", "cancelled", "unconfirmed"]).optional(),
});

const people = z
  .array(
    z.object({
      email: z.string().nullish(),
      timeZone: z.string().nullish(),
      absent: z.boolean().nullish(),
    }),
  )
  .nullish();

export const bookingRecord = z.object({
  uid: z.string().trim().min(1),
  title: z.string().nullish(),
  location: z.string().nullish(),
  meetingUrl: z.string().nullish(),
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
  createdAt: instant.nullish(),
  updatedAt: instant.nullish(),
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
  rescheduledFromUid: z.string().nullish(),
  rescheduledToUid: z.string().nullish(),
  absentHost: z.boolean().nullish(),
});

export const bookingPage = z.object({
  status: z.literal("success"),
  data: z.array(bookingRecord),
  pagination: z.object({
    hasMore: z.boolean(),
    nextCursor: z.string().min(1).nullish(),
  }),
});

export type Booking = z.infer<typeof bookingRecord>;
export type BookingQuery = z.infer<typeof bookingQuery>;
