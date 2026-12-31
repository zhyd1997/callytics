import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import {
  SERVICE_NAME,
  isAllowedLogField,
  isProductionLogging,
  isSensitiveLogKey,
  resolveLogLevel,
  shouldLog,
  type LogLevel,
} from "./config";

if (typeof window !== "undefined") {
  throw new Error("The Callytics logger can only be imported on the server.");
}

export type LogFields = {
  readonly module?: string;
  readonly provider?: string;
  readonly event: string;
  readonly requestId?: string;
  readonly code?: string;
  readonly status?: number;
  readonly upstreamStatus?: number;
  readonly durationMs?: number;
  readonly operation?: string;
  readonly method?: string;
  readonly endpoint?: string;
  readonly apiVersion?: string;
  readonly pageCount?: number;
  readonly reason?: string;
  readonly errorClass?: string;
};

export type Logger = {
  debug: (fields: LogFields) => void;
  info: (fields: LogFields) => void;
  warn: (fields: LogFields) => void;
  error: (fields: LogFields) => void;
  child: (bindings: Partial<LogFields>) => Logger;
};

export type RequestContext = {
  readonly requestId: string;
};

type LogRecord = {
  level: LogLevel;
  time: string;
  service: string;
} & LogFields;

const requestContext = new AsyncLocalStorage<RequestContext>();

const REQUEST_ID_PATTERN = /^req_[a-zA-Z0-9]{8,64}$/;

export const createRequestId = (): string =>
  `req_${crypto.randomUUID().replace(/-/g, "")}`;

export const isValidRequestId = (value: string): boolean =>
  REQUEST_ID_PATTERN.test(value);

export const getRequestContext = (): RequestContext | undefined =>
  requestContext.getStore();

export const runWithRequestContext = <T>(
  context: RequestContext,
  fn: () => T,
): T => requestContext.run(context, fn);

const redactValue = (key: string, value: unknown): unknown => {
  if (isSensitiveLogKey(key)) {
    return "[redacted]";
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  return undefined;
};

export const sanitizeLogFields = (
  fields: Record<string, unknown>,
): Record<string, string | number | boolean> => {
  const sanitized: Record<string, string | number | boolean> = {};

  for (const [key, value] of Object.entries(fields)) {
    if (!isAllowedLogField(key) || value === undefined) {
      continue;
    }

    const redacted = redactValue(key, value);
    if (
      typeof redacted === "string" ||
      typeof redacted === "number" ||
      typeof redacted === "boolean"
    ) {
      sanitized[key] = redacted;
    }
  }

  return sanitized;
};

const formatPretty = (record: LogRecord): string => {
  const parts = [
    record.time,
    record.level.toUpperCase().padEnd(5),
    record.module ?? "app",
    record.event,
  ];

  if (record.code) parts.push(record.code);
  if (typeof record.status === "number") parts.push(`status=${record.status}`);
  if (typeof record.upstreamStatus === "number") {
    parts.push(`upstream=${record.upstreamStatus}`);
  }
  if (typeof record.durationMs === "number") parts.push(`${record.durationMs}ms`);
  if (record.requestId) parts.push(record.requestId);
  if (record.reason) parts.push(record.reason);

  return parts.join(" ");
};

const ignoreStreamError = () => undefined;
let outputStreamsGuarded = false;

const guardOutputStreams = () => {
  if (outputStreamsGuarded) {
    return;
  }

  outputStreamsGuarded = true;
  process.stdout.on("error", ignoreStreamError);
  process.stderr.on("error", ignoreStreamError);
};

const writeRecord = (record: LogRecord): void => {
  const line = isProductionLogging()
    ? JSON.stringify(record)
    : formatPretty(record);
  const stream = record.level === "warn" || record.level === "error"
    ? process.stderr
    : process.stdout;
  guardOutputStreams();
  stream.write(`${line}\n`);
};

const emit = (
  level: LogLevel,
  bindings: Partial<LogFields>,
  fields: LogFields,
): void => {
  if (!shouldLog(level, resolveLogLevel())) {
    return;
  }

  const context = getRequestContext();
  const merged: Record<string, unknown> = {
    ...bindings,
    ...fields,
    ...(context?.requestId && !fields.requestId && !bindings.requestId
      ? { requestId: context.requestId }
      : {}),
  };

  const sanitized = sanitizeLogFields(merged);
  const event = typeof sanitized.event === "string" ? sanitized.event : "app.log";

  const record = {
    level,
    time: new Date().toISOString(),
    service: SERVICE_NAME,
    ...sanitized,
    event,
  } as LogRecord;

  writeRecord(record);
};

export const createLogger = (bindings: Partial<LogFields> = {}): Logger => ({
  debug: (fields) => emit("debug", bindings, fields),
  info: (fields) => emit("info", bindings, fields),
  warn: (fields) => emit("warn", bindings, fields),
  error: (fields) => emit("error", bindings, fields),
  child: (childBindings) => createLogger({ ...bindings, ...childBindings }),
});

export const logger = createLogger();

export const errorClassName = (error: unknown): string =>
  error instanceof Error ? error.constructor.name : "Unknown";
