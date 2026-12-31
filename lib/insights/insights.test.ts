import assert from "node:assert/strict";
import test from "node:test";
import { fetchInsightsBookings, fetchKpiStats } from "@/lib/dal/insights";
import { CalRequestError } from "@/lib/dal/calProfile";
import { ErrorCode } from "@/lib/errors";
import {
  averageDurationSeries,
  buildSeries,
  compareCounts,
  countCancelled,
  countCreated,
  eligibleMeetings,
  heatmap,
  heatmapObservation,
  isOutsideHours,
  meetingTotals,
  rankDurationByEventType,
  zoneRows,
} from "@/lib/insights/aggregate";
import { previousRange, resolveInsightsQuery, resolveRange } from "@/lib/insights/range";
import { buildInsights } from "@/lib/dto/insights";
import type { InsightsBooking } from "@/lib/schemas/insights";
import { demoInsights } from "@/app/demo/insights-fixture";

const booking = (partial: Partial<InsightsBooking> & Pick<InsightsBooking, "uid">): InsightsBooking => ({
  status: "accepted",
  start: "2026-12-16T02:00:00.000Z",
  end: "2026-12-16T02:30:00.000Z",
  duration: 30,
  createdAt: "2026-12-10T02:00:00.000Z",
  updatedAt: "2026-12-10T02:00:00.000Z",
  eventTypeId: 1,
  eventType: { id: 1, title: "Intro call", slug: "intro-call" },
  attendees: [{ timeZone: "America/New_York" }],
  hosts: [{ email: "host@example.test" }],
  ...partial,
});

test("query defaults, invalid params and previous periods stay consistent", () => {
  const today = "2027-01-01";
  const defaults = resolveInsightsQuery({}, today);
  assert.equal(defaults.tab, "trends");
  assert.equal(defaults.range.preset, "30d");
  assert.equal(defaults.range.from, "2026-12-03");
  assert.equal(defaults.range.to, "2027-01-01");
  const invalid = resolveInsightsQuery({ tab: "nope", from: "2026-13-01", eventTypeId: "x" }, today);
  assert.ok(invalid.invalid.includes("tab"));
  assert.equal(resolveRange({ range: "custom", from: "2026-02-30", to: "2026-02-30" }, today).range.preset, "30d");
  assert.equal(resolveRange({ range: "custom", from: "2024-02-29", to: "2024-02-29" }, today).range.from, "2024-02-29");
  assert.equal(resolveRange({ range: "last-month" }, today).range.from, "2026-12-01");
  assert.deepEqual(previousRange({ from: "2026-12-01", to: "2026-12-31", preset: "last-month" }), {
    from: "2026-11-01",
    to: "2026-11-30",
    preset: "custom",
  });
  assert.equal(previousRange({ from: "2026-12-03", to: "2027-01-01", preset: "30d" })?.from, "2026-11-03");
});

test("comparisons never produce Infinity or NaN", () => {
  assert.deepEqual(compareCounts(4, 0).delta, null);
  assert.equal(compareCounts(0, 0).delta, 0);
  assert.equal(compareCounts(12, 10).delta, 20);
  assert.equal(Number.isFinite(compareCounts(5, 2).delta ?? 0), true);
});

test("created uses creation time and cancelled uses change time", () => {
  const bounds = { start: Date.parse("2026-12-01T00:00:00+08:00"), end: Date.parse("2027-01-01T00:00:00+08:00") };
  const items = [
    booking({ uid: "created", createdAt: "2026-12-16T02:00:00.000Z", start: "2027-01-04T02:00:00.000Z" }),
    booking({
      uid: "started-only",
      createdAt: "2026-11-01T02:00:00.000Z",
      start: "2026-12-16T02:00:00.000Z",
    }),
    booking({
      uid: "cancelled",
      status: "cancelled",
      createdAt: "2026-11-20T02:00:00.000Z",
      updatedAt: "2026-12-18T02:00:00.000Z",
    }),
  ];
  assert.equal(countCreated(items, bounds), 1);
  assert.equal(countCancelled(items, bounds), 1);
  assert.equal(
    countCancelled(
      [
        booking({
          uid: "moved",
          status: "cancelled",
          rescheduledToUid: "next",
          updatedAt: "2026-12-18T02:00:00.000Z",
        }),
      ],
      bounds,
    ),
    0,
  );
});

test("comparison series keep unmatched previous buckets", () => {
  const series = buildSeries({
    current: { from: "2027-02-01", to: "2027-02-28", preset: "custom" },
    previous: { from: "2027-01-01", to: "2027-01-31", preset: "custom" },
    grain: "daily",
    weekStart: 1,
    zone: "UTC",
    currentValues: new Map(),
    previousValues: new Map([["2027-01-31", 2]]),
  });
  assert.equal(series.length, 31);
  assert.equal(series.at(-1)?.current, null);
  assert.equal(series.at(-1)?.previous, 2);
});

test("heatmap, duration ranking and guest zones stay internally consistent", () => {
  const meetings = eligibleMeetings(
    [
      booking({ uid: "a", start: "2026-12-15T02:00:00.000Z", end: "2026-12-15T02:30:00.000Z", duration: 30 }),
      booking({
        uid: "b",
        start: "2026-12-16T02:00:00.000Z",
        end: "2026-12-16T03:00:00.000Z",
        duration: 60,
        eventTypeId: 2,
        eventType: { id: 2, title: "Product demo", slug: "product-demo" },
        attendees: [{ timeZone: "America/New_York" }, { timeZone: "Europe/London" }],
      }),
      booking({ uid: "cancelled", status: "cancelled" }),
      booking({ uid: "moved", rescheduledToUid: "b" }),
    ],
    { start: Date.parse("2026-12-01T00:00:00Z"), end: Date.parse("2027-01-01T00:00:00Z") },
  );
  const totals = meetingTotals(meetings);
  const heat = heatmap(meetings, "Asia/Shanghai");
  const ranking = rankDurationByEventType(meetings, new Map([[1, "Intro call"], [2, "Product demo"]]));
  const zones = zoneRows(meetings, 9, 18);
  assert.equal(heat.cells.reduce((sum, cell) => sum + cell.count, 0), totals.count);
  assert.equal(ranking.reduce((sum, item) => sum + item.value, 0), totals.totalMinutes);
  assert.equal(zones.rows.reduce((sum, row) => sum + row.count, 0), zones.valid);
  assert.equal(zones.rows.reduce((sum, row) => sum + row.outside, 0) + (zones.valid - zones.outside), zones.valid);
  assert.match(heatmapObservation(heat.peak, heat.ties, totals.count, 24), /Most meetings start|Several weekday/);
});

test("reference hours use a half-open interval and keep overnight ranges", () => {
  assert.equal(isOutsideHours(9, 0, 9, 18), false);
  assert.equal(isOutsideHours(18, 0, 9, 18), true);
  assert.equal(isOutsideHours(23, 0, 22, 6), false);
  assert.equal(isOutsideHours(7, 0, 22, 6), true);
});

test("average duration ignores empty buckets and weights by meeting count", () => {
  const series = averageDurationSeries(
    [
      booking({ uid: "a", duration: 30, start: "2026-12-16T02:00:00.000Z" }),
      booking({ uid: "b", duration: 60, start: "2026-12-16T03:00:00.000Z" }),
    ],
    { from: "2026-12-16", to: "2026-12-17", preset: "custom" },
    "Asia/Shanghai",
    "daily",
    1,
  );
  assert.equal(series[0].average, 45);
  assert.equal(series[1].average, null);
});

test("guest local dates can differ from the host date", () => {
  const zones = zoneRows(
    [
      booking({
        uid: "late",
        start: "2026-12-16T01:00:00.000Z",
        attendees: [{ timeZone: "America/New_York" }],
      }),
    ],
    9,
    18,
  );
  assert.equal(zones.rows[0].hours[20].count, 1);
  assert.equal(zones.outside, 1);
});

test("insights pagination rejects missing, repeated and incomplete cursors", async () => {
  const page = (data: InsightsBooking[], hasMore = false, nextCursor: string | null = null) => ({
    status: "success",
    data,
    pagination: { hasMore, nextCursor },
  });
  const mock = (pages: unknown[]) => {
    const fetchImpl: typeof fetch = async () => {
      const data = pages.shift();
      return data instanceof Response ? data : Response.json(data);
    };
    return fetchImpl;
  };
  await assert.rejects(
    fetchInsightsBookings("test", { afterStart: "2026-12-01T00:00:00.000Z" }, mock([page([booking({ uid: "a" })], true)])),
    (error: unknown) => error instanceof CalRequestError && error.code === ErrorCode.CAL_PAGINATION_CURSOR_MISSING,
  );
  await assert.rejects(
    fetchInsightsBookings(
      "test",
      { afterStart: "2026-12-01T00:00:00.000Z" },
      mock([page([booking({ uid: "a" })], true, "A"), page([], true, "A")]),
    ),
    (error: unknown) => error instanceof CalRequestError && error.code === ErrorCode.CAL_PAGINATION_CURSOR_REPEATED,
  );
});

test("insights KPI schema rejects invalid payloads and keeps 403 status", async () => {
  await assert.rejects(
    fetchKpiStats(
      "test",
      {
        scope: "user",
        timeZone: "UTC",
        columnFilters: [
          { id: "createdAt", value: { type: "dr", data: { startDate: "2026-12-01", endDate: "2026-12-31", preset: "custom" } } },
        ],
      },
      async () => Response.json({ status: "success", data: { empty: true } }),
    ),
    (error: unknown) => error instanceof CalRequestError && error.code === ErrorCode.CAL_API_INVALID_RESPONSE,
  );
  await assert.rejects(
    fetchKpiStats(
      "test",
      {
        scope: "user",
        timeZone: "UTC",
        columnFilters: [
          { id: "createdAt", value: { type: "dr", data: { startDate: "2026-12-01", endDate: "2026-12-31", preset: "custom" } } },
        ],
      },
      async () => new Response(null, { status: 403 }),
    ),
    (error: unknown) => error instanceof CalRequestError && error.status === 403,
  );
});

test("demo insights stay isolated and populate all three tabs", async () => {
  const trends = await demoInsights({ view: "insights" });
  const patterns = await demoInsights({ view: "insights", tab: "patterns" });
  const zones = await demoInsights({ view: "insights", tab: "time-zones" });
  assert.ok((trends.trends?.created.current ?? 0) > 0);
  assert.ok((patterns.patterns?.meetings ?? 0) > 0);
  assert.equal(
    patterns.patterns?.heatmap.reduce((sum, cell) => sum + cell.count, 0),
    patterns.patterns?.meetings,
  );
  assert.ok((zones.timeZones?.guestBookings ?? 0) > 0);
  assert.ok((zones.timeZones?.rows.length ?? 0) >= 3);
  const built = await buildInsights(
    {
      id: 1,
      name: "Ada",
      username: "ada",
      avatarUrl: "",
      timeZone: "UTC",
      timeFormat: 24,
      weekStart: 1,
    },
    { view: "insights" },
    Date.parse("2027-01-01T12:00:00Z"),
    { bookings: async () => [] },
  );
  assert.equal(built.trends?.created.current, 0);
});
