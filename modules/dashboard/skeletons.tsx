import overview from "@/modules/dashboard/overview/overview.module.css";
import insights from "@/modules/dashboard/insights/insights.module.css";

export function AccountSkeleton() {
  return (
    <span className={overview.account} aria-hidden>
      <span className={overview.avatar} />
    </span>
  );
}

export function OverviewSkeleton() {
  return (
    <main id="content" className={overview.layout} aria-busy="true" role="status">
      <span className="sr-only">Loading overview…</span>
      <div className={overview.week}>
        <div className={overview.placeholder} />
        <div className={overview.placeholder} />
        <div className={overview.placeholder} />
        <div className={overview.placeholder} />
      </div>
      <div className={overview.agenda}>
        <div className={overview.placeholder} />
        <div className={overview.placeholder} />
      </div>
    </main>
  );
}

export function InsightsFiltersSkeleton() {
  return (
    <div className={insights.filters} aria-hidden>
      <span className={insights.select} />
      <span className={insights.select} />
    </div>
  );
}

export function InsightsTabSkeleton() {
  return (
    <div aria-busy="true" role="status">
      <span className="sr-only">Loading insights…</span>
      <div className={insights.kpis}>
        <div className={insights.kpi}>
          <span className={overview.placeholder} />
        </div>
        <div className={insights.kpi}>
          <span className={overview.placeholder} />
        </div>
        <div className={insights.kpi}>
          <span className={overview.placeholder} />
        </div>
        <div className={insights.kpi}>
          <span className={overview.placeholder} />
        </div>
      </div>
      <div className={overview.placeholder} />
      <div className={overview.placeholder} />
    </div>
  );
}
