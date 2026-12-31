export const SERVICE_NAME = "callytics";

export const LOG_LEVELS = ["debug", "info", "warn", "error"] as const;

export type LogLevel = (typeof LOG_LEVELS)[number];

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export const ALLOWED_LOG_FIELDS = [
  "level",
  "time",
  "service",
  "module",
  "provider",
  "event",
  "requestId",
  "code",
  "status",
  "upstreamStatus",
  "durationMs",
  "operation",
  "method",
  "endpoint",
  "apiVersion",
  "pageCount",
  "reason",
  "errorClass",
] as const;

export type AllowedLogField = (typeof ALLOWED_LOG_FIELDS)[number];

const ALLOWED_FIELD_SET = new Set<string>(ALLOWED_LOG_FIELDS);

const SENSITIVE_KEY_PATTERN =
  /(token|secret|password|authorization|cookie|session|email|credential|database_url|connectionstring)/i;

export const isLogLevel = (value: string): value is LogLevel =>
  (LOG_LEVELS as readonly string[]).includes(value);

export const resolveLogLevel = (
  env: NodeJS.ProcessEnv = process.env,
): LogLevel => {
  const configured = env.LOG_LEVEL?.trim().toLowerCase();
  if (configured && isLogLevel(configured)) {
    return configured;
  }

  return "info";
};

export const shouldLog = (level: LogLevel, minimum: LogLevel): boolean =>
  LEVEL_RANK[level] >= LEVEL_RANK[minimum];

export const isProductionLogging = (
  env: NodeJS.ProcessEnv = process.env,
): boolean => env.NODE_ENV === "production";

export const isAllowedLogField = (key: string): key is AllowedLogField =>
  ALLOWED_FIELD_SET.has(key);

export const isSensitiveLogKey = (key: string): boolean =>
  SENSITIVE_KEY_PATTERN.test(key);
