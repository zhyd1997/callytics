import assert from "node:assert/strict";
import test from "node:test";
import { accountInfo, fetchCalProfile } from "@/lib/dal/calProfile";
import { fetchBookingRange } from "@/lib/dal/overview";
import { overviewQuery, type Booking } from "@/lib/schemas/overview";
import { DEFAULT_OAUTH_SCOPES } from "@/constants/oauth";
import { agendaFor, duration, weeklyStats, zoneLabel, clock } from "@/modules/dashboard/overview/model";
import { demoOverview } from "@/app/demo/fixture";
import { fetchCalBookingSummaryByStatus, fetchTopUpdatedBookings } from "./calBookings";
import { loadOverview } from "./overview";

const profile = {
  id: 34,
  name: "Ada Dawn",
  timeZone: "America/New_York",
  weekStart: "Monday",
  timeFormat: 12,
  avatarUrl: null,
};
const now = Date.parse("2026-03-08T15:00:00Z");
const slot: Booking = {
  uid: "a",
  status: "accepted",
  title: "Planning",
  duration: 30,
  start: "2026-03-08T16:00:00Z",
  end: "2026-03-08T16:30:00Z",
  eventType: null,
  meetingUrl: null,
  rescheduledToUid: null,
  location: null,
};
const query = { afterStart: slot.start, beforeEnd: slot.end };
const page = (data: Booking[], hasMore = false, nextCursor: string | null = null) => ({
  status: "success",
  data,
  pagination: { hasMore, nextCursor },
});

function mock(pages: unknown[], me: unknown = profile) {
  const requests: URL[] = [];
  const fetchImpl: typeof fetch = async (url, init) => {
    assert.equal(init?.cache, "no-store");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("authorization"), "Bearer test");
    if (String(url).endsWith("/me")) return Response.json({ status: "success", data: me });
    requests.push(new URL(String(url)));
    assert.equal(headers.get("cal-api-version"), "2026-05-01");
    const data = pages.shift();
    return data instanceof Response ? data : Response.json(data);
  };
  return { requests, fetchImpl };
}

test("profile mapping keeps account IDs stable and falls back for missing preferences", async () => {
  assert.deepEqual(DEFAULT_OAUTH_SCOPES, ["BOOKING_READ", "PROFILE_READ", "EVENT_TYPE_READ", "INSIGHTS_READ", "SCHEDULE_READ"]);
  const { fetchImpl } = mock([page([])], { id: 42, timeZone: "invalid", username: "ada" });
  const profile = await fetchCalProfile("test", fetchImpl);
  assert.equal(accountInfo(profile).id, "42");
  assert.equal(accountInfo(profile).name, "ada");
  const view = await loadOverview("test", {}, now, fetchImpl);
  assert.equal(zoneLabel(view), "UTC (fallback)");
  assert.equal(view.week, "2026-03-02");
  await assert.rejects(fetchCalProfile("test", mock([], { id: "42" }).fetchImpl));
});

test("cursor walk preserves bounds, de-duplicates UIDs, strips participants and reuses the week", async () => {
  const withParticipants = {
    ...slot,
    uid: "b",
    hosts: [{ email: "host@example.org" }],
    attendees: [{ email: "attendee@example.org" }],
  };
  const { requests, fetchImpl } = mock([
    page([slot], true, "a+b="),
    page([slot, withParticipants]),
  ]);
  const view = await loadOverview("test", {}, now, fetchImpl);
  assert.equal(view.meetings.length, 2);
  assert.equal(view.separateDay, undefined);
  for (const meeting of view.meetings) {
    assert.equal("hosts" in meeting, false);
    assert.equal("attendees" in meeting, false);
  }
  assert.equal(requests.length, 2);
  const [first, second] = requests.map((r) => r.searchParams);
  assert.equal(first.get("limit"), "50");
  assert.equal(first.has("cursor") || first.has("status"), false);
  assert.equal(second.get("cursor"), "a+b=");
  second.delete("cursor");
  assert.equal(second.toString(), first.toString());
  assert.equal(overviewQuery.safeParse({ ...query, status: "accepted" }).success, false);
  assert.equal(overviewQuery.safeParse({ ...query, status: ["past"] }).success, false);
  assert.equal(overviewQuery.safeParse({ ...query, status: "past" }).success, true);
});

test("partial sets, loops, malformed data and error envelopes never become totals", async () => {
  for (const invalid of [
    page([], true),
    page([], true, "A"),
    { ...page([]), status: "error" },
    { ...page([]), pagination: {} },
    { ...page([]), data: [{}] },
    new Response(null, { status: 429 }),
  ]) {
    const { fetchImpl } = mock([page([slot], true, "A"), invalid]);
    await assert.rejects(fetchBookingRange("test", query, fetchImpl));
  }
  const { fetchImpl } = mock(Array.from({ length: 100 }, (_, i) => page([], true, String(i))));
  await assert.rejects(fetchBookingRange("test", query, fetchImpl));
});

test("DST boundaries, exact midnight and overnight Sunday are assigned by local start", async () => {
  const { requests, fetchImpl } = mock([
    page([
      { ...slot, uid: "early", start: "2026-03-02T04:59:59Z" },
      { ...slot, uid: "first", start: "2026-03-02T05:00:00Z", end: "2026-03-02T05:30:00Z" },
      { ...slot, uid: "last", start: "2026-03-09T03:55:00Z", end: "2026-03-09T04:25:00Z" },
      { ...slot, uid: "late", start: "2026-03-09T04:00:00Z", end: "2026-03-09T04:30:00Z" },
    ]),
  ]);
  const view = await loadOverview("test", {}, now, fetchImpl);
  assert.deepEqual(
    view.meetings.map((m) => m.uid),
    ["first", "last"],
  );
  assert.equal(requests[0].searchParams.get("afterStart"), "2026-03-02T04:59:59.000Z");
  assert.equal(requests[0].searchParams.get("beforeEnd"), "2026-03-11T04:00:00.000Z");
  assert.equal(clock(view.meetings[1].start, view), "11:55 PM");
  assert.equal(view.nextMidnight, Date.parse("2026-03-09T04:00:00Z"));
});

test("a repeated midnight starts the new week and day at its first occurrence", async (t) => {
  const saturday = Date.parse("2026-10-31T16:00:00Z");
  // Force the standard-time offset that makes Day.js choose the later midnight.
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-01T12:00:00Z") });
  const first = { ...slot, start: "2026-11-01T04:00:00Z", end: "2026-11-01T04:30:00Z" };
  const second = { ...slot, uid: "b", start: "2026-11-01T05:00:00Z", end: "2026-11-01T05:30:00Z" };
  const { requests, fetchImpl } = mock([page([first]), page([first, second])], {
    ...profile,
    timeZone: "America/Havana",
    weekStart: "Sunday",
  });
  const view = await loadOverview("test", { day: "2026-11-01" }, saturday, fetchImpl);
  assert.equal(view.nextMidnight, Date.parse(first.start));
  assert.equal(view.meetings.length, 0);
  assert.equal(requests[1].searchParams.get("afterStart"), "2026-11-01T03:59:59.000Z");
  assert.deepEqual(agendaFor(view).items.map((item) => item.uid), ["a", "b"]);
});

test("Sunday start, separate distant day, autumn DST and zero metrics", async () => {
  const { requests, fetchImpl } = mock([page([]), page([])], { ...profile, weekStart: "Sunday" });
  const view = await loadOverview("test", { day: "2026-11-01" }, now, fetchImpl);
  assert.equal(requests.length, 2);
  assert.equal(view.week, "2026-03-08");
  assert.equal(requests[1].searchParams.get("afterStart"), "2026-11-01T03:59:59.000Z");
  assert.equal(requests[1].searchParams.get("beforeEnd"), "2026-11-04T05:00:00.000Z");
  assert.equal(zoneLabel(view), "New York (UTC-5)");
  const stats = weeklyStats(view);
  assert.deepEqual([stats.count, duration(stats.minutes), stats.average], [0, "0m", null]);
  assert.equal(stats.days.length, 7);
});

test("confirmed replacements count once, self bookings and non-confirmed records are excluded", async () => {
  const hosts = [{ email: "A@example.org" }];
  const attendees = [{ email: " a@example.org " }];
  const { fetchImpl } = mock([
    page([
      { ...slot, uid: "self", hosts, attendees },
      { ...slot, uid: "old", rescheduledToUid: "a" },
      { ...slot, uid: "x", status: "cancelled" },
      { ...slot, uid: "y", status: "rejected" },
      { ...slot, uid: "z", status: "pending" },
      { ...slot, hosts, attendees: [...attendees, { email: "b@example.org" }] },
      { ...slot, uid: "two", duration: 45, end: "2026-03-08T16:45:00Z" },
    ]),
  ]);
  const view = await loadOverview("test", {}, now, fetchImpl);
  const stats = weeklyStats(view);
  assert.deepEqual([stats.count, stats.minutes, stats.average], [2, 75, 38]);
  assert.equal(stats.history.length, 0);
  assert.equal(agendaFor(view).next?.join, undefined);
  const later = { ...view, now: Date.parse("2026-03-08T16:45:00Z") };
  assert.equal(agendaFor(later).next, undefined);
  assert.deepEqual(
    weeklyStats(later).history.map((m) => m.uid),
    ["two", "a"],
  );
});

test("links require HTTPS and cannot override an unresolved or physical location", async () => {
  const links = [
    "integrations:zoom",
    "Office",
    "http://example.org",
    "https://",
    null,
    "https://example.org/new",
  ];
  const { fetchImpl } = mock([
    page(
      links.map((location, i) => ({
        ...slot,
        uid: String(i),
        location,
        meetingUrl: "https://example.org/old",
      })),
    ),
  ]);
  const view = await loadOverview("test", {}, now, fetchImpl);
  assert.deepEqual(
    view.meetings.map((m) => m.join),
    [undefined, undefined, undefined, undefined, "https://example.org/old", "https://example.org/new"],
  );
});

test("seven-day fixture and filtering leave agenda independent", async () => {
  const view = await demoOverview({});
  for (const data of [view, { ...view, meetings: view.meetings.map((m) => ({ ...m, minutes: 30 })) }]) {
    const stats = weeklyStats(data);
    assert.deepEqual(
      stats.days.map((d) => d.count),
      [3, 5, 2, 6, 4, 1, 0],
    );
    assert.deepEqual([stats.count, duration(stats.minutes), stats.average], [21, "10h 30m", 30]);
    assert.equal(
      stats.days.reduce((sum, d) => sum + d.minutes, 0),
      stats.minutes,
    );
  }
  assert.ok(weeklyStats(view, 2).count < 21);
  assert.equal(agendaFor(view).minutes, 90);
});

test("legacy summary and top list preserve offset API and pagination without an error field", async () => {
  const fetchImpl: typeof fetch = async (url, init) => {
    assert.equal(new Headers(init?.headers).get("cal-api-version"), "2024-08-13");
    assert.ok(new URL(String(url)).searchParams.has("take"));
    return Response.json({ status: "success", data: [], pagination: { totalItems: 67 } });
  };
  const options = { accessToken: "test", fetchImpl };
  assert.equal((await fetchCalBookingSummaryByStatus({ ...options, status: "past" })).totalItems, 67);
  assert.equal((await fetchTopUpdatedBookings(options)).totalItems, 67);
});

test("permission and rate-limit responses retain their HTTP status without repeating a request", async () => {
  for (const status of [401, 403, 429]) {
    const { requests, fetchImpl } = mock([new Response(null, { status })]);
    await assert.rejects(loadOverview("test", {}, now, fetchImpl), { status });
    assert.equal(requests.length, 1);
  }
});

test("legacy proxy still authenticates, accepts offset filters and forwards upstream totals", async (t) => {
  const { GET } = await import("@/app/api/cal/bookings/route");
  const { NextRequest } = await import("next/server");
  const url = "http://localhost/api/cal/bookings?take=2&skip=4&status=past,cancelled";
  const api = t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const params = new URL(input).searchParams;
    assert.equal(params.get("take"), "2");
    assert.equal(params.get("skip"), "4");
    assert.equal(params.get("status"), "past,cancelled");
    assert.equal(new Headers(init.headers).get("cal-api-version"), "2024-08-13");
    return Response.json({ status: "success", data: [], pagination: { totalItems: 67 } });
  });
  assert.equal((await GET(new NextRequest(url))).status, 401);
  const headers = { authorization: "Bearer test" };
  assert.equal((await GET(new NextRequest(url + "&baseUrl=invalid", { headers }))).status, 400);
  const response = await GET(new NextRequest(url, { headers }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).pagination.totalItems, 67);
  assert.equal(api.mock.callCount(), 1);
});
