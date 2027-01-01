"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DashboardHeader } from "@/modules/dashboard/overview/Header";
import type { Overview } from "@/modules/dashboard/overview/model";
import overview from "@/modules/dashboard/overview/overview.module.css";
import insights from "@/modules/dashboard/insights/insights.module.css";

type ChromeState = {
  overview?: Overview;
  setOverview: (data: Overview | undefined) => void;
};

const ChromeContext = createContext<ChromeState | null>(null);

export function DashboardChrome({
  insights: insightsView,
  account,
  children,
}: {
  insights: boolean;
  account: ReactNode;
  children: ReactNode;
}) {
  const [data, setOverview] = useState<Overview | undefined>();
  const value = useMemo(() => ({ overview: data, setOverview }), [data]);
  return (
    <ChromeContext.Provider value={value}>
      <div
        className={insightsView ? `${overview.page} ${insights.page}` : overview.page}
        data-overview=""
      >
        <DashboardHeader insights={insightsView} data={data} accountSlot={account} />
        {children}
      </div>
    </ChromeContext.Provider>
  );
}

export function OverviewChromeSync({ data }: { data: Overview }) {
  const chrome = useContext(ChromeContext);
  useEffect(() => {
    chrome?.setOverview(data);
    return () => chrome?.setOverview(undefined);
  }, [chrome, data]);
  return null;
}

export function useDashboardChrome() {
  return useContext(ChromeContext);
}
