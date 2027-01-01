import { BrandMark } from "@/components/BrandMark";
import { SITE_CONFIG } from "@/constants/site";
import { AccountSkeleton, OverviewSkeleton } from "@/modules/dashboard/skeletons";
import s from "@/modules/dashboard/overview/overview.module.css";

export default function DashboardLoading() {
  return (
    <div className={s.page} data-overview="" role="status" aria-busy="true">
      <span className="sr-only">Loading dashboard…</span>
      <div className={s.header}>
        <div className={s.headerInner}>
          <span className={s.brand}>
            <BrandMark />
            {SITE_CONFIG.name}
          </span>
          <AccountSkeleton />
        </div>
      </div>
      <OverviewSkeleton />
    </div>
  );
}
