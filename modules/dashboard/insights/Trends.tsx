"use client";

import { comparisonTone, formatDelta } from "@/lib/insights/aggregate";
import type { InsightsView } from "@/lib/dto/insights";
import { Ranking, Sparkline, TrendChart } from "./Charts";
import s from "./insights.module.css";

const METRICS = [
  ["created", "Created"],
  ["completed", "Completed"],
  ["rescheduled", "Rescheduled"],
  ["cancelled", "Cancelled"],
] as const;

const TITLES = {
  created: "New bookings",
  completed: "Completed meetings",
  rescheduled: "Rescheduled bookings",
  cancelled: "Cancelled bookings",
};

export function TrendsTab({
  data,
  update,
}: {
  data: InsightsView;
  update: (patch: Record<string, string | null>) => void;
}) {
  const trends = data.trends;
  if (!trends) return null;
  const series = trends.series[data.metric];
  const empty = series.every((point) => !point.current && !point.previous);

  return (
    <>
      <div className={s.kpis} role="group" aria-label="Booking trend metrics">
        {METRICS.map(([key, label]) => {
          const comparison = trends[key];
          const tone = comparisonTone(key, comparison.direction);
          return (
            <button
              key={key}
              className={s.kpi}
              aria-pressed={data.metric === key}
              onClick={() => update({ metric: key === "created" ? null : key })}
            >
              <span className={s.kpiLabel}>{label}</span>
              <span className={s.kpiValue}>{comparison.current}</span>
              <span
                className={
                  tone === "positive" ? s.deltaPositive : tone === "negative" ? s.deltaNegative : s.deltaNeutral
                }
              >
                {formatDelta(comparison)}
                {data.previousLabel ? ` vs ${data.previousLabel}` : ""}
              </span>
            </button>
          );
        })}
      </div>

      <p className={s.note}>
        {trends.source === "mixed"
          ? "Created totals from Cal.com Insights. Other metrics and event types come from individual bookings."
          : "Metrics and trends calculated from individual bookings."}
      </p>
      <section className={s.section}>
        <div className={s.sectionHead}>
          <div>
            <h2>{TITLES[data.metric]}</h2>
            <div className={s.legend}>
              <span>
                <i className={s.swatch} />
                {data.rangeLabel}
              </span>
              {data.previousLabel && (
                <span>
                  <i className={`${s.swatch} ${s.swatchDash}`} />
                  {data.previousLabel}
                </span>
              )}
            </div>
          </div>
          <div className={s.grain} role="group" aria-label="Aggregation">
            <button aria-pressed={data.grain === "daily"} onClick={() => update({ grain: null })}>
              Daily
            </button>
            <button aria-pressed={data.grain === "weekly"} onClick={() => update({ grain: "weekly" })}>
              Weekly
            </button>
          </div>
        </div>
        {empty ? (
          <p className={s.empty}>No {data.metric} bookings in this range. Adjust the dates or event type.</p>
        ) : (
          <TrendChart data={series} currentLabel={data.rangeLabel} previousLabel={data.previousLabel} />
        )}
      </section>

      <div className={s.split}>
        <section>
          <h2>{trends.rankingLabel}</h2>
          <Ranking items={trends.ranking} />
        </section>
        <section>
          <h2>Schedule changes</h2>
          {(["rescheduled", "cancelled"] as const).map((key) => (
            <div className={s.changeRow} key={key}>
              <span>{key === "rescheduled" ? "Rescheduled" : "Cancelled"}</span>
              <Sparkline
                values={trends.series[key].map((point) => point.current)}
                color={key === "cancelled" ? "var(--terracotta)" : "var(--amber)"}
              />
              <span>{trends[key].previous ?? "—"}</span>
              <strong>{trends[key].current}</strong>
            </div>
          ))}
          <p className={s.note}>Previous period, then current period.</p>
        </section>
      </div>
    </>
  );
}
