"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { DashboardHeader } from "@/modules/dashboard/overview/Header";
import type { Overview } from "@/modules/dashboard/overview/model";
import overview from "@/modules/dashboard/overview/overview.module.css";
import insights from "@/modules/dashboard/insights/insights.module.css";

const SetOverviewContext = createContext<Dispatch<SetStateAction<Overview | undefined>> | null>(
  null,
);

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
  const overviewData = insightsView ? undefined : data;
  return (
    <SetOverviewContext.Provider value={setOverview}>
      <div
        className={insightsView ? `${overview.page} ${insights.page}` : overview.page}
        data-overview=""
      >
        <DashboardHeader
          insights={insightsView}
          data={overviewData}
          searchReady={!insightsView && !!overviewData}
          accountSlot={account}
        />
        {children}
      </div>
    </SetOverviewContext.Provider>
  );
}

export function OverviewChromeSync({ data }: { data: Overview }) {
  const setOverview = useContext(SetOverviewContext);
  useEffect(() => {
    setOverview?.(data);
  }, [data, setOverview]);
  useEffect(() => {
    return () => setOverview?.(undefined);
  }, [setOverview]);
  return null;
}
