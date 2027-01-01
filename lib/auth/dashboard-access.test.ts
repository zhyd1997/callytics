import assert from "node:assert/strict";
import test from "node:test";
import { getRequestContext } from "@/lib/logger/server";
import { withDashboardRequest } from "./dashboard-request";

test("nested dashboard work reuses the active request id", async () => {
  await withDashboardRequest(async () => {
    const requestId = getRequestContext()?.requestId;
    assert.ok(requestId);
    await withDashboardRequest(async () => {
      assert.equal(getRequestContext()?.requestId, requestId);
    });
  });
});
