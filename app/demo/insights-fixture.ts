import { buildInsights } from "@/lib/dto/insights";
import type { InsightsBooking } from "@/lib/schemas/insights";
import { shift, type PageQuery } from "@/modules/dashboard/overview/model";
import { demoName } from "./fixture";

const now = Date.parse("2027-01-01T12:00:00+08:00");
const profile = {
  id: 1,
  name: demoName,
  username: "alex",
  avatarUrl: "",
  timeZone: "Asia/Shanghai",
  timeFormat: 24 as const,
  weekStart: 1,
};

const types = [
  { id: 11, title: "Intro call", slug: "intro-call" },
  { id: 12, title: "Product demo", slug: "product-demo" },
  { id: 13, title: "Consultation", slug: "consultation" },
  { id: 14, title: "Office hours", slug: "office-hours" },
];

const zones = [
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "Asia/Tokyo",
  "Europe/Berlin",
  "Asia/Kolkata",
  "Pacific/Chatham",
];

function iso(date: string, time: string, offset = "+08:00") {
  return new Date(`${date}T${time}:00${offset}`).toISOString();
}

function booking(partial: Partial<InsightsBooking> & Pick<InsightsBooking, "uid" | "start" | "end">): InsightsBooking {
  return {
    title: "Meeting",
    status: "accepted",
    duration: 30,
    createdAt: partial.start,
    updatedAt: partial.start,
    eventTypeId: 11,
    eventType: { id: 11, title: "Intro call", slug: "intro-call" },
    hosts: [{ email: "host@example.test", timeZone: "Asia/Shanghai" }],
    attendees: [{ email: "guest@example.test", timeZone: "Asia/Singapore" }],
    rescheduledFromUid: null,
    rescheduledToUid: null,
    absentHost: false,
    ...partial,
  };
}

function buildSample(): InsightsBooking[] {
  const items: InsightsBooking[] = [];
  let n = 0;
  const add = (item: InsightsBooking) => {
    items.push(item);
    n += 1;
  };

  for (let day = 0; day < 62; day++) {
    const stamp = shift("2026-11-03", day);
    const weekday = new Date(`${stamp}T12:00:00+08:00`).getUTCDay();
    const volume = weekday === 0 || weekday === 6 ? 1 : 3 + (day % 4);
    for (let i = 0; i < volume; i++) {
      const type = types[(day + i) % types.length];
      const hour = [9, 10, 11, 14, 15, 16, 21, 22][(day + i) % 8];
      const start = iso(stamp, `${String(hour).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
      const minutes = type.id === 12 ? 45 : type.id === 14 ? 15 : 30;
      const created = new Date(Date.parse(start) - ((day + i) % 5) * 86400000).toISOString();
      add(
        booking({
          uid: `demo-${n}`,
          start,
          end: new Date(Date.parse(start) + minutes * 60000).toISOString(),
          duration: minutes,
          createdAt: created,
          updatedAt: created,
          eventTypeId: type.id,
          eventType: { id: type.id, title: type.title, slug: type.slug },
          attendees: [
            { timeZone: zones[(day + i) % zones.length] },
            ...(i === 0 ? [{ timeZone: zones[(day + 2) % zones.length] }] : []),
          ],
        }),
      );
    }
    if (day % 6 === 0) {
      const start = iso(stamp, "14:00");
      add(
        booking({
          uid: `cancel-${day}`,
          status: "cancelled",
          start,
          end: new Date(Date.parse(start) + 30 * 60000).toISOString(),
          createdAt: iso(stamp, "09:00"),
          updatedAt: iso(stamp, "11:00"),
          eventTypeId: 13,
          eventType: { id: 13, title: "Consultation", slug: "consultation" },
        }),
      );
    }
    if (day % 8 === 0) {
      const start = iso(stamp, "16:00");
      add(
        booking({
          uid: `old-${day}`,
          status: "cancelled",
          start,
          end: new Date(Date.parse(start) + 30 * 60000).toISOString(),
          createdAt: iso(stamp, "08:00"),
          updatedAt: iso(stamp, "10:00"),
          rescheduledToUid: `new-${day}`,
        }),
      );
      add(
        booking({
          uid: `new-${day}`,
          start: iso(stamp, "17:00"),
          end: iso(stamp, "17:30"),
          createdAt: iso(stamp, "10:00"),
          rescheduledFromUid: `old-${day}`,
          eventTypeId: 12,
          eventType: { id: 12, title: "Product demo", slug: "product-demo" },
          attendees: [{ timeZone: "America/New_York" }, { timeZone: "Europe/London" }],
        }),
      );
    }
  }

  add(
    booking({
      uid: "dst-london",
      start: "2026-10-25T00:30:00.000Z",
      end: "2026-10-25T01:00:00.000Z",
      createdAt: "2026-10-20T02:00:00.000Z",
      attendees: [{ timeZone: "Europe/London" }],
    }),
  );
  add(
    booking({
      uid: "missing-zone",
      start: iso("2026-12-16", "09:00"),
      end: iso("2026-12-16", "09:30"),
      createdAt: iso("2026-12-10", "12:00"),
      attendees: [{ timeZone: null }, { timeZone: "Not/AZone" }],
    }),
  );
  return items;
}

const sample = buildSample();

export async function demoInsights(params: PageQuery) {
  return buildInsights(profile, params, now, {
    bookings: async (query) =>
      sample.filter((item) => {
        if (query.eventTypeId && String(item.eventTypeId) !== query.eventTypeId) return false;
        const start = Date.parse(item.start);
        const created = item.createdAt ? Date.parse(item.createdAt) : start;
        const updated = item.updatedAt ? Date.parse(item.updatedAt) : created;
        if (query.afterCreatedAt && created < Date.parse(query.afterCreatedAt)) return false;
        if (query.beforeCreatedAt && created >= Date.parse(query.beforeCreatedAt)) return false;
        if (query.afterStart && start < Date.parse(query.afterStart)) return false;
        if (query.beforeEnd && Date.parse(item.end) > Date.parse(query.beforeEnd)) return false;
        if (query.afterUpdatedAt && updated < Date.parse(query.afterUpdatedAt)) return false;
        if (query.beforeUpdatedAt && updated >= Date.parse(query.beforeUpdatedAt)) return false;
        return true;
      }),
    eventTypes: async () => types,
    schedule: async () => ({
      id: 1, ownerId: profile.id, name: "Working hours", timeZone: profile.timeZone,
      availability: [{
        days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        startTime: "09:00", endTime: "18:00",
      }],
      isDefault: true, overrides: [],
    }),
  });
}
