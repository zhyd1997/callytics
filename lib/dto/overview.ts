import { fetchCalProfile } from "@/lib/dal/calProfile";
import { fetchBookingRange } from "@/lib/dal/overview";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import { buildOverview } from "./overviewBuild";

export { assembleOverview, buildOverview, overviewPlan } from "./overviewBuild";

export async function loadOverview(
  token: string,
  params: PageQuery,
  now = Date.now(),
  fetchImpl = fetch,
) {
  const profile = await fetchCalProfile(token, fetchImpl);
  return buildOverview(profile, params, now, (query) => fetchBookingRange(token, query, fetchImpl));
}
