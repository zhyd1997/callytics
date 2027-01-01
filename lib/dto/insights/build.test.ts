import assert from "node:assert/strict";
import test from "node:test";
import { demoInsights } from "@/app/demo/insights-fixture";
import type { InsightsBooking } from "@/lib/schemas/insights";
import type { CalProfile } from "@/lib/types/cal";
import { buildInsights, buildInsightsSync } from "./build";
import { insightsLoadPlan } from "./plan";
import { buildTimeZonesView } from "./timeZones";
import { buildTrendsView } from "./trends";

const profile: CalProfile = {
  id: 1,
  name: "Ada",
  username: "ada",
  avatarUrl: "",
  timeZone: "UTC",
  timeFormat: 24,
  weekStart: 1,
};
const now = Date.parse("2027-01-01T12:00:00Z");

const booking = (partial: Partial<InsightsBooking> & Pick<InsightsBooking, "uid">): InsightsBooking => ({
  status: "accepted",
  start: "2026-12-16T09:00:00.000Z",
  end: "2026-12-16T09:30:00.000Z",
  duration: 30,
  createdAt: "2026-12-10T09:00:00.000Z",
  updatedAt: "2026-12-10T09:00:00.000Z",
  eventTypeId: 2,
  eventType: { id: 2, title: "Demo", slug: "demo" },
  attendees: [{ timeZone: "America/New_York" }],
  hosts: [{ email: "host@example.test" }],
  ...partial,
});

const sample = [
  booking({ uid: "one" }),
  booking({
    uid: "two",
    start: "2026-12-18T14:00:00.000Z",
    end: "2026-12-18T14:45:00.000Z",
    duration: 45,
    createdAt: "2026-12-12T08:00:00.000Z",
    attendees: [{ timeZone: "Europe/London" }, { timeZone: null }],
  }),
];

function syncLoad(bookings: InsightsBooking[]) {
  return {
    bookings: () => bookings,
    eventTypes: () => [{ id: 2, title: "Demo", slug: "demo" }],
    schedule: () => ({
      name: "Working hours",
      timeZone: "UTC",
      availability: [{ days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], startTime: "09:00", endTime: "18:00" }],
      overrides: [],
    }),
  };
}

function asyncLoad(bookings: InsightsBooking[]) {
  const load = syncLoad(bookings);
  return {
    bookings: async () => load.bookings(),
    eventTypes: async () => load.eventTypes(),
    schedule: async () => load.schedule(),
  };
}

test("sync and async builders produce equivalent DTOs for the same local data", async () => {
  for (const tab of [undefined, "patterns", "time-zones"] as const) {
    const params = { view: "insights", ...(tab ? { tab } : {}) };
    const sync = buildInsightsSync(profile, params, now, syncLoad(sample));
    const asyncView = await buildInsights(profile, params, now, asyncLoad(sample));
    assert.deepEqual(sync, asyncView);
  }
});

test("all three Insights tabs assemble from the same booking set", async () => {
  const trends = await buildInsights(profile, { view: "insights" }, now, asyncLoad(sample));
  const patterns = await buildInsights(profile, { view: "insights", tab: "patterns" }, now, asyncLoad(sample));
  const zones = await buildInsights(profile, { view: "insights", tab: "time-zones" }, now, asyncLoad(sample));
  assert.equal(trends.tab, "trends");
  assert.ok(trends.trends);
  assert.equal(patterns.tab, "patterns");
  assert.ok((patterns.patterns?.meetings ?? 0) > 0);
  assert.equal(zones.tab, "time-zones");
  assert.ok((zones.timeZones?.guestBookings ?? 0) > 0);
});

test("invalid query parameters, missing timestamps, and empty data stay safe", async () => {
  const invalid = await buildInsights(
    profile,
    { view: "insights", tab: "nope", range: "yesterday", eventTypeId: "x" },
    now,
    asyncLoad(sample),
  );
  assert.equal(invalid.tab, "trends");
  assert.ok(invalid.invalid.includes("tab"));
  assert.ok(invalid.notices.includes("Some filters were invalid and were reset to safe defaults."));

  const missing = await buildInsights(
    profile,
    { view: "insights" },
    now,
    asyncLoad([booking({ uid: "missing", createdAt: null })]),
  );
  assert.equal(missing.trends?.createdAtAvailable, false);
  assert.ok(missing.notices.some((notice) => notice.includes("missing a creation timestamp")));

  const empty = await buildInsights(profile, { view: "insights" }, now, { bookings: async () => [] });
  assert.equal(empty.trends?.created.current, 0);
  assert.equal(empty.eventTypes.length, 0);
});

test("optional API failures fall back without blocking local analytics", async () => {
  const view = await buildInsights(profile, { view: "insights" }, now, {
    bookings: async () => sample,
    eventTypes: async () => {
      throw new Error("event types unavailable");
    },
    kpi: async () => {
      throw new Error("kpi unavailable");
    },
    trends: async () => {
      throw new Error("trends unavailable");
    },
  });
  assert.equal(view.trends?.source, "bookings");
  assert.ok((view.trends?.created.current ?? 0) > 0);
  assert.equal(view.unavailableEventType, false);
});

test("demo fixtures still populate all three tabs after the builder split", () => {
  const trends = demoInsights({ view: "insights" });
  const patterns = demoInsights({ view: "insights", tab: "patterns" });
  const zones = demoInsights({ view: "insights", tab: "time-zones" });
  assert.ok((trends.trends?.created.current ?? 0) > 0);
  assert.ok((patterns.patterns?.meetings ?? 0) > 0);
  assert.ok((zones.timeZones?.guestBookings ?? 0) > 0);
});

test("trends booking windows start together instead of waiting on the first page set", async () => {
  let active = 0;
  let maxActive = 0;
  const started: string[] = [];
  const view = await buildInsights(profile, { view: "insights" }, now, {
    bookings: async (query) => {
      started.push("afterCreatedAt" in query ? "created" : "afterUpdatedAt" in query ? "updated" : "start");
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 40));
      active -= 1;
      return sample;
    },
  });
  assert.equal(view.tab, "trends");
  assert.deepEqual(started.sort(), ["created", "start", "updated"]);
  assert.equal(maxActive, 3);
});

test("load planning stays deterministic for the default trends window", () => {
  const plan = insightsLoadPlan(profile, { view: "insights" }, now);
  assert.equal(plan.isTrends, true);
  assert.equal(plan.unfilteredView, true);
  assert.equal(plan.query.range.preset, "30d");
  assert.ok(plan.createdBounds.afterCreatedAt < plan.createdBounds.beforeCreatedAt);
});

test("domain builders return notices without mutating caller inputs", () => {
  const bookings = [
    booking({ uid: "missing", createdAt: null }),
    booking({
      uid: "zones",
      attendees: [{ timeZone: null }, { timeZone: "Not/AZone" }],
    }),
  ];
  const bookingsSnapshot = structuredClone(bookings);
  const catalog = new Map([[2, "Demo"]]);
  const catalogSnapshot = [...catalog.entries()];
  const trendsPlan = insightsLoadPlan(profile, { view: "insights" }, now);
  const zonesPlan = insightsLoadPlan(profile, { view: "insights", tab: "time-zones" }, now);

  const trends = buildTrendsView({
    profile,
    now,
    plan: trendsPlan,
    bookings,
    catalog,
    stats: null,
    rows: null,
  });
  const zones = buildTimeZonesView({
    profile,
    plan: zonesPlan,
    bookings,
  });

  assert.deepEqual(trends.notices, [
    "Some bookings are missing a creation timestamp and are omitted from Created totals.",
  ]);
  assert.equal(zones.notices.length, 1);
  assert.match(zones.notices[0] ?? "", /lacked a valid IANA time zone/);
  assert.deepEqual([...catalog.entries()], catalogSnapshot);
  assert.deepEqual(bookings, bookingsSnapshot);
});

test("assembled notices keep shared messages ahead of domain notices", async () => {
  const trends = await buildInsights(
    profile,
    { view: "insights", tab: "nope", eventTypeId: "2" },
    now,
    asyncLoad([booking({ uid: "missing", createdAt: null })]),
  );
  assert.deepEqual(trends.notices, [
    "Some filters were invalid and were reset to safe defaults.",
    "Some bookings are missing a creation timestamp and are omitted from Created totals.",
  ]);

  const zones = await buildInsights(
    profile,
    { view: "insights", tab: "time-zones", range: "yesterday" },
    now,
    asyncLoad([
      booking({
        uid: "zones",
        attendees: [{ timeZone: null }, { timeZone: "Not/AZone" }],
      }),
    ]),
  );
  assert.equal(zones.notices[0], "Some filters were invalid and were reset to safe defaults.");
  assert.match(zones.notices[1] ?? "", /lacked a valid IANA time zone/);
  assert.equal(zones.notices.length, 2);
});
