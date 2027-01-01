import assert from "node:assert/strict";
import test from "node:test";
import type { InsightsBooking } from "@/lib/schemas/insights";
import type { CalProfile } from "@/lib/types/cal";
import { catalogFrom, eventTypeOptions } from "./assemble";
import { insightsFilterModel, reconcileEventTypeCatalog } from "./filters";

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

const booking = (id: number, title: string): InsightsBooking => ({
  uid: `uid-${id}`,
  status: "accepted",
  start: "2026-12-16T09:00:00.000Z",
  end: "2026-12-16T09:30:00.000Z",
  duration: 30,
  createdAt: "2026-12-10T09:00:00.000Z",
  updatedAt: "2026-12-10T09:00:00.000Z",
  eventTypeId: id,
  eventType: { id, title, slug: title.toLowerCase().replaceAll(" ", "-") },
  attendees: [],
  hosts: [],
});

test("catalog keeps API titles and adds historical booking types", () => {
  const options = eventTypeOptions(
    catalogFrom(
      [{ id: 2, title: "Demo" }],
      [booking(2, "Ignored"), booking(9, "Archived workshop")],
    ),
  );
  assert.deepEqual(options, [
    { id: 9, name: "Archived workshop" },
    { id: 2, name: "Demo" },
  ]);
});

test("filter model preserves a selected type missing from the API list", () => {
  const model = insightsFilterModel(profile, { view: "insights", eventTypeId: "44" }, now, [
    { id: 2, title: "Demo" },
  ]);
  assert.equal(model.eventTypeId, 44);
  assert.deepEqual(
    model.eventTypes.map((item) => item.id),
    [2, 44],
  );
});

test("filter model uses booking labels when the event types API is unavailable", () => {
  const model = insightsFilterModel(
    profile,
    { view: "insights" },
    now,
    null,
    [booking(7, "Office hours")],
  );
  assert.deepEqual(model.eventTypes, [{ id: 7, name: "Office hours" }]);
});

test("catalog reconciliation keeps selected IDs and prefers real names", () => {
  const options = reconcileEventTypeCatalog(
    [
      [
        { id: 2, name: "Demo" },
        { id: 44, name: "Event type 44" },
      ],
      [
        { id: 2, name: "Event type 2" },
        { id: 9, name: "Archived workshop" },
        { id: 9, name: "Event type 9" },
      ],
    ],
    44,
  );
  assert.deepEqual(options, [
    { id: 9, name: "Archived workshop" },
    { id: 2, name: "Demo" },
    { id: 44, name: "Event type 44" },
  ]);
});

test("catalog reconciliation keeps the selected type when analytics are empty", () => {
  assert.deepEqual(
    reconcileEventTypeCatalog([[{ id: 2, name: "Demo" }], []], 44),
    [
      { id: 2, name: "Demo" },
      { id: 44, name: "Event type 44" },
    ],
  );
});
