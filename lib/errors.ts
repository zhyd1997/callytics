/**
 * Stable machine-readable error codes for Cal.com API and OAuth failures.
 * These describe failure reasons rather than duplicating HTTP status codes.
 */
export const ErrorCode = {
  CAL_API_REQUEST_FAILED: "CAL_API_REQUEST_FAILED",
  CAL_API_TIMEOUT: "CAL_API_TIMEOUT",
  CAL_API_NETWORK_ERROR: "CAL_API_NETWORK_ERROR",
  CAL_API_INVALID_JSON: "CAL_API_INVALID_JSON",
  CAL_API_INVALID_RESPONSE: "CAL_API_INVALID_RESPONSE",
  CAL_PAGINATION_CURSOR_MISSING: "CAL_PAGINATION_CURSOR_MISSING",
  CAL_PAGINATION_CURSOR_REPEATED: "CAL_PAGINATION_CURSOR_REPEATED",
  CAL_PAGINATION_LIMIT_EXCEEDED: "CAL_PAGINATION_LIMIT_EXCEEDED",
  OAUTH_REFRESH_FAILED: "OAUTH_REFRESH_FAILED",
  OAUTH_REFRESH_TOKEN_EXPIRED: "OAUTH_REFRESH_TOKEN_EXPIRED",
  OAUTH_REFRESH_TOKEN_MISSING: "OAUTH_REFRESH_TOKEN_MISSING",
  OAUTH_ACCESS_TOKEN_MISSING: "OAUTH_ACCESS_TOKEN_MISSING",
  OAUTH_REFRESH_INVALID_RESPONSE: "OAUTH_REFRESH_INVALID_RESPONSE",
  OAUTH_ACCOUNT_NOT_FOUND: "OAUTH_ACCOUNT_NOT_FOUND",
  OAUTH_CONFIGURATION_ERROR: "OAUTH_CONFIGURATION_ERROR",
  OAUTH_TOKEN_PERSIST_FAILED: "OAUTH_TOKEN_PERSIST_FAILED",
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export type CalRequestMeta = {
  readonly operation?: string;
  readonly method?: string;
  readonly endpoint?: string;
  readonly apiVersion?: string;
  readonly durationMs?: number;
  readonly pageCount?: number;
  readonly upstreamStatus?: number;
};

export const isAbortError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") {
    return false;
  }

  const name = "name" in error ? String(error.name) : "";
  return name === "AbortError" || name === "TimeoutError";
};

export const classifyFetchFailure = (
  error: unknown,
): typeof ErrorCode.CAL_API_TIMEOUT | typeof ErrorCode.CAL_API_NETWORK_ERROR =>
  isAbortError(error) ? ErrorCode.CAL_API_TIMEOUT : ErrorCode.CAL_API_NETWORK_ERROR;

export const classifyBodyFailure = (
  error: unknown,
):
  | typeof ErrorCode.CAL_API_INVALID_JSON
  | typeof ErrorCode.CAL_API_TIMEOUT
  | typeof ErrorCode.CAL_API_NETWORK_ERROR =>
  error instanceof SyntaxError
    ? ErrorCode.CAL_API_INVALID_JSON
    : classifyFetchFailure(error);
