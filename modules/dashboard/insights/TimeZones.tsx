"use client";

import type { InsightsView } from "@/lib/dto/insights";
import s from "./insights.module.css";

export function TimeZonesTab({
  data,
  update,
}: {
  data: InsightsView;
  update: (patch: Record<string, string | null>) => void;
}) {
  const zones = data.timeZones;
  if (!zones) return null;
  const maxHour = Math.max(1, ...zones.rows.flatMap((row) => row.hours.map((hour) => hour.count)));

  return (
    <>
      <div className={s.kpis} data-cols="3">
        <div className={s.kpi}>
          <span className={s.kpiLabel} title="Distinct valid IANA time zones among guest-booking observations">
            Attendee time zones
          </span>
          <span className={s.kpiValue}>{zones.zones}</span>
        </div>
        <div className={s.kpi}>
          <span className={s.kpiLabel} title="Each guest on an eligible meeting counts once. This is not a unique-person count.">
            Guest bookings
          </span>
          <span className={s.kpiValue}>{zones.guestBookings}</span>
        </div>
        <div className={s.kpi}>
          <span className={s.kpiLabel} title="Guest-local starts outside the selected reference hours">
            Outside {pad(data.hoursFrom)}–{pad(data.hoursTo)}
          </span>
          <span className={s.kpiValue}>
            {zones.outside}
            {zones.outsideShare !== null && <small> {zones.outsideShare}%</small>}
          </span>
        </div>
      </div>

      <section className={s.section}>
        <div className={s.sectionHead}>
          <div>
            <h2>When guests meet</h2>
            <p className={s.note}>
              Hours are in each guest’s local time.{" "}
              {data.hoursFrom === data.hoursTo
                ? "The selected interval is empty, so every start counts as outside."
                : `${pad(data.hoursFrom)} is inside the reference interval and ${pad(data.hoursTo)} is outside.`}{" "}
              These hours are not verified working schedules.
            </p>
          </div>
          <div className={s.hoursControl}>
            <label>
              From
              <select
                value={data.hoursFrom}
                onChange={(event) => update({ hoursFrom: event.target.value })}
              >
                {Array.from({ length: 24 }, (_, hour) => (
                  <option key={hour} value={hour}>
                    {pad(hour)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              To
              <select value={data.hoursTo} onChange={(event) => update({ hoursTo: event.target.value })}>
                {Array.from({ length: 24 }, (_, hour) => (
                  <option key={hour} value={hour}>
                    {pad(hour)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className={s.legend}>
          <span>
            <i className={`${s.swatch} ${s.legendHours}`} />
            {pad(data.hoursFrom)}–{pad(data.hoursTo)}
          </span>
          <span>
            <i className={s.swatch} style={{ background: "var(--terracotta)" }} />
            Outside hours
          </span>
        </div>
        {zones.rows.length === 0 ? (
          <p className={s.empty}>No valid guest time zones in this range.</p>
        ) : (
          <>
            <table className={`${s.zoneTable} ${s.desktopOnly}`}>
              <thead>
                <tr>
                  <th>Time zone</th>
                  <th>Bookings</th>
                  <th>Hourly distribution</th>
                  <th>After hours</th>
                </tr>
              </thead>
              <tbody>
                {zones.rows.map((row) => (
                  <tr key={row.zone}>
                    <td title={row.zone}>{row.label}</td>
                    <td>{row.count}</td>
                    <td>
                      <Histogram hours={row.hours} max={maxHour} />
                    </td>
                    <td>{row.outside}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className={s.zoneList}>
              {zones.rows.map((row) => (
                <article key={row.zone}>
                  <strong title={row.zone}>{row.label}</strong>
                  <p>
                    {row.count} · {row.outside} after hours
                  </p>
                  <Histogram hours={row.hours} max={maxHour} />
                </article>
              ))}
              <div className={s.scale} aria-hidden>
                {Array.from({ length: 24 }, (_, hour) => (
                  <span key={hour}>{hour % 6 === 0 ? String(hour).padStart(2, "0") : ""}</span>
                ))}
              </div>
            </div>
          </>
        )}
      </section>

      <section className={s.section}>
        <div className={s.sectionHead}>
          <h2>Same meeting, different clocks</h2>
          {zones.meetings.length > 0 && (
            <select
              className={s.meetingSelect}
              aria-label="Choose a meeting"
              value={zones.clocks?.uid ?? ""}
              onChange={(event) => update({ meeting: event.target.value })}
            >
              {zones.meetings.map((meeting) => (
                <option key={meeting.uid} value={meeting.uid}>
                  {meeting.label}
                </option>
              ))}
            </select>
          )}
        </div>
        {!zones.clocks ? (
          <p className={s.empty}>No meeting is available for a local-time comparison.</p>
        ) : (
          <div className={s.clocks}>
            {zones.clocks.faces.map((face) => (
              <div className={s.clock} key={face.zone}>
                <div className={`${s.clockFace} ${s.desktopOnly}`} aria-hidden>
                  <ClockHands time={face.time} />
                </div>
                <div className={s.clockTime}>{face.time}</div>
                <div>
                  {face.label}
                  {face.host ? " · host" : ""}
                </div>
                <div className={s.note}>{face.date}</div>
                <div className={s.srOnly}>{face.zone}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function Histogram({
  hours,
  max,
}: {
  hours: Array<{ hour: number; count: number; outside: boolean }>;
  max: number;
}) {
  return (
    <>
      <div className={s.hist} aria-hidden>
        {hours.map((hour) => (
          <span
            key={hour.hour}
            data-outside={hour.outside}
            data-empty={hour.count === 0}
            style={{ height: `${hour.count ? Math.max(18, (hour.count / max) * 100) : 8}%` }}
            title={`${hour.hour}:00 · ${hour.count}`}
          />
        ))}
      </div>
      <div className={s.srOnly}>
        <ul>
          {hours.map((hour) => (
            <li key={hour.hour}>
              {String(hour.hour).padStart(2, "0")}:00 · {hour.count}
              {hour.outside ? " outside reference hours" : " inside reference hours"}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function ClockHands({ time }: { time: string }) {
  const match = time.match(/(\d+):(\d+)/);
  const hour = Number(match?.[1] ?? 0) % 12;
  const minute = Number(match?.[2] ?? 0);
  return (
    <>
      <i className={`${s.hand} ${s.hourHand}`} style={{ transform: `translateX(-50%) rotate(${hour * 30 + minute * 0.5}deg)` }} />
      <i className={`${s.hand} ${s.minuteHand}`} style={{ transform: `translateX(-50%) rotate(${minute * 6}deg)` }} />
    </>
  );
}

const pad = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
