import { dashboardData } from "@/app/(dashboard)/bookings/actions";
import { App } from "@/modules/dashboard/App";
import { DashboardHeader } from "@/modules/dashboard/overview/Header";
import { OverviewScreen } from "@/modules/dashboard/overview/Overview";
import { LoadError } from "@/modules/dashboard/overview/LoadError";
import type { PageQuery } from "@/modules/dashboard/overview/model";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<PageQuery> }) {
  const result = await dashboardData(await searchParams);
  if (result.kind === "error") return <LoadError {...result} />;
  if (result.kind === "insights") {
    return (
      <>
        <DashboardHeader insights name={result.name} avatar={result.avatar} />
        <main>
          <App initialMeetings={result.records} />
        </main>
      </>
    );
  }
  return <OverviewScreen data={result.data} />;
}
