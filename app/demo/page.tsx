import { InsightsScreen } from "@/modules/dashboard/insights/Insights";
import { OverviewScreen } from "@/modules/dashboard/overview/Overview";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import { demoOverview } from "./fixture";
import { demoInsights } from "./insights-fixture";

export default async function DemoPage({ searchParams }: { searchParams: Promise<PageQuery> }) {
  const params = await searchParams;
  if (params.view === "insights") {
    return <InsightsScreen demo data={await demoInsights(params)} />;
  }
  return <OverviewScreen demo data={await demoOverview(params)} />;
}
