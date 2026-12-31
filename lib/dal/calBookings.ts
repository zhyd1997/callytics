import { calBookingsQuerySchema } from "@/lib/schemas/calBookings";
import {
  CAL_API_BASE_URL,
  CAL_API_VERSION,
  CAL_BOOKINGS_ENDPOINT,
} from "@/constants/oauth";
import {
  classifyBodyFailure,
  classifyFetchFailure,
  ErrorCode,
  type CalRequestMeta,
  type ErrorCode as ErrorCodeName,
} from "@/lib/errors";
import { createLogger } from "@/lib/logger/server";

const calLogger = createLogger({ module: "calcom", provider: "calcom" });

export type FetchCalBookingsOptions = {
  readonly accessToken: string;
  readonly query?: Record<string, unknown>;
  readonly signal?: AbortSignal;
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly fetchImpl?: typeof fetch;
};

export class CalBookingsApiError extends Error {
  readonly status: number;
  readonly details: unknown;
  readonly code: ErrorCodeName;
  readonly operation?: string;
  readonly method?: string;
  readonly endpoint?: string;
  readonly apiVersion?: string;
  readonly durationMs?: number;
  readonly upstreamStatus?: number;

  constructor(
    message: string,
    status: number,
    details: unknown,
    code: ErrorCodeName = ErrorCode.CAL_API_REQUEST_FAILED,
    meta: CalRequestMeta = {},
  ) {
    super(message);
    this.name = "CalBookingsApiError";
    this.status = status;
    this.details = details;
    this.code = code;
    this.operation = meta.operation;
    this.method = meta.method;
    this.endpoint = meta.endpoint;
    this.apiVersion = meta.apiVersion;
    this.durationMs = meta.durationMs;
    this.upstreamStatus = meta.upstreamStatus;
  }
}

const buildQueryString = (query?: Record<string, unknown>) => {
  if (!query) {
    return "";
  }

  const parsed = calBookingsQuerySchema.parse(query);
  const params = new URLSearchParams();

  // Helper to add array parameters
  const addArrayParam = (key: string, value: unknown) => {
    if (Array.isArray(value) && value.length > 0) {
      params.set(key, value.join(","));
    }
  };

  // Helper to add string parameters
  const addStringParam = (key: string, value: unknown) => {
    if (typeof value === "string" && value) {
      params.set(key, value);
    }
  };

  // Helper to add numeric parameters
  const addNumericParam = (key: string, value: unknown) => {
    if (typeof value === "number") {
      params.set(key, String(value));
    }
  };

  // Array parameters
  addArrayParam("status", parsed.status);
  addArrayParam("eventTypeIds", parsed.eventTypeIds);
  addArrayParam("teamIds", parsed.teamIds);

  // String parameters
  const stringParams = [
    "attendeeEmail", "attendeeName", "bookingUid", "eventTypeId", "teamId",
    "afterStart", "beforeEnd", "afterCreatedAt", "beforeCreatedAt",
    "afterUpdatedAt", "beforeUpdatedAt", "sortStart", "sortEnd",
    "sortCreated", "sortUpdatedAt"
  ] as const;

  for (const key of stringParams) {
    addStringParam(key, parsed[key]);
  }

  // Numeric parameters
  addNumericParam("take", parsed.take);
  addNumericParam("skip", parsed.skip);

  const qs = params.toString();
  return qs.length ? `?${qs}` : "";
};

const resolveBaseUrl = (baseUrl?: string) => {
  const resolved = baseUrl ?? process.env.CAL_API_BASE_URL ?? CAL_API_BASE_URL;
  return resolved.trim().replace(/\/$/, "");
};

const resolveApiVersion = (apiVersion?: string) => {
  return apiVersion ?? process.env.CAL_API_VERSION ?? CAL_API_VERSION;
};

const REQUEST_TIMEOUT_MS = 15000;

export const fetchCalBookings = async (
  options: FetchCalBookingsOptions,
): Promise<unknown> => {
  const {
    accessToken,
    query,
    signal,
    baseUrl,
    apiVersion,
    fetchImpl = fetch,
  } = options;

  if (!accessToken || typeof accessToken !== "string") {
    throw new Error("A valid Cal.com access token is required.");
  }

  const trimmedToken = accessToken.trim();
  if (!trimmedToken) {
    throw new Error("Cal.com access token cannot be empty.");
  }

  const resolvedBaseUrl = resolveBaseUrl(baseUrl);
  const resolvedApiVersion = resolveApiVersion(apiVersion);

  const url = `${resolvedBaseUrl}${CAL_BOOKINGS_ENDPOINT}${buildQueryString(query)}`;
  const started = Date.now();
  const meta = {
    operation: "bookings.legacy",
    method: "GET",
    endpoint: "bookings",
    apiVersion: resolvedApiVersion,
  };
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${trimmedToken}`,
        Accept: "application/json",
        "cal-api-version": resolvedApiVersion,
      },
      signal: requestSignal,
      cache: "no-store",
    });
  } catch (error) {
    throw new CalBookingsApiError(
      "Cal.com bookings request failed.",
      502,
      undefined,
      classifyFetchFailure(error),
      { ...meta, durationMs: Date.now() - started },
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    throw new CalBookingsApiError(
      "Cal.com bookings request failed.",
      response.ok ? 502 : response.status,
      undefined,
      classifyBodyFailure(error),
      {
        ...meta,
        durationMs: Date.now() - started,
        upstreamStatus: response.status,
      },
    );
  }

  const durationMs = Date.now() - started;

  if (!response.ok) {
    throw new CalBookingsApiError(
      "Cal.com bookings request failed.",
      response.status,
      undefined,
      ErrorCode.CAL_API_REQUEST_FAILED,
      { ...meta, durationMs, upstreamStatus: response.status },
    );
  }

  calLogger.debug({
    event: "cal.api.request.succeeded",
    operation: meta.operation,
    method: meta.method,
    endpoint: meta.endpoint,
    apiVersion: meta.apiVersion,
    upstreamStatus: response.status,
    durationMs,
  });

  return payload;
};
