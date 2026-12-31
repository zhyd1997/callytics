import assert from "node:assert/strict";
import test from "node:test";
import {
  createLogger,
  createRequestId,
  getRequestContext,
  isValidRequestId,
  runWithRequestContext,
  sanitizeLogFields,
} from "./server";
import { resolveLogLevel, shouldLog } from "./config";

const captureLogs = async (fn: () => void | Promise<void>) => {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const originalOut = process.stdout.write.bind(process.stdout);
  const originalErr = process.stderr.write.bind(process.stderr);

  process.stdout.write = ((chunk: string | Uint8Array) => {
    stdout.push(String(chunk));
    return true;
  }) as typeof process.stdout.write;
  process.stderr.write = ((chunk: string | Uint8Array) => {
    stderr.push(String(chunk));
    return true;
  }) as typeof process.stderr.write;

  try {
    await fn();
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }

  return {
    stdout: stdout.join(""),
    stderr: stderr.join(""),
    lines: [...stdout, ...stderr]
      .join("")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
  };
};

test("log level filtering honors LOG_LEVEL", async () => {
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = "warn";
  try {
    assert.equal(resolveLogLevel(), "warn");
    assert.equal(shouldLog("info", "warn"), false);
    const logger = createLogger({ module: "test" });
    const captured = await captureLogs(() => {
      logger.debug({ event: "test.debug" });
      logger.info({ event: "test.info" });
      logger.warn({ event: "test.warn" });
      logger.error({ event: "test.error" });
    });
    assert.equal(captured.lines.some((line) => line.includes("test.debug")), false);
    assert.equal(captured.lines.some((line) => line.includes("test.info")), false);
    assert.equal(captured.lines.some((line) => line.includes("test.warn")), true);
    assert.equal(captured.lines.some((line) => line.includes("test.error")), true);
  } finally {
    if (previous === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = previous;
  }
});

test("production logging serializes structured JSON", async () => {
  const previousEnv = process.env.NODE_ENV;
  const previousLevel = process.env.LOG_LEVEL;
  Object.assign(process.env, { NODE_ENV: "production" });
  process.env.LOG_LEVEL = "info";
  try {
    const logger = createLogger({ module: "auth", provider: "calcom" });
    const captured = await captureLogs(() => {
      logger.error({
        event: "auth.token.refresh.failed",
        code: "OAUTH_REFRESH_FAILED",
        upstreamStatus: 403,
        durationMs: 215,
        requestId: "req_exampleid",
      });
    });
    const record = JSON.parse(captured.stderr.trim()) as Record<string, unknown>;
    assert.equal(record.level, "error");
    assert.equal(record.service, "callytics");
    assert.equal(record.module, "auth");
    assert.equal(record.provider, "calcom");
    assert.equal(record.event, "auth.token.refresh.failed");
    assert.equal(record.code, "OAUTH_REFRESH_FAILED");
    assert.equal(record.upstreamStatus, 403);
    assert.equal(record.durationMs, 215);
    assert.equal(record.requestId, "req_exampleid");
  } finally {
    Object.assign(process.env, { NODE_ENV: previousEnv });
    if (previousLevel === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = previousLevel;
  }
});

test("child loggers inherit scoped context", async () => {
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = "info";
  try {
    const child = createLogger({ module: "dashboard" }).child({
      operation: "overview",
      requestId: "req_childcontext",
    });
    const captured = await captureLogs(() => {
      child.info({ event: "dashboard.load.started" });
    });
    assert.match(captured.stdout, /dashboard.load.started/);
    assert.match(captured.stdout, /req_childcontext/);
  } finally {
    if (previous === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = previous;
  }
});

test("sensitive fields are excluded from structured logs", async () => {
  const sanitized = sanitizeLogFields({
    event: "auth.token.refresh.failed",
    accessToken: "secret-access",
    refreshToken: "secret-refresh",
    authorization: "Bearer secret",
    cookie: "session=abc",
    email: "person@example.org",
    nested: { token: "nope" },
    code: "OAUTH_REFRESH_FAILED",
  });

  assert.deepEqual(sanitized, {
    event: "auth.token.refresh.failed",
    code: "OAUTH_REFRESH_FAILED",
  });

  const previousEnv = process.env.NODE_ENV;
  const previousLevel = process.env.LOG_LEVEL;
  Object.assign(process.env, { NODE_ENV: "production" });
  process.env.LOG_LEVEL = "info";
  try {
    const logger = createLogger();
    const captured = await captureLogs(() => {
      logger.error({
        event: "auth.token.refresh.failed",
        code: "OAUTH_REFRESH_FAILED",
        ...({
          accessToken: "secret-access",
          refresh_token: "secret-refresh",
          email: "person@example.org",
        } as Record<string, string>),
      });
    });
    assert.equal(captured.stderr.includes("secret-access"), false);
    assert.equal(captured.stderr.includes("secret-refresh"), false);
    assert.equal(captured.stderr.includes("person@example.org"), false);
  } finally {
    Object.assign(process.env, { NODE_ENV: previousEnv });
    if (previousLevel === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = previousLevel;
  }
});

test("request context stays isolated across concurrent work", async () => {
  const first = createRequestId();
  const second = createRequestId();
  assert.equal(isValidRequestId(first), true);
  assert.equal(isValidRequestId("client-supplied"), false);

  const seen = await Promise.all([
    runWithRequestContext({ requestId: first }, async () => {
      await Promise.all([
        Promise.resolve().then(() => getRequestContext()?.requestId),
        Promise.resolve().then(() => getRequestContext()?.requestId),
      ]);
      return getRequestContext()?.requestId;
    }),
    runWithRequestContext({ requestId: second }, async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return getRequestContext()?.requestId;
    }),
  ]);

  assert.deepEqual(seen, [first, second]);
  assert.equal(getRequestContext(), undefined);
});
