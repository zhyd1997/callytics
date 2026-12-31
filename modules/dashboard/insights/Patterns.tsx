"use client";

import { useMemo, useState } from "react";
import {
  formatHour,
  formatHours,
  orderedWeekdays,
  weekdayShort,
  type HeatCell,
} from "@/lib/insights/aggregate";
import type { InsightsView } from "@/lib/dto/insights";
import { duration } from "@/modules/dashboard/overview/model";
import { DurationChart, Ranking } from "./Charts";
import s from "./insights.module.css";

export function PatternsTab({ data }: { data: InsightsView }) {
  const patterns = data.patterns;
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const days = orderedWeekdays(data.weekStart);
  const max = Math.max(1, ...(patterns?.heatmap.map((cell) => cell.count) ?? [1]));
  const lookup = useMemo(() => {
    const map = new Map<string, HeatCell>();
    for (const cell of patterns?.heatmap ?? []) map.set(`${cell.weekday}-${cell.hour}`, cell);
    return map;
  }, [patterns]);

  if (!patterns) return null;
  const hours = patterns.schedule;
  const active = activeKey ? (lookup.get(activeKey) ?? null) : null;
  const setActive = (cell: HeatCell | null) => setActiveKey(cell ? `${cell.weekday}-${cell.hour}` : null);

  const level = (count: number) => {
    if (!count) return 0;
    const ratio = count / max;
    if (ratio > 0.75) return 4;
    if (ratio > 0.5) return 3;
    if (ratio > 0.25) return 2;
    return 1;
  };

  return (
    <>
      <div className={s.kpis}>
        <div className={s.kpi}>
          <span className={s.kpiLabel}>Scheduled time</span>
          <span className={s.kpiValue}>{patterns.scheduledLabel}</span>
        </div>
        <div className={s.kpi}>
          <span className={s.kpiLabel}>Meetings</span>
          <span className={s.kpiValue}>{patterns.meetings}</span>
        </div>
        <div className={s.kpi}>
          <span className={s.kpiLabel}>Avg. duration</span>
          <span className={s.kpiValue}>{patterns.averageLabel}</span>
        </div>
        <div className={s.kpi}>
          <span className={s.kpiLabel}>Time zone</span>
          <span className={s.zoneValue}>
            {data.fallback ? "UTC (fallback)" : data.zone}
          </span>
        </div>
      </div>

      <section className={s.schedule} aria-label="Default schedule utilization">
        <div>
          <strong>Schedule utilization</strong>
          <p>{hours ? `${hours.name} · ${hours.zone}` : "Default schedule unavailable"}</p>
        </div>
        {hours && hours.percent !== null ? (
          <>
            <progress aria-label="Booked share of scheduled hours" max={100} value={hours.percent} />
            <span><strong>{hours.percent}%</strong> · {duration(hours.used)} of {duration(hours.minutes)} booked</span>
          </>
        ) : (
          <span>{hours ? "No working hours in this range." : "Check your default schedule and Cal.com permissions."}</span>
        )}
      </section>

      <section className={s.section}>
        <div className={s.sectionHead}>
          <h2>Meeting start times</h2>
          <div className={s.legend} aria-hidden>
            Fewer
            {[0, 1, 2, 3, 4].map((value) => (
              <i key={value} className={s.heatCell} data-level={value} style={{ width: 16, minHeight: 16 }} />
            ))}
            More
          </div>
        </div>
        {patterns.meetings === 0 ? (
          <p className={s.empty}>No eligible scheduled meetings in this range.</p>
        ) : (
          <>
            <div
              className={`${s.heat} ${s.desktopOnly}`}
              style={{ gridTemplateColumns: `48px repeat(${patterns.hours.length}, minmax(0, 1fr))` }}
              role="grid"
              aria-label="Meeting start times by weekday and hour"
            >
              <span />
              {patterns.hours.map((hour, index) => (
                <span key={hour} className={s.heatMeta}>
                  {index % 2 === 0 || patterns.hours.length < 12 ? formatHour(hour, data.timeFormat) : ""}
                </span>
              ))}
              {days.map((day) => (
                <HeatRow
                  key={day}
                  day={day}
                  hours={patterns.hours}
                  lookup={lookup}
                  level={level}
                  timeFormat={data.timeFormat}
                  onActive={setActive}
                  active={active}
                />
              ))}
            </div>
            <div
              className={`${s.heat} ${s.mobileOnly}`}
              style={{ gridTemplateColumns: `52px repeat(7, minmax(0, 1fr))` }}
              role="grid"
              aria-label="Meeting start times by hour and weekday"
            >
              <span />
              {days.map((day) => (
                <span key={day} className={s.heatMeta}>
                  {weekdayShort(day)}
                </span>
              ))}
              {patterns.hours.map((hour) => (
                <HeatColumn
                  key={hour}
                  hour={hour}
                  days={days}
                  lookup={lookup}
                  level={level}
                  timeFormat={data.timeFormat}
                  onActive={setActive}
                  active={active}
                />
              ))}
            </div>
            <p className={s.note}>
              Hours shown run from {formatHour(patterns.hours[0] ?? 0, data.timeFormat)} to{" "}
              {formatHour(((patterns.hours.at(-1) ?? 0) + 1) % 24, data.timeFormat)} because that is where meetings actually started.
            </p>
            <p className={s.note}>{patterns.observation}</p>
            <p className={s.heatTip} role="status">
              {active
                ? `${weekdayShort(active.weekday)} ${formatHour(active.hour, data.timeFormat)}–${formatHour((active.hour + 1) % 24, data.timeFormat)} · ${active.count} meetings · ${active.minutes}m`
                : "Hover, tap or focus a cell to inspect that hour."}
            </p>
            <div className={s.srOnly}>
              <table>
                <caption>Meeting start time counts</caption>
                <tbody>
                  {patterns.heatmap.map((cell) => (
                    <tr key={`${cell.weekday}-${cell.hour}`}>
                      <td>
                        {weekdayShort(cell.weekday)} {cell.hour}:00
                      </td>
                      <td>{cell.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <div className={s.split}>
        <section>
          <h2>Time by event type</h2>
          <Ranking items={patterns.durationRanking} format={formatHours} />
        </section>
        <section>
          <h2>Average duration</h2>
          <p className={s.note}>{patterns.durationSource === "insights-api"
            ? "Daily averages from Cal.com Insights" : "Calculated from scheduled meetings"}</p>
          <DurationChart data={patterns.durationSeries} />
        </section>
      </div>
    </>
  );
}

function HeatRow({
  day,
  hours,
  lookup,
  level,
  timeFormat,
  onActive,
  active,
}: {
  day: number;
  hours: number[];
  lookup: Map<string, HeatCell>;
  level: (count: number) => number;
  timeFormat: 12 | 24;
  onActive: (cell: HeatCell | null) => void;
  active: HeatCell | null;
}) {
  return (
    <>
      <span className={s.heatMeta}>{weekdayShort(day)}</span>
      {hours.map((hour) => {
        const cell = lookup.get(`${day}-${hour}`) ?? { weekday: day, hour, count: 0, minutes: 0 };
        return (
          <button
            key={hour}
            className={s.heatCell}
            data-level={level(cell.count)}
            data-active={active?.weekday === day && active.hour === hour}
            aria-label={`${weekdayShort(day)} ${formatHour(hour, timeFormat)}, ${cell.count} meetings`}
            onMouseEnter={() => onActive(cell)}
            onFocus={() => onActive(cell)}
            onClick={() => onActive(cell)}
          />
        );
      })}
    </>
  );
}

function HeatColumn({
  hour,
  days,
  lookup,
  level,
  timeFormat,
  onActive,
  active,
}: {
  hour: number;
  days: number[];
  lookup: Map<string, HeatCell>;
  level: (count: number) => number;
  timeFormat: 12 | 24;
  onActive: (cell: HeatCell | null) => void;
  active: HeatCell | null;
}) {
  return (
    <>
      <span className={s.heatMeta}>{formatHour(hour, timeFormat)}</span>
      {days.map((day) => {
        const cell = lookup.get(`${day}-${hour}`) ?? { weekday: day, hour, count: 0, minutes: 0 };
        return (
          <button
            key={day}
            className={s.heatCell}
            data-level={level(cell.count)}
            data-active={active?.weekday === day && active.hour === hour}
            aria-label={`${weekdayShort(day)} ${formatHour(hour, timeFormat)}, ${cell.count} meetings`}
            onClick={() => onActive(cell)}
            onFocus={() => onActive(cell)}
          />
        );
      })}
    </>
  );
}
