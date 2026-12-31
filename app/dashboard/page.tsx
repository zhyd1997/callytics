import { dashboardData } from "@/app/(dashboard)/bookings/actions";
import { InsightsScreen } from "@/modules/dashboard/insights/Insights";
import { OverviewScreen } from "@/modules/dashboard/overview/Overview";
import { LoadError } from "@/modules/dashboard/overview/LoadError";
import type { PageQuery } from "@/modules/dashboard/overview/model";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<PageQuery> }) {
  const result = await dashboardData(await searchParams);
  if (result.kind === "error") return <LoadError {...result} />;
  if (result.kind === "insights") {
    return <InsightsScreen data={result.data} />;
  }
  return <OverviewScreen data={result.data} />;
}
