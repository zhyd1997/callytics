import assert from "node:assert/strict";
import test from "node:test";
import { demoOverview } from "./fixture";
import { demoInsights } from "./insights-fixture";
import { isInsightsView, pageQueryFromSearch } from "./query";

test("pageQueryFromSearch preserves repeated keys and empty values", () => {
  const query = pageQueryFromSearch(new URLSearchParams("view=insights&tab=patterns&tab=trends&metric="));
  assert.equal(query.view, "insights");
  assert.deepEqual(query.tab, ["patterns", "trends"]);
  assert.equal(query.metric, "");
});

test("insights view requires an exact view=insights value", () => {
  assert.equal(isInsightsView({}), false);
  assert.equal(isInsightsView({ view: "insights" }), true);
  assert.equal(isInsightsView({ view: ["insights", "overview"] }), true);
  assert.equal(isInsightsView({ view: "overview" }), false);
  assert.equal(isInsightsView({ view: "Insights" }), false);
});

test("default demo overview uses the fixture week and independent agenda day", () => {
  const view = demoOverview({});
  assert.equal(view.name, "Alex Davis");
  assert.equal(view.week, "2027-01-04");
  assert.equal(view.day, "2027-01-11");
  assert.equal(view.meetings.length, 21);
  assert.equal(view.separateDay?.length, 3);
});

test("overview query params restore week and day and ignore invalid dates", () => {
  const selected = demoOverview({ week: "2027-01-11", day: "2027-01-12" });
  assert.equal(selected.week, "2027-01-11");
  assert.equal(selected.day, "2027-01-12");
  assert.equal(selected.separateDay, undefined);

  const invalid = demoOverview({ week: "not-a-date", day: "2026-13-40" });
  assert.equal(invalid.week, "2027-01-11");
  assert.equal(invalid.day, "2027-01-11");
});

test("insights defaults, tabs, filters and invalid params stay deterministic", () => {
  const defaults = demoInsights({ view: "insights" });
  assert.equal(defaults.tab, "trends");
  assert.equal(defaults.range.preset, "30d");
  assert.equal(defaults.metric, "created");
  assert.equal(defaults.grain, "daily");
  assert.ok((defaults.trends?.created.current ?? 0) > 0);

  const filtered = demoInsights({
    view: "insights",
    tab: "patterns",
    range: "7d",
    eventTypeId: "12",
    grain: "weekly",
  });
  assert.equal(filtered.tab, "patterns");
  assert.equal(filtered.range.preset, "7d");
  assert.equal(filtered.eventTypeId, 12);
  assert.equal(filtered.grain, "weekly");
  assert.ok((filtered.patterns?.meetings ?? 0) > 0);

  const zones = demoInsights({
    view: "insights",
    tab: "time-zones",
    hoursFrom: "8",
    hoursTo: "17",
  });
  assert.equal(zones.tab, "time-zones");
  assert.equal(zones.hoursFrom, 8);
  assert.equal(zones.hoursTo, 17);
  assert.ok((zones.timeZones?.guestBookings ?? 0) > 0);

  const invalid = demoInsights({
    view: "insights",
    tab: "nope",
    range: "yesterday",
    eventTypeId: "x",
    grain: "hourly",
    metric: "booked",
    hoursFrom: "99",
  });
  assert.equal(invalid.tab, "trends");
  assert.equal(invalid.range.preset, "30d");
  assert.equal(invalid.eventTypeId, null);
  assert.equal(invalid.grain, "daily");
  assert.equal(invalid.metric, "created");
  assert.equal(invalid.hoursFrom, 9);
  assert.ok(invalid.invalid.includes("tab"));
  assert.ok(invalid.notices.includes("Some filters were invalid and were reset to safe defaults."));
});

test("direct navigation query strings rebuild the same demo views", () => {
  const overview = demoOverview(pageQueryFromSearch(new URLSearchParams("week=2027-01-04&day=2027-01-06")));
  assert.equal(overview.day, "2027-01-06");
  assert.equal(overview.separateDay, undefined);

  const insights = demoInsights(
    pageQueryFromSearch(new URLSearchParams("view=insights&tab=patterns&range=7d")),
  );
  assert.equal(insights.tab, "patterns");
  assert.equal(insights.range.preset, "7d");
});
