import { MEETING_DATA } from "@/constants/meetings";
import { App } from "@/modules/dashboard/App";
import { DashboardHeader } from "@/modules/dashboard/overview/Header";
import { OverviewScreen } from "@/modules/dashboard/overview/Overview";
import type { PageQuery } from "@/modules/dashboard/overview/model";
import { demoName, demoOverview } from "./fixture";

export default async function DemoPage({ searchParams }: { searchParams: Promise<PageQuery> }) {
  const params = await searchParams;
  if (params.view === "insights") {
    return (
      <>
        <DashboardHeader insights demo name={demoName} />
        <main>
          <App initialMeetings={MEETING_DATA.data} />
        </main>
      </>
    );
  }
  return <OverviewScreen demo data={await demoOverview(params)} />;
}
