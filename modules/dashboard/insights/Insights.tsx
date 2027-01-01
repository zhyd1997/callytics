"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { pageQueryFromSearch, pageQueryKey } from "@/lib/dashboard/query";
import { reconcileEventTypeCatalog } from "@/lib/dto/insights/filters";
import { hrefWithQuery, writeHistoryUrl } from "@/modules/dashboard/history";
import { DashboardHeader } from "@/modules/dashboard/overview/Header";
import overview from "@/modules/dashboard/overview/overview.module.css";
import type { InsightsFilterModel, InsightsView } from "@/lib/dto/insights";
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

type InsightsUpdate = (patch: Record<string, string | null>) => void;

const InsightsNavContext = createContext<{
  update: InsightsUpdate;
  pending: boolean;
} | null>(null);

const InsightsCatalogContext = createContext<{
  queryKey: string;
  eventTypes: InsightsFilterModel["eventTypes"] | null;
  setCatalog: (queryKey: string, eventTypes: InsightsFilterModel["eventTypes"]) => void;
} | null>(null);

function currentTab(value: string | null): InsightsView["tab"] {
  return value === "patterns" || value === "time-zones" ? value : "trends";
}

function useInsightsNavigation(demo: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const pendingQuery = useRef<URLSearchParams | null>(null);

  useEffect(() => {
    pendingQuery.current = null;
  }, [params]);

  const update: InsightsUpdate = (patch) => {
    const next = new URLSearchParams(pendingQuery.current ?? params);
    next.set("view", "insights");
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    pendingQuery.current = next;
    const href = hrefWithQuery(pathname, next);
    if (demo) {
      writeHistoryUrl(href, "push");
      return;
    }
    start(() => router.push(href, { scroll: false }));
  };

  return { pending, update, tab: currentTab(params.get("tab")) };
}

function InsightsTabs({
  tab,
  update,
}: {
  tab: InsightsView["tab"];
  update: InsightsUpdate;
}) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <div
      className={s.tabs}
      role="tablist"
      aria-label="Insights"
      onKeyDown={(event) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        const index = TABS.findIndex(([id]) => id === tab);
        const nextIndex = (index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length;
        const next = TABS[nextIndex];
        update({ tab: next[0] === "trends" ? null : next[0] });
        tabRefs.current[nextIndex]?.focus();
      }}
    >
      {TABS.map(([id, desktop, mobile], index) => (
        <button
          key={id}
          ref={(node) => {
            tabRefs.current[index] = node;
          }}
          role="tab"
          className={s.tab}
          aria-selected={tab === id}
          tabIndex={tab === id ? 0 : -1}
          onClick={() => update({ tab: id === "trends" ? null : id })}
        >
          <span className={s.desktopOnly}>{desktop}</span>
          <span className={s.mobileOnly}>{mobile}</span>
        </button>
      ))}
    </div>
  );
}

function InsightsBody({
  data,
  update,
}: {
  data: InsightsView;
  update: InsightsUpdate;
}) {
  return (
    <>
      {data.notices.map((notice) => (
        <p className={s.notice} key={notice}>
          {notice}
        </p>
      ))}
      {data.tab === "trends" && <TrendsTab data={data} update={update} />}
      {data.tab === "patterns" && (
        <PatternsTab key={`${data.range.from}-${data.range.to}-${data.eventTypeId ?? "all"}`} data={data} />
      )}
      {data.tab === "time-zones" && <TimeZonesTab data={data} update={update} />}
    </>
  );
}

export function InsightsScreen({ data, demo = false }: { data: InsightsView; demo?: boolean }) {
  const { pending, update } = useInsightsNavigation(demo);

  return (
    <div className={`${overview.page} ${s.page}`} data-overview="">
      <DashboardHeader insights demo={demo} name={data.name} avatar={data.avatar} />
      <main id="content" className={s.main} aria-busy={pending}>
        <div className={s.titleRow}>
          <h1>Insights</h1>
          <InsightsFilters key={`${data.range.from}-${data.range.to}`} data={data} update={update} />
        </div>
        <InsightsTabs tab={data.tab} update={update} />
        <InsightsBody data={data} update={update} />
      </main>
    </div>
  );
}

export function InsightsWorkspace({
  filters,
  children,
}: {
  filters: ReactNode;
  children: ReactNode;
}) {
  const { pending, update, tab } = useInsightsNavigation(false);
  const params = useSearchParams();
  const queryKey = pageQueryKey(pageQueryFromSearch(params));
  const [catalog, setCatalogState] = useState<{
    queryKey: string;
    eventTypes: InsightsFilterModel["eventTypes"];
  } | null>(null);
  const setCatalog = useCallback((nextKey: string, eventTypes: InsightsFilterModel["eventTypes"]) => {
    setCatalogState({ queryKey: nextKey, eventTypes });
  }, []);
  return (
    <InsightsNavContext.Provider value={{ update, pending }}>
      <InsightsCatalogContext.Provider
        value={{
          queryKey,
          eventTypes: catalog?.queryKey === queryKey ? catalog.eventTypes : null,
          setCatalog,
        }}
      >
        <main id="content" className={s.main} aria-busy={pending}>
          <div className={s.titleRow}>
            <h1>Insights</h1>
            {filters}
          </div>
          <InsightsTabs tab={tab} update={update} />
          {children}
        </main>
      </InsightsCatalogContext.Provider>
    </InsightsNavContext.Provider>
  );
}

export function InsightsFiltersSlot({
  data,
  queryKey,
}: {
  data: InsightsFilterModel;
  queryKey: string;
}) {
  const nav = useContext(InsightsNavContext);
  const catalog = useContext(InsightsCatalogContext);
  if (!nav) return null;
  const synced = catalog?.queryKey === queryKey ? catalog.eventTypes : null;
  const eventTypes = synced
    ? reconcileEventTypeCatalog([data.eventTypes, synced], data.eventTypeId)
    : data.eventTypes;
  return (
    <InsightsFilters
      key={`${data.range.from}-${data.range.to}-${data.eventTypeId ?? "all"}`}
      data={{ ...data, eventTypes }}
      update={nav.update}
    />
  );
}

export function InsightsTabSlot({ data, queryKey }: { data: InsightsView; queryKey: string }) {
  const nav = useContext(InsightsNavContext);
  const catalog = useContext(InsightsCatalogContext);
  const currentKey = catalog?.queryKey;
  const setCatalog = catalog?.setCatalog;
  useEffect(() => {
    if (!currentKey || !setCatalog || currentKey !== queryKey) return;
    setCatalog(queryKey, data.eventTypes);
  }, [currentKey, data.eventTypes, queryKey, setCatalog]);
  if (!nav) return null;
  return <InsightsBody data={data} update={nav.update} />;
}
