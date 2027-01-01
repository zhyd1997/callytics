import DashboardLoading from "@/app/dashboard/loading";
import { OverviewView } from "@/modules/dashboard/overview/Overview";
import { demoOverview } from "./fixture";

const pendingScript = `if(location.search.length>1)document.documentElement.setAttribute("data-demo-pending","")`;

export function DemoFallback() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: pendingScript }} />
      <div data-demo-fallback="">
        <OverviewView demo data={demoOverview({})} />
      </div>
      <div data-demo-pending-shell="">
        <DashboardLoading />
      </div>
    </>
  );
}
