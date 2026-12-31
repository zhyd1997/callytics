import { CAL_PROFILE_ENDPOINT } from "@/constants/oauth";
import { profilePayload, type CalProfile } from "@/lib/types/cal";
import {
  classifyBodyFailure,
  classifyFetchFailure,
  ErrorCode,
  type CalRequestMeta,
  type ErrorCode as ErrorCodeName,
} from "@/lib/errors";
import { createLogger } from "@/lib/logger/server";

const calLogger = createLogger({ module: "calcom", provider: "calcom" });

export class CalRequestError extends Error {
  readonly status: number;
  readonly code: ErrorCodeName;
  readonly operation?: string;
  readonly method?: string;
  readonly endpoint?: string;
  readonly apiVersion?: string;
  readonly durationMs?: number;
  readonly pageCount?: number;
  readonly upstreamStatus?: number;

  constructor(
    status: number,
    code: ErrorCodeName = ErrorCode.CAL_API_REQUEST_FAILED,
    meta: CalRequestMeta = {},
  ) {
    super("Cal.com request failed");
    this.name = "CalRequestError";
    this.status = status;
    this.code = code;
    this.operation = meta.operation;
    this.method = meta.method;
    this.endpoint = meta.endpoint;
    this.apiVersion = meta.apiVersion;
    this.durationMs = meta.durationMs;
    this.pageCount = meta.pageCount;
    this.upstreamStatus = meta.upstreamStatus;
  }
}

const endpointIdFromUrl = (url: string): string => {
  try {
    const path = new URL(url).pathname;
    if (path.endsWith("/me")) return "profile";
    if (path.endsWith("/bookings")) return "bookings";
    if (path.endsWith("/event-types")) return "event-types";
    if (path.includes("/insights/")) return "insights";
  } catch {
    // Fall through to a generic identifier rather than logging the raw URL.
  }

  return "calcom";
};

export async function getCalJson(
  url: string,
  accessToken: string,
  fetchImpl: typeof fetch,
  version?: string,
  meta: CalRequestMeta = {},
) {
  const started = Date.now();
  const endpoint = meta.endpoint ?? endpointIdFromUrl(url);
  const operation = meta.operation ?? (endpoint === "profile" ? "profile.get" : "bookings.list");
  const requestMeta = {
    operation,
    method: "GET",
    endpoint,
    apiVersion: version,
  };

  let response: Response;
  try {
    response = await fetchImpl(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        ...(version && { "cal-api-version": version }),
      },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
      redirect: "error",
    });
  } catch (error) {
    throw new CalRequestError(502, classifyFetchFailure(error), {
      ...requestMeta,
      durationMs: Date.now() - started,
    });
  }

  if (!response.ok) {
    throw new CalRequestError(response.status, ErrorCode.CAL_API_REQUEST_FAILED, {
      ...requestMeta,
      durationMs: Date.now() - started,
      upstreamStatus: response.status,
    });
  }

  try {
    const payload = (await response.json()) as unknown;
    const durationMs = Date.now() - started;
    calLogger.debug({
      event: "cal.api.request.succeeded",
      operation,
      method: "GET",
      endpoint,
      ...(version && { apiVersion: version }),
      upstreamStatus: response.status,
      durationMs,
    });
    return payload;
  } catch (error) {
    throw new CalRequestError(502, classifyBodyFailure(error), {
      ...requestMeta,
      durationMs: Date.now() - started,
      upstreamStatus: response.status,
    });
  }
}

export async function fetchCalProfile(accessToken?: string, fetchImpl = fetch) {
  if (!accessToken) throw new CalRequestError(401);
  const result = profilePayload.safeParse(
    await getCalJson(CAL_PROFILE_ENDPOINT, accessToken, fetchImpl, undefined, {
      operation: "profile.get",
      endpoint: "profile",
    }),
  );
  if (!result.success) {
    throw new CalRequestError(502, ErrorCode.CAL_API_INVALID_RESPONSE, {
      operation: "profile.get",
      method: "GET",
      endpoint: "profile",
    });
  }
  return result.data.data;
}

export const accountInfo = (profile: CalProfile) => ({
  id: String(profile.id),
  name: profile.name || profile.username || undefined,
  email: profile.email ?? undefined,
  image: profile.avatarUrl || undefined,
  emailVerified: true,
});
