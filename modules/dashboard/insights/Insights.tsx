"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { DashboardHeader } from "@/modules/dashboard/overview/Header";
import overview from "@/modules/dashboard/overview/overview.module.css";
import type { InsightsView } from "@/lib/dto/insights";
import { InsightsFilters } from "./Filters";
import { PatternsTab } from "./Patterns";
import { TimeZonesTab } from "./TimeZones";
import { TrendsTab } from "./Trends";
import s from "./insights.module.css";

const TABS = [
  ["trends", "Booking trends", "Trends"],
  ["patterns", "Time patterns", "Time patterns"],
  ["time-zones", "Attendee time zones", "Time zones"],
] as const;

export function InsightsScreen({ data, demo = false }: { data: InsightsView; demo?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    next.set("view", "insights");
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    start(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  return (
    <div className={`${overview.page} ${s.page}`} data-overview="">
      <DashboardHeader insights demo={demo} name={data.name} avatar={data.avatar} />
      <main className={s.main} aria-busy={pending}>
        <div className={s.titleRow}>
          <h1>Insights</h1>
          <InsightsFilters data={data} update={update} />
        </div>
        <div
          className={s.tabs}
          role="tablist"
          aria-label="Insights"
          onKeyDown={(event) => {
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
            const index = TABS.findIndex(([id]) => id === data.tab);
            const next = TABS[(index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
            update({ tab: next[0] === "trends" ? null : next[0] });
          }}
        >
          {TABS.map(([id, desktop, mobile]) => (
            <button
              key={id}
              role="tab"
              className={s.tab}
              aria-selected={data.tab === id}
              tabIndex={data.tab === id ? 0 : -1}
              onClick={() => update({ tab: id === "trends" ? null : id })}
            >
              <span className={s.desktopOnly}>{desktop}</span>
              <span className={s.mobileOnly}>{mobile}</span>
            </button>
          ))}
        </div>
        {data.notices.map((notice) => (
          <p className={s.notice} key={notice}>
            {notice}
          </p>
        ))}
        {data.tab === "trends" && <TrendsTab data={data} update={update} />}
        {data.tab === "patterns" && <PatternsTab data={data} />}
        {data.tab === "time-zones" && <TimeZonesTab data={data} update={update} />}
      </main>
    </div>
  );
}
