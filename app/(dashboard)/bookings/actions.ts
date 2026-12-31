import "server-only";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { auth } from "@/lib/auth";
import { getValidAccessToken } from "@/lib/auth/refresh-token";
import { CalRequestError } from "@/lib/dal/calProfile";
import { CalBookingsApiError } from "@/lib/dal/calBookings";
import { fetchNormalizedCalBookings, mapCalBookingsToMeetingCollection } from "@/lib/dto/calBookings";
import { loadOverview } from "@/lib/dto/overview";
import { classifyDashboardLoadError, shouldLogDashboardFailure } from "@/lib/dashboard-errors";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import {
  createLogger,
  createRequestId,
  errorClassName,
  runWithRequestContext,
} from "@/lib/logger/server";

const dashboardLogger = createLogger({ module: "dashboard" });

export async function dashboardData(params: PageQuery) {
  return runWithRequestContext({ requestId: createRequestId() }, () =>
    loadDashboardData(params),
  );
}

async function loadDashboardData(params: PageQuery) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/");

  const operation = params.view === "insights" ? "insights" : "overview";
  const started = Date.now();
  try {
    const accessToken = await getValidAccessToken(session.session.userId);
    if (operation === "insights") {
      // Keep the existing analysis workspace on its independent legacy API.
      const result = await fetchNormalizedCalBookings({
        accessToken,
        query: { sortUpdatedAt: "desc", take: 100 },
      });
      return {
        kind: "insights",
        name: session.user.name,
        avatar: session.user.image,
        records: mapCalBookingsToMeetingCollection(result.items),
      } as const;
    }
    return { kind: "overview", data: await loadOverview(accessToken, params) } as const;
  } catch (error) {
    unstable_rethrow(error);
    const classified = classifyDashboardLoadError(error);

    // Refresh failures are already recorded by the auth lifecycle logger.
    if (shouldLogDashboardFailure(error)) {
      const calError =
        error instanceof CalRequestError || error instanceof CalBookingsApiError
          ? error
          : undefined;
      dashboardLogger.error({
        event: "dashboard.load.failed",
        operation,
        ...(classified.code && { code: classified.code }),
        ...(typeof classified.status === "number" && { status: classified.status }),
        ...(typeof calError?.upstreamStatus === "number" && {
          upstreamStatus: calError.upstreamStatus,
        }),
        ...(calError?.endpoint && { endpoint: calError.endpoint }),
        ...(calError?.apiVersion && { apiVersion: calError.apiVersion }),
        ...(calError && "pageCount" in calError && typeof calError.pageCount === "number"
          ? { pageCount: calError.pageCount }
          : {}),
        durationMs: Date.now() - started,
        errorClass: errorClassName(error),
      });
    }

    return { kind: "error", reconnect: classified.reconnect, limited: classified.limited } as const;
  }
}
