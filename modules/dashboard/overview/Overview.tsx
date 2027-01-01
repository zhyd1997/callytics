"use client";

import { useEffect, useRef, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { OverviewChromeSync } from "@/modules/dashboard/DashboardChrome";
import { hrefWithQuery, writeHistoryUrl } from "@/modules/dashboard/history";
import { Agenda } from "./Agenda";
import { DashboardHeader } from "./Header";
import { Week } from "./Week";
import type { Overview } from "./model";
import s from "./overview.module.css";

function OverviewMain({
  data,
  demo = false,
  pending = false,
  onWeek,
  onDay,
}: {
  data: Overview;
  demo?: boolean;
  pending?: boolean;
  onWeek?: (date?: string) => void;
  onDay?: (date?: string) => void;
}) {
  return (
    <main id="content" className={s.layout} aria-busy={pending}>
      <Week
        demo={demo}
        key={"week-" + data.week}
        data={data}
        select={(date) => onWeek?.(date ?? (demo ? data.today : undefined))}
      />
      <Agenda key={"day-" + data.day} data={data} select={(date) => onDay?.(date)} />
    </main>
  );
}

export function OverviewView({
  data,
  demo = false,
  pending = false,
  onWeek,
  onDay,
}: {
  data: Overview;
  demo?: boolean;
  pending?: boolean;
  onWeek?: (date?: string) => void;
  onDay?: (date?: string) => void;
}) {
  return (
    <div className={s.page} data-overview="">
      <DashboardHeader data={data} demo={demo} name={data.name} avatar={data.avatar} />
      <OverviewMain data={data} demo={demo} pending={pending} onWeek={onWeek} onDay={onDay} />
    </div>
  );
}

function useOverviewNavigation(data: Overview, demo: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, transition] = useTransition();
  const snapshot = useRef<{ now: number; receivedAt: number } | null>(null);

  const select = (key: "week" | "day", date?: string) => {
    const next = new URLSearchParams(demo ? window.location.search : params);
    if (date) next.set(key, date);
    else next.delete(key);
    const href = hrefWithQuery(pathname, next);
    if (demo) {
      writeHistoryUrl(href, "replace");
      return;
    }
    transition(() => router.replace(href, { scroll: false }));
  };

  useEffect(() => {
    if (demo) return;
    if (snapshot.current?.now !== data.now) {
      snapshot.current = { now: data.now, receivedAt: performance.now() };
    }
    const refresh = () => {
      if (!document.hidden) router.refresh();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) refresh();
    };
    let change = data.nextMidnight;
    for (const item of [...data.meetings, ...(data.separateDay ?? [])]) {
      if (item.start > data.now) change = Math.min(change, item.start);
      if (item.end > data.now) change = Math.min(change, item.end);
    }
    const elapsed = performance.now() - snapshot.current.receivedAt;
    const timer = window.setTimeout(refresh, Math.max(1000, change - data.now - elapsed + 250));
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", restore);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", restore);
    };
  }, [data, demo, router]);

  return { pending, select };
}

export function OverviewScreen({ data, demo = false }: { data: Overview; demo?: boolean }) {
  const { pending, select } = useOverviewNavigation(data, demo);
  return (
    <OverviewView
      data={data}
      demo={demo}
      pending={pending}
      onWeek={(date) => select("week", date)}
      onDay={(date) => select("day", date)}
    />
  );
}

export function DashboardOverview({ data }: { data: Overview }) {
  const { pending, select } = useOverviewNavigation(data, false);
  return (
    <>
      <OverviewChromeSync data={data} />
      <OverviewMain
        data={data}
        pending={pending}
        onWeek={(date) => select("week", date)}
        onDay={(date) => select("day", date)}
      />
    </>
  );
}
