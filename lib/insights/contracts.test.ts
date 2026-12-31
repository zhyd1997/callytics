import assert from "node:assert/strict";
import test from "node:test";
import { loadInsights } from "@/lib/dto/insights";
import { fetchBookingDetail } from "@/lib/dal/bookingDetail";
import { fetchKpiStats } from "@/lib/dal/insights";
import { CalRequestError } from "@/lib/dal/calProfile";
import { ErrorCode } from "@/lib/errors";
import { utilization } from "./utilization";
import type { Schedule } from "@/lib/dal/schedules";
import { insightsRequestBody, kpiStatsPayload } from "@/lib/schemas/insights";
import { insightsBody, officialCreated, officialDuration } from "./official";

const range = { from: "2026-12-16", to: "2026-12-16", preset: "custom" } as const;
const now = Date.parse("2026-12-17T00:00:00Z");
const params = { range: "custom", from: range.from, to: range.to };
const meeting = {
  uid: "slot", status: "accepted" as const, eventTypeId: 2,
  start: "2026-12-16T09:00:00Z", end: "2026-12-16T10:00:00Z",
  createdAt: "2026-12-16T08:00:00Z", hosts: [{ id: 5, email: "host@example.org" }],
  attendees: [{ email: "private@example.org" }],
};
const completedLater = {
  ...meeting, uid: "late", start: "2026-12-16T11:00:00Z", end: "2026-12-16T12:00:00Z",
  createdAt: "2026-12-10T08:00:00Z",
};
const cancelledNow = {
  ...meeting, uid: "gone", status: "cancelled" as const,
  start: "2026-12-10T09:00:00Z", end: "2026-12-10T10:00:00Z",
  createdAt: "2026-12-09T08:00:00Z", updatedAt: "2026-12-16T15:00:00Z",
};
const schedule: Schedule = {
  id: 3, isDefault: true, name: "Morning", ownerId: 5, timeZone: "UTC",
  availability: [{ days: ["Wednesday"], startTime: "09:00", endTime: "12:00" }],
  overrides: [{ date: range.from, startTime: "09:30", endTime: "11:30" }],
};
const metric = { count: 0, deltaPrevious: 0 };
const kpi = {
  empty: false, created: { count: 3, deltaPrevious: 200 }, completed: metric,
  cancelled: metric, rescheduled: metric, rating: metric, csat: metric,
};
const row = { Created: 1, Completed: 0, Cancelled: 0, Rescheduled: 0 };
const trends = [
  { ...row, formattedDateFull: "Dec 15, 2026" },
  { ...row, formattedDateFull: "Dec 16, 2026", Created: 3 },
];
const ok = (data: unknown) => Response.json({ status: "success", data });

function inWindow(value: string | undefined, after: string | null, before: string | null) {
  if (!after && !before) return true;
  if (!value) return false;
  const time = Date.parse(value);
  if (after && time < Date.parse(after)) return false;
  if (before && time >= Date.parse(before)) return false;
  return true;
}

function fixture(overrides: Record<string, unknown> = {}) {
  const requests: Array<{ path: string; version: string | null; method: string; body?: InsightsBody }> = [];
  type InsightsBody = ReturnType<typeof insightsBody>;
  const bookings = (overrides.bookings as typeof meeting[] | undefined) ?? [meeting];
  const responses: Record<string, unknown> = {
    me: { id: 5, timeZone: "UTC", defaultScheduleId: 3 },
    "event-types": [{ id: 2, title: "Demo" }], "kpi-stats": kpi, "event-trends": trends,
    "average-duration": [{ Date: "Dec 16", formattedDateFull: "Dec 16, 2026", Average: 45 }],
    schedules: [schedule], "3": schedule, ...overrides,
  };
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const path = url.pathname;
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("Authorization"), "Bearer local");
    if (init?.body) assert.equal(headers.get("content-type"), "application/json");
    requests.push({
      path, version: headers.get("cal-api-version"), method: init?.method ?? "GET",
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    if (path === "/v2/bookings") {
      const data = bookings.filter((item) => {
        const created = item.createdAt;
        const updated = "updatedAt" in item && item.updatedAt ? String(item.updatedAt) : created;
        return inWindow(item.start, url.searchParams.get("afterStart"), null)
          && (!url.searchParams.get("beforeEnd") || Date.parse(item.end) <= Date.parse(url.searchParams.get("beforeEnd")!))
          && inWindow(created, url.searchParams.get("afterCreatedAt"), url.searchParams.get("beforeCreatedAt"))
          && inWindow(updated, url.searchParams.get("afterUpdatedAt"), url.searchParams.get("beforeUpdatedAt"));
      });
      return Response.json({
        status: "success", data, pagination: { hasMore: false, nextCursor: null },
      });
    }
    const value = responses[path.split("/").at(-1)!];
    return value instanceof Response ? value : ok(value);
  };
  return { requests, fetchImpl };
}

test("official created totals keep booking-derived completed and cancelled counts", async () => {
  const { requests, fetchImpl } = fixture({ bookings: [meeting, completedLater, cancelledNow] });
  const data = await loadInsights("local", params, now, fetchImpl);
  assert.equal(data.trends?.source, "mixed");
  assert.equal(data.trends?.created.current, 3);
  assert.equal(data.trends?.created.previous, 1);
  assert.equal(data.trends?.created.delta, 200);
  assert.equal(data.trends?.completed.current, 2);
  assert.equal(data.trends?.cancelled.current, 1);
  assert.equal(requests.filter((r) => r.path === "/v2/bookings").length, 3);
  assert.equal(requests.filter((r) => r.method === "POST").length, 2);
  assert.equal(requests.find((r) => r.path.endsWith("event-trends"))?.body?.columnFilters[0].value.data.startDate, "2026-12-15");
  assert.deepEqual(requests.find((r) => r.path.endsWith("kpi-stats"))?.body, insightsBody(range, "UTC", "createdAt"));
  assert.equal(requests.find((r) => r.path.endsWith("event-types"))?.version, "2026-06-12");
  assert.deepEqual(kpiStatsPayload.parse({ status: "success", data: kpi }).data.rating, metric);
  assert.equal(insightsRequestBody.parse({ ...insightsBody(range, "UTC", "createdAt"), selectedTeamId: 12 }).selectedTeamId, 12);
});

test("denied, missing, duplicate and inconsistent remote data use a complete booking fallback", async () => {
  for (const rows of [new Response(null, { status: 403 }), trends.slice(1), [...trends, trends[0]],
    [trends[0], { ...trends[1], Created: 4 }]]) {
    const { requests, fetchImpl } = fixture({
      "event-trends": rows, bookings: [meeting, completedLater, cancelledNow],
    });
    const data = await loadInsights("local", params, now, fetchImpl);
    assert.equal(data.trends?.source, "bookings");
    assert.equal(data.trends?.created.current, 1);
    assert.equal(data.trends?.completed.current, 2);
    assert.equal(data.trends?.cancelled.current, 1);
    assert.equal(requests.filter((r) => r.path === "/v2/bookings").length, 3);
  }
});

test("per-type filters skip global stats", async () => {
  const { requests, fetchImpl } = fixture();
  const data = await loadInsights("local", { ...params, eventTypeId: "2" }, now, fetchImpl);
  assert.equal(data.trends?.source, "bookings");
  assert.equal(requests.filter((r) => r.method === "POST").length, 0);
});

test("patterns use the schedule by id or list and preserve weighted duration", async () => {
  for (const id of [3, null]) {
    const { requests, fetchImpl } = fixture({ me: { id: 5, defaultScheduleId: id, timeZone: "UTC" } });
    const data = await loadInsights("local", { ...params, tab: "patterns" }, now, fetchImpl);
    assert.equal(data.patterns?.schedule?.percent, 25);
    assert.equal(data.patterns?.durationSeries[0].average, 45);
    assert.equal(data.patterns?.averageMinutes, 60);
    assert.equal(requests.find((r) => r.path === (id ? "/v2/schedules/3" : "/v2/schedules"))?.version, "2024-06-11");
    assert.equal(requests.find((r) => r.method === "POST")?.body?.columnFilters[0].id, "startTime");
  }
});

test("optional endpoints do not block base analytics or fabricate schedule capacity", async () => {
  const { fetchImpl } = fixture({
    "3": new Response(null, { status: 403 }), "event-types": [], "average-duration": [],
  });
  const data = await loadInsights("local", { ...params, tab: "patterns" }, now, fetchImpl);
  assert.equal(data.patterns?.durationSource, "bookings");
  assert.equal(data.patterns?.schedule, null);
  assert.equal(data.patterns?.meetings, 1);
});

test("overrides, overlapping bookings, zero capacity, overnight and DST", () => {
  const busy = [meeting, { ...meeting, uid: "b", end: "2026-12-16T10:30:00Z" }];
  assert.equal(utilization(schedule, busy, range, "UTC")?.used, 60);
  assert.equal(utilization({ ...schedule, availability: [], overrides: [] }, busy, range, "UTC")?.percent, null);
  const night = { ...schedule, overrides: [{ date: "2026-12-15", startTime: "23:00", endTime: "02:00" }] };
  assert.equal(utilization(night, [], range, "UTC")?.minutes, 300);
  const dst = { ...range, from: "2026-03-08", to: "2026-03-08" };
  const spring = { ...schedule, timeZone: "America/New_York",
    overrides: [{ date: dst.from, startTime: "01:00", endTime: "04:00" }] };
  assert.equal(utilization(spring, [], dst, "UTC")?.minutes, 120);
});

test("same-year labels without a year are accepted and cross-year labels are rejected", () => {
  const query = {
    range, previous: { from: "2026-12-15", to: "2026-12-15", preset: "custom" as const },
    grain: "daily" as const,
  };
  const short = [
    { ...row, formattedDateFull: "Dec 15" },
    { ...row, formattedDateFull: "Dec 16", Created: 3 },
  ];
  assert.equal(officialCreated(kpi, short, query, "UTC", 1)?.created.current, 3);
  const cross = {
    range: { from: "2026-12-31", to: "2027-01-01", preset: "custom" as const },
    previous: { from: "2026-12-29", to: "2026-12-30", preset: "custom" as const },
    grain: "daily" as const,
  };
  assert.equal(officialCreated(kpi, [
    { ...row, formattedDateFull: "Dec 29" },
    { ...row, formattedDateFull: "Dec 30" },
    { ...row, formattedDateFull: "Dec 31" },
    { ...row, formattedDateFull: "Jan 1", Created: 3 },
  ], cross, "UTC", 1), null);
  assert.equal(officialDuration(
    [{ Date: "Dec 16", formattedDateFull: "Dec 16", Average: 45 }],
    range,
    [{ date: "2026-12-16", label: "Dec 16", average: 60, count: 1 }],
  )?.[0].average, 45);
});

test("detail selects the authenticated host’s occurrence and strips participant data", async () => {
  const fetchImpl: typeof fetch = async (url, init) => {
    assert.equal(String(url), "https://api.cal.com/v2/bookings/slot");
    assert.equal(new Headers(init?.headers).get("cal-api-version"), "2026-02-25");
    return ok([{ ...meeting, uid: "other" }, meeting]);
  };
  const result = await fetchBookingDetail("local", "slot", 5, fetchImpl);
  assert.equal(result?.guests, 1);
  assert.equal(JSON.stringify(result).includes("@"), false);
  assert.equal(await fetchBookingDetail("local", "slot", 7, fetchImpl), null);
  await assert.rejects(fetchBookingDetail("local", "../me", 5, fetchImpl));
  await assert.rejects(
    fetchBookingDetail("local", "slot", 5, async () => ok({ uid: "slot" })),
    (error: unknown) => error instanceof CalRequestError && error.code === ErrorCode.CAL_API_INVALID_RESPONSE,
  );
});

test("invalid insights request bodies become typed DAL errors", async () => {
  await assert.rejects(
    fetchKpiStats("local", { scope: "user", timeZone: "", columnFilters: [] }, async () => ok(kpi)),
    (error: unknown) => error instanceof CalRequestError && error.code === ErrorCode.CAL_API_INVALID_RESPONSE,
  );
});
