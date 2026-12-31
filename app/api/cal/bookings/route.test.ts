import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { classifyDashboardLoadError, shouldLogDashboardFailure } from "@/lib/dashboard-errors";
import { TokenRefreshError } from "@/lib/auth/refresh-token";
import { CalRequestError } from "@/lib/dal/calProfile";
import { ErrorCode } from "@/lib/errors";

const captureLogs = async (fn: () => Promise<void>) => {
  const lines: string[] = [];
  const originalOut = process.stdout.write.bind(process.stdout);
  const originalErr = process.stderr.write.bind(process.stderr);
  const collect = ((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  }) as typeof process.stdout.write;
  process.stdout.write = collect;
  process.stderr.write = collect;
  try {
    await fn();
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }
  return lines.join("");
};

test("bookings route returns safe error envelopes without upstream payloads", async (t) => {
  const previousLevel = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = "info";
  const { GET } = await import("@/app/api/cal/bookings/route");
  const url = "http://localhost/api/cal/bookings?take=2";
  const headers = { authorization: "Bearer test-token" };

  t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      {
        status: "error",
        error: "upstream-secret-payload",
        attendees: [{ email: "guest@example.org" }],
      },
      { status: 403 },
    ),
  );

  try {
    const output = await captureLogs(async () => {
      const unauthorized = await GET(new NextRequest(url));
      assert.equal(unauthorized.status, 401);
      const unauthorizedBody = await unauthorized.json();
      assert.equal(unauthorizedBody.status, "error");
      assert.equal("details" in unauthorizedBody.error, false);

      const invalid = await GET(
        new NextRequest(url + "&baseUrl=invalid", { headers }),
      );
      assert.equal(invalid.status, 400);
      const invalidBody = await invalid.json();
      assert.equal(invalidBody.error.message, "Invalid query parameters.");
      assert.equal("details" in invalidBody.error, false);

      const failed = await GET(new NextRequest(url, { headers }));
      assert.equal(failed.status, 403);
      const failedBody = await failed.json();
      assert.equal(failedBody.status, "error");
      assert.equal(failedBody.error.message, "Cal.com bookings request failed.");
      assert.equal("details" in failedBody.error, false);
      assert.equal(JSON.stringify(failedBody).includes("upstream-secret-payload"), false);
      assert.equal(JSON.stringify(failedBody).includes("guest@example.org"), false);
      assert.equal(JSON.stringify(failedBody).includes("test-token"), false);
    });

    assert.equal(output.includes("upstream-secret-payload"), false);
    assert.equal(output.includes("guest@example.org"), false);
    assert.equal(output.includes("test-token"), false);
    const terminalFailures = output
      .split("\n")
      .filter((line) => line.includes("api.bookings.request.failed"));
    assert.equal(terminalFailures.length, 1);
  } finally {
    if (previousLevel === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = previousLevel;
  }
});

test("dashboard reconnect and rate-limit classification stays intact", () => {
  assert.deepEqual(
    classifyDashboardLoadError(new CalRequestError(401, ErrorCode.CAL_API_REQUEST_FAILED)),
    {
      status: 401,
      reconnect: true,
      limited: false,
      code: ErrorCode.CAL_API_REQUEST_FAILED,
    },
  );
  assert.equal(classifyDashboardLoadError(new CalRequestError(429)).limited, true);
  assert.equal(
    classifyDashboardLoadError(
      new TokenRefreshError("Refresh token has expired", 401, undefined, ErrorCode.OAUTH_REFRESH_TOKEN_EXPIRED),
    ).reconnect,
    true,
  );
  assert.equal(
    classifyDashboardLoadError(
      new TokenRefreshError("No Cal.com account found for user", 404, undefined, ErrorCode.OAUTH_ACCOUNT_NOT_FOUND),
    ).reconnect,
    true,
  );
  const missingAccount = new TokenRefreshError(
    "No Cal.com account found for user",
    404,
    undefined,
    ErrorCode.OAUTH_ACCOUNT_NOT_FOUND,
  );
  assert.equal(shouldLogDashboardFailure(missingAccount), true);
  const refreshFailure = new TokenRefreshError(
    "Failed to refresh access token",
    403,
    undefined,
    ErrorCode.OAUTH_REFRESH_FAILED,
  );
  refreshFailure.recorded = true;
  assert.equal(shouldLogDashboardFailure(refreshFailure), false);
});
