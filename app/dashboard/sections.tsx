import { unstable_rethrow } from "next/navigation";
import { Account } from "@/modules/dashboard/overview/Header";
import { DashboardOverview } from "@/modules/dashboard/overview/Overview";
import { InsightsFiltersSlot, InsightsTabSlot } from "@/modules/dashboard/insights/Insights";
import { LoadError } from "@/modules/dashboard/overview/LoadError";
import {
  loadDashboardInsights,
  loadDashboardInsightsFilters,
  loadDashboardOverview,
  loadDashboardProfile,
} from "@/lib/dashboard/load";
import type { PageQuery } from "@/modules/dashboard/overview/model";

export async function DashboardAccount() {
  let name: string | undefined;
  let avatar: string | null | undefined;
  try {
    const profile = await loadDashboardProfile();
    name = profile.name || profile.username || "Cal.com";
    avatar = profile.avatarUrl;
  } catch (error) {
    unstable_rethrow(error);
  }
  return <Account name={name} avatar={avatar} />;
}

export async function OverviewSection({ params }: { params: PageQuery }) {
  const result = await loadDashboardOverview(params);
  if (result.kind === "error") {
    return (
      <div id="content">
        <LoadError embedded {...result} />
      </div>
    );
  }
  return <DashboardOverview data={result.data} />;
}

export async function InsightsFiltersSection({ params }: { params: PageQuery }) {
  const result = await loadDashboardInsightsFilters(params);
  if (result.kind === "error") return null;
  return <InsightsFiltersSlot data={result.data} />;
}

export async function InsightsTabSection({ params }: { params: PageQuery }) {
  const result = await loadDashboardInsights(params);
  if (result.kind === "error") return <LoadError embedded {...result} />;
  return <InsightsTabSlot data={result.data} />;
}
