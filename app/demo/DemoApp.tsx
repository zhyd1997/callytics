"use client";

import { lazy, Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import DashboardLoading from "@/app/dashboard/loading";
import { OverviewScreen } from "@/modules/dashboard/overview/Overview";
import { demoOverview } from "./fixture";
import { demoInsights } from "./insights-fixture";
import { isInsightsView, pageQueryFromSearch } from "./query";

const InsightsScreen = lazy(() =>
  import("@/modules/dashboard/insights/Insights").then((mod) => ({ default: mod.InsightsScreen })),
);

export function DemoApp() {
  const query = pageQueryFromSearch(useSearchParams());
  useEffect(() => {
    document.documentElement.removeAttribute("data-demo-pending");
  }, []);

  if (isInsightsView(query)) {
    return (
      <Suspense fallback={<DashboardLoading />}>
        <InsightsScreen demo data={demoInsights(query)} />
      </Suspense>
    );
  }
  return <OverviewScreen demo data={demoOverview(query)} />;
}
