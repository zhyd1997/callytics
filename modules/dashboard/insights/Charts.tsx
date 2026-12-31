"use client";

import { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SeriesPoint } from "@/lib/insights/aggregate";
import s from "./insights.module.css";

export function TrendChart({
  data,
  previousLabel,
  currentLabel,
}: {
  data: SeriesPoint[];
  previousLabel: string | null;
  currentLabel: string;
}) {
  const ticks = useMemo(() => {
    if (data.length <= 8) return data.map((point) => point.label);
    const step = Math.ceil(data.length / 6);
    return data.filter((_, index) => index % step === 0 || index === data.length - 1).map((point) => point.label);
  }, [data]);

  return (
    <div className={s.chart} role="img" aria-label={`${currentLabel} compared with ${previousLabel ?? "no previous period"}`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
        <ComposedChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 6" stroke="var(--rule)" />
          <XAxis dataKey="label" ticks={ticks} tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
          <Tooltip
            content={({ active, payload, label }) => {
              const rows = [...new Map((payload ?? []).map((item) => [String(item.dataKey), item])).values()];
              return active && rows.length ? (
                <div className={s.tooltip}>
                  <div>{label}</div>
                  {rows.map((item) => (
                    <div key={String(item.dataKey)}>
                      {item.name}: {item.value ?? "—"}
                    </div>
                  ))}
                </div>
              ) : null;
            }}
          />
          <Area type="linear" dataKey="current" stroke="none" fill="var(--green)" fillOpacity={0.12} connectNulls={false} />
          {previousLabel && (
            <Line
              type="linear"
              dataKey="previous"
              name={previousLabel}
              stroke="var(--muted)"
              strokeDasharray="5 5"
              dot={false}
              connectNulls={false}
            />
          )}
          <Line type="linear" dataKey="current" name={currentLabel} stroke="var(--green)" strokeWidth={2.4} dot={false} connectNulls={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <div className={s.srOnly}>
        <table>
          <caption>{currentLabel}</caption>
          <thead>
            <tr>
              <th>Date</th>
              <th>Current</th>
              <th>Previous</th>
            </tr>
          </thead>
          <tbody>
            {data.map((point) => (
              <tr key={point.date}>
                <td>{point.label}</td>
                <td>{point.current ?? "—"}</td>
                <td>{point.previous ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DurationChart({
  data,
}: {
  data: Array<{ date: string; label: string; average: number | null; count: number }>;
}) {
  return (
    <div className={s.chart} role="img" aria-label="Average scheduled duration">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
        <LineChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 6" stroke="var(--rule)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={18} />
          <YAxis tickLine={false} axisLine={false} width={36} />
          <Tooltip
            content={({ active, payload, label }) =>
              active && payload?.[0] ? (
                <div className={s.tooltip}>
                  {label}: {payload[0].value == null ? "No meetings" : `${Math.round(Number(payload[0].value))}m`}
                </div>
              ) : null
            }
          />
          <Line type="linear" dataKey="average" stroke="var(--green)" strokeWidth={2.2} dot={{ r: 3, fill: "var(--green)" }} connectNulls={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Sparkline({ values, color }: { values: Array<number | null>; color: string }) {
  const width = 90;
  const height = 28;
  const nums = values.map((value) => value ?? 0);
  const max = Math.max(1, ...nums);
  const points = nums
    .map((value, index) => {
      const x = nums.length === 1 ? width / 2 : (index / (nums.length - 1)) * width;
      const y = height - (value / max) * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg className={s.spark} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline fill="none" stroke={color} strokeWidth="1.6" points={points} />
    </svg>
  );
}

export function Ranking({
  items,
  format = (value: number) => String(value),
}: {
  items: Array<{ id: number | null; name: string; value: number }>;
  format?: (value: number) => string;
}) {
  const [open, setOpen] = useState(false);
  const max = Math.max(1, ...items.map((item) => item.value));
  const visible = open ? items : items.slice(0, 6);
  if (!items.length) return <p className={s.empty}>No event types in this range.</p>;
  return (
    <div className={s.rank}>
      {visible.map((item) => (
        <div className={s.rankRow} key={`${item.id ?? "none"}-${item.name}`}>
          <span>{item.name}</span>
          <div className={s.barTrack} aria-hidden>
            <div className={s.barFill} style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
          <strong>{format(item.value)}</strong>
        </div>
      ))}
      {items.length > 6 && (
        <button className={s.reset} onClick={() => setOpen((value) => !value)}>
          {open ? "Show fewer event types" : `Show all ${items.length} event types`}
        </button>
      )}
    </div>
  );
}
