import assert from "node:assert/strict";
import test from "node:test";
import {
  isInsightsQuery,
  pageQueryFromSearch,
  pageQueryKey,
  parsePageQueryKey,
} from "./query";

test("insights view detection honors the first query value", () => {
  assert.equal(isInsightsQuery({}), false);
  assert.equal(isInsightsQuery({ view: "insights" }), true);
  assert.equal(isInsightsQuery({ view: ["insights", "overview"] }), true);
  assert.equal(isInsightsQuery({ view: "overview" }), false);
});

test("page query keys are stable across insertion order", () => {
  const left = pageQueryKey({ view: "insights", tab: "patterns", range: "7d" });
  const right = pageQueryKey({ range: "7d", tab: "patterns", view: "insights" });
  assert.equal(left, right);
  assert.deepEqual(parsePageQueryKey(left), {
    range: "7d",
    tab: "patterns",
    view: "insights",
  });
});

test("search params and page queries share one normalized key", () => {
  const search = new URLSearchParams("view=insights&tab=patterns&range=7d");
  assert.equal(
    pageQueryKey(pageQueryFromSearch(search)),
    pageQueryKey({ range: "7d", tab: "patterns", view: "insights" }),
  );
});
