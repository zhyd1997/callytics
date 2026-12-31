import type { CalBookingsQuery } from "@/lib/schemas/calBookings";
import type { Meeting } from "@/lib/types/meeting";
import { NextRequest, NextResponse } from "next/server";
import { CalBookingsApiError } from "@/lib/dal/calBookings";
import {
  fetchNormalizedCalBookings,
  mapNormalizedCalBookingsToMeeting,
} from "@/lib/dto/calBookings";
import { calBookingsQuerySchema } from "@/lib/schemas/calBookings";
import { ZodError } from "zod";
import {
  createLogger,
  createRequestId,
  errorClassName,
  runWithRequestContext,
} from "@/lib/logger/server";

export const dynamic = "force-dynamic";

const routeLogger = createLogger({ module: "bookings", provider: "calcom" });

function parseAuthorizationHeader(request: NextRequest) {
  const header = request.headers.get("authorization") ?? request.headers.get("Authorization");
  if (!header) {
    return null;
  }

  const trimmed = header.trim();
  if (!trimmed.toLowerCase().startsWith("bearer ")) {
    return null;
  }

  const token = trimmed.slice(7).trim();
  return token.length ? token : null;
}

function mapSearchParamsToQuery(searchParams: URLSearchParams): CalBookingsQuery | undefined {
  if ([...searchParams.keys()].length === 0) {
    return undefined;
  }

  const accumulator = new Map<string, string[]>();
  for (const [key, value] of searchParams.entries()) {
    const trimmed = value.trim();
    if (!trimmed.length) {
      continue;
    }

    const existing = accumulator.get(key);
    if (existing) {
      existing.push(trimmed);
    } else {
      accumulator.set(key, [trimmed]);
    }
  }

  const raw: Record<string, unknown> = {};
  for (const [key, values] of accumulator.entries()) {
    raw[key] = values.length === 1 ? values[0] : values;
  }

  if (!Object.keys(raw).length) {
    return undefined;
  }

  return calBookingsQuerySchema.parse(raw);
}

const createEmptyPagination = (query?: CalBookingsQuery) => {
  const take = typeof query?.take === "number" && query.take > 0 ? query.take : 0;
  const skip = typeof query?.skip === "number" && query.skip >= 0 ? query.skip : 0;
  const currentPage = take > 0 ? Math.floor(skip / take) : 0;

  return {
    totalItems: 0,
    remainingItems: 0,
    returnedItems: 0,
    itemsPerPage: take,
    currentPage,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: skip > 0,
  };
};

const createMeetingErrorResponse = (
  message: string,
  query?: CalBookingsQuery,
): Meeting => ({
  status: "error",
  data: [],
  pagination: createEmptyPagination(query),
  error: { message },
});

export async function GET(request: NextRequest) {
  return runWithRequestContext({ requestId: createRequestId() }, () =>
    handleBookingsRequest(request),
  );
}

async function handleBookingsRequest(request: NextRequest) {
  const started = Date.now();
  const accessToken = parseAuthorizationHeader(request);
  if (!accessToken) {
    routeLogger.warn({
      event: "api.bookings.unauthorized",
      operation: "bookings.legacy",
      status: 401,
      durationMs: Date.now() - started,
    });
    return NextResponse.json(
      createMeetingErrorResponse(
        "Missing or invalid Authorization header. Expected `Bearer <token>`.",
      ),
      { status: 401 },
    );
  }

  let query: CalBookingsQuery | undefined;
  try {
    query = mapSearchParamsToQuery(request.nextUrl.searchParams);
  } catch (error) {
    routeLogger.warn({
      event: "api.bookings.invalid_query",
      operation: "bookings.legacy",
      status: 400,
      errorClass: errorClassName(error),
      durationMs: Date.now() - started,
    });
    if (error instanceof ZodError) {
      return NextResponse.json(
        createMeetingErrorResponse("Invalid query parameters."),
        { status: 400 },
      );
    }

    return NextResponse.json(
      createMeetingErrorResponse("Failed to parse query parameters."),
      { status: 400 },
    );
  }

  try {
    const result = await fetchNormalizedCalBookings({
      accessToken,
      query,
    });

    return NextResponse.json(mapNormalizedCalBookingsToMeeting(result, query));
  } catch (error) {
    if (error instanceof CalBookingsApiError) {
      const status = error.status || 500;
      routeLogger.error({
        event: "api.bookings.request.failed",
        operation: error.operation ?? "bookings.legacy",
        method: error.method ?? "GET",
        endpoint: error.endpoint ?? "bookings",
        ...(error.apiVersion && { apiVersion: error.apiVersion }),
        code: error.code,
        status,
        ...(typeof error.upstreamStatus === "number" && { upstreamStatus: error.upstreamStatus }),
        ...(typeof error.durationMs === "number" && { durationMs: error.durationMs }),
        errorClass: error.name,
      });
      return NextResponse.json(
        createMeetingErrorResponse(error.message, query),
        { status },
      );
    }

    routeLogger.error({
      event: "api.bookings.request.failed",
      operation: "bookings.legacy",
      status: 500,
      durationMs: Date.now() - started,
      errorClass: errorClassName(error),
    });
    return NextResponse.json(
      createMeetingErrorResponse("Unexpected error while fetching Cal.com bookings.", query),
      { status: 500 },
    );
  }
}
