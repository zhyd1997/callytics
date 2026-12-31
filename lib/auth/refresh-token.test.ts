import assert from "node:assert/strict";
import test from "node:test";
import prisma from "@/lib/prisma";
import { ErrorCode } from "@/lib/errors";
import { CAL_REFRESH_TOKEN_URL } from "@/constants/oauth";
import {
  getValidAccessToken,
  refreshCalAccessToken,
  TokenRefreshError,
} from "./refresh-token";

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

test("refresh success logs lifecycle events and keeps expires_in fallback", async (t) => {
  const previousLevel = process.env.LOG_LEVEL;
  const previousClient = process.env.CAL_COM_CLIENT_ID;
  const previousSecret = process.env.CAL_COM_CLIENT_SECRET;
  process.env.LOG_LEVEL = "info";
  process.env.CAL_COM_CLIENT_ID = "demo-client";
  process.env.CAL_COM_CLIENT_SECRET = "demo-secret";

  const originalFindFirst = prisma.account.findFirst;
  const originalUpdate = prisma.account.update;
  let updateCount = 0;

  prisma.account.findFirst = (async () => ({
    id: "account-1",
    refreshToken: "refresh-secret",
    refreshTokenExpiresAt: null,
    accessToken: "expired-access",
    accessTokenExpiresAt: new Date(Date.now() - 1000),
  })) as unknown as typeof prisma.account.findFirst;
  prisma.account.update = (async (args: { data: { accessTokenExpiresAt: Date } }) => {
    updateCount += 1;
    const lifetimeMs = args.data.accessTokenExpiresAt.getTime() - Date.now();
    assert.ok(lifetimeMs > 29 * 60 * 1000 && lifetimeMs <= 30 * 60 * 1000);
    return {};
  }) as unknown as typeof prisma.account.update;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(String(url), CAL_REFRESH_TOKEN_URL);
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer refresh-secret");
    return Response.json({
      access_token: "new-access-secret",
      refresh_token: "new-refresh-secret",
    });
  });

  try {
    const output = await captureLogs(async () => {
      const token = await getValidAccessToken("user-1");
      assert.equal(token, "new-access-secret");
    });
    assert.match(output, /auth.token.refresh.started/);
    assert.match(output, /auth.token.expiry.fallback_used/);
    assert.match(output, /auth.token.refresh.succeeded/);
    assert.equal(output.includes("new-access-secret"), false);
    assert.equal(output.includes("refresh-secret"), false);
    assert.equal(output.includes("demo-secret"), false);
    assert.equal(updateCount, 1);
  } finally {
    prisma.account.findFirst = originalFindFirst;
    prisma.account.update = originalUpdate;
    if (previousLevel === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = previousLevel;
    if (previousClient === undefined) delete process.env.CAL_COM_CLIENT_ID;
    else process.env.CAL_COM_CLIENT_ID = previousClient;
    if (previousSecret === undefined) delete process.env.CAL_COM_CLIENT_SECRET;
    else process.env.CAL_COM_CLIENT_SECRET = previousSecret;
  }
});

test("refresh failures distinguish missing accounts, expiry and upstream errors", async (t) => {
  const previousLevel = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = "info";
  const originalFindFirst = prisma.account.findFirst;

  prisma.account.findFirst = (async () => null) as unknown as typeof prisma.account.findFirst;

  try {
    const missing = await captureLogs(async () => {
      await assert.rejects(
        refreshCalAccessToken("user-1"),
        (error: unknown) =>
          error instanceof TokenRefreshError &&
          error.code === ErrorCode.OAUTH_ACCOUNT_NOT_FOUND &&
          error.status === 404,
      );
    });
    assert.match(missing, /auth.token.refresh.failed/);
    assert.match(missing, /auth.reauthentication.required/);
    assert.match(missing, /status=404/);
    assert.equal(missing.includes("upstream=404"), false);
    assert.equal(missing.includes("user-1"), false);

    prisma.account.findFirst = (async () => ({
      id: "account-1",
      refreshToken: "refresh-secret",
      refreshTokenExpiresAt: new Date(Date.now() - 1000),
    })) as unknown as typeof prisma.account.findFirst;
    await captureLogs(async () => {
      await assert.rejects(
        refreshCalAccessToken("user-1"),
        (error: unknown) =>
          error instanceof TokenRefreshError &&
          error.code === ErrorCode.OAUTH_REFRESH_TOKEN_EXPIRED,
      );
    });

    process.env.CAL_COM_CLIENT_ID = "demo-client";
    process.env.CAL_COM_CLIENT_SECRET = "demo-secret";
    prisma.account.findFirst = (async () => ({
      id: "account-1",
      refreshToken: "refresh-secret",
      refreshTokenExpiresAt: null,
    })) as unknown as typeof prisma.account.findFirst;
    t.mock.method(globalThis, "fetch", async () => new Response("nope", { status: 403 }));
    const failed = await captureLogs(async () => {
      await assert.rejects(
        refreshCalAccessToken("user-1"),
        (error: unknown) =>
          error instanceof TokenRefreshError &&
          error.code === ErrorCode.OAUTH_REFRESH_FAILED &&
          error.status === 403,
      );
    });
    assert.match(failed, /OAUTH_REFRESH_FAILED/);
    assert.equal(failed.includes("nope"), false);
    assert.equal(failed.includes("refresh-secret"), false);
  } finally {
    prisma.account.findFirst = originalFindFirst;
    if (previousLevel === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = previousLevel;
  }
});
