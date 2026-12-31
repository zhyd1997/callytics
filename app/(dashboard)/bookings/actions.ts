import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getValidAccessToken, TokenRefreshError } from "@/lib/auth/refresh-token";
import { CalRequestError } from "@/lib/dal/calProfile";
import { CalBookingsApiError } from "@/lib/dal/calBookings";
import { fetchNormalizedCalBookings, mapCalBookingsToMeetingCollection } from "@/lib/dto/calBookings";
import { loadOverview } from "@/lib/dto/overview";
import type { PageQuery } from "@/modules/dashboard/overview/model";

export async function dashboardData(params: PageQuery) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/");

  const operation = params.view === "insights" ? "insights" : "overview";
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
    const status =
      error instanceof CalRequestError ||
      error instanceof CalBookingsApiError ||
      error instanceof TokenRefreshError
        ? error.status
        : undefined;
    console.error({
      operation,
      errorClass: error instanceof Error ? error.constructor.name : "Unknown",
      ...(typeof status === "number" && { status }),
    });
    const reconnect =
      status === 401 ||
      status === 403 ||
      (error instanceof TokenRefreshError && (status === 400 || status === 404));
    return { kind: "error", reconnect, limited: status === 429 } as const;
  }
}
