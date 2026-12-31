import test from "node:test";
import assert from "node:assert/strict";
import { betterAuth } from "better-auth";
import { memoryAdapter, type MemoryDB } from "better-auth/adapters/memory";
import { NextRequest } from "next/server";
import { CAL_TOKEN_URL, CAL_PROFILE_ENDPOINT, OAUTH_CALLBACK_PATH } from "@/constants/oauth";
import { calProvider } from "./cal-provider";

test("legacy Cal.com authorization, callback forwarding, account mapping and sign out with local fixtures", async (t) => {
  const baseURL = "http://localhost:3000";
  process.env.NEXT_PUBLIC_APP_URL = baseURL;
  const { GET } = await import("@/app/api/cal/oauth/callback/route");
  const db: MemoryDB = { user: [], session: [], account: [], verification: [] };
  const redirectURI = baseURL + OAUTH_CALLBACK_PATH;
  const auth = betterAuth({
    baseURL,
    secret: "local-fixture-only-0000000000000000000",
    database: memoryAdapter(db),
    plugins: [calProvider("demo-client", "demo-secret", redirectURI)],
  });
  const post = (path: string, body: object, cookie = "") =>
    auth.handler(
      new Request(baseURL + "/api/auth/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: baseURL, cookie },
        body: JSON.stringify(body),
      }),
    );
  const cookies = (response: Response) =>
    response.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (String(url) === CAL_TOKEN_URL) {
      const body = new URLSearchParams(String(init.body));
      assert.equal(body.get("code"), "demo-code");
      assert.equal(body.get("redirect_uri"), redirectURI);
      return Response.json({
        access_token: "demo-access",
        refresh_token: "demo-refresh",
        expires_in: 1800,
      });
    }
    assert.equal(String(url), CAL_PROFILE_ENDPOINT);
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer demo-access");
    return Response.json({
      status: "success",
      data: { id: 27, name: "Demo", email: "demo@example.org" },
    });
  });

  const start = await post("sign-in/oauth2", { providerId: "calcom", callbackURL: "/dashboard" });
  const authorize = new URL((await start.json()).url);
  assert.equal(authorize.origin + authorize.pathname, "https://app.cal.com/auth/oauth2/authorize");
  assert.equal(authorize.searchParams.get("scope"), "BOOKING_READ PROFILE_READ EVENT_TYPE_READ INSIGHTS_READ SCHEDULE_READ");
  assert.equal(authorize.searchParams.get("redirect_uri"), redirectURI);
  const state = authorize.searchParams.get("state");
  assert.ok(state);
  const callback = await GET(
    new NextRequest(redirectURI + "?" + new URLSearchParams({ state, code: "demo-code" })),
  );
  const forward = new URL(callback.headers.get("location")!);
  assert.equal(forward.pathname, "/api/auth/oauth2/callback/calcom");
  assert.equal(forward.searchParams.get("state"), state);
  const session = await auth.handler(new Request(forward, { headers: { cookie: cookies(start) } }));
  assert.equal(new URL(session.headers.get("location")!, baseURL).pathname, "/dashboard");
  assert.equal(db.account[0].accountId, "27");
  assert.equal(db.session.length, 1);
  await post("sign-out", {}, cookies(session));
  assert.equal(db.session.length, 0);
});
