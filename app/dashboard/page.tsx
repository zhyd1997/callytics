import { Suspense } from "react";
import { requireDashboardSession, getDashboardToken } from "@/lib/auth/dashboard-access";
import { isInsightsQuery } from "@/lib/dashboard/query";
import { DashboardChrome } from "@/modules/dashboard/DashboardChrome";
import { InsightsWorkspace } from "@/modules/dashboard/insights/Insights";
import {
  AccountSkeleton,
  InsightsFiltersSkeleton,
  InsightsTabSkeleton,
  OverviewSkeleton,
} from "@/modules/dashboard/skeletons";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import {
  DashboardAccount,
  InsightsFiltersSection,
  InsightsTabSection,
  OverviewSection,
} from "./sections";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<PageQuery> }) {
  const params = await searchParams;
  await requireDashboardSession();
  void getDashboardToken().catch(() => undefined);
  const insights = isInsightsQuery(params);

  return (
    <DashboardChrome
      insights={insights}
      account={
        <Suspense fallback={<AccountSkeleton />}>
          <DashboardAccount />
        </Suspense>
      }
    >
      {insights ? (
        <InsightsWorkspace
          filters={
            <Suspense fallback={<InsightsFiltersSkeleton />}>
              <InsightsFiltersSection params={params} />
            </Suspense>
          }
        >
          <Suspense fallback={<InsightsTabSkeleton />}>
            <InsightsTabSection params={params} />
          </Suspense>
        </InsightsWorkspace>
      ) : (
        <Suspense fallback={<OverviewSkeleton />}>
          <OverviewSection params={params} />
        </Suspense>
      )}
    </DashboardChrome>
  );
}
