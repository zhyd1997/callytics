import { MeetingDialog } from "./MeetingDialog";
import { useState, useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  dateLabel,
  duration,
  shift,
  weekLabel,
  weeklyStats,
  type Meeting,
  type Overview,
} from "./model";
import s from "./overview.module.css";

const breakpoint = "(max-width: 1023px)";
function subscribe(onChange: () => void) {
  const mq = window.matchMedia(breakpoint);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function Filters({
  types,
  value,
  set,
}: {
  types: Map<number, string>;
  value: number | null;
  set: (id: number | null) => void;
}) {
  const mobile = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(breakpoint).matches,
    () => false,
  );
  const trigger = (
    <button
      className={s.filter}
      aria-label={value === null ? "Filters" : `Filters, ${types.get(value)}`}
      data-active={value !== null}
    >
      <SlidersHorizontal />
      <span>Filters</span>
    </button>
  );
  const options = [...types].map(([id, label]) => ({ id, label }));
  const choices = [...options, { id: null, label: "Clear filters" }];
  if (mobile)
    return (
      <Drawer>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent className={`${s.searchDialog} px-5 pb-8 font-sans`}>
          <DrawerTitle className="my-3 text-lg">Event type</DrawerTitle>
          <DrawerDescription>
            {types.size ? "Filter weekly statistics and recent meetings." : "No event types this week."}
          </DrawerDescription>
          <div className="mt-3 overflow-auto">
            {choices.map(({ id, label }) => (
              <DrawerClose
                key={id ?? "clear"}
                className="flex min-h-12 w-full items-center justify-between border-t text-left wrap-anywhere"
                onClick={() => set(id)}
              >
                {label}
                {id === value && <Check size={18} />}
              </DrawerClose>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-xs min-w-48">
        <DropdownMenuLabel>{types.size ? "Event type" : "No event types this week"}</DropdownMenuLabel>
        {choices.map(({ id, label }) => (
          <DropdownMenuItem
            className="min-h-11 wrap-anywhere"
            key={id ?? "clear"}
            onSelect={() => set(id)}
          >
            {label}
            {id === value && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Activity({ days }: Pick<ReturnType<typeof weeklyStats>, "days">) {
  const [hours, setHours] = useState(false);
  const max = Math.max(1, ...days.map((day) => (hours ? day.minutes : day.count)));
  return (
    <section className={s.activity} aria-label="Meeting activity">
      <div className={s.row}>
        <h2>Meeting activity</h2>
        <div className={s.segment}>
          <button aria-pressed={!hours} onClick={() => setHours(false)}>
            Count
          </button>
          <button aria-pressed={hours} onClick={() => setHours(true)}>
            Hours
          </button>
        </div>
      </div>
      <div className={s.plot}>
        {days.map(({ date, count, minutes }) => {
          const label = `${dateLabel(date, "ddd, MMM D")} · ${count} meeting${count === 1 ? "" : "s"} · ${duration(minutes)}`;
          const value = hours ? minutes : count;
          return (
            <button
              key={date}
              className={s.column}
              aria-label={label}
              onClick={(e) => e.currentTarget.focus()}
            >
              <span className={s.tip}>{label}</span>
              <span className={s.bar} style={{ height: (value / max) * 100 + "%" }}>
                <b>{hours ? Number((value / 60).toFixed(2)) : value}</b>
              </span>
              <span className={s.tick}>{dateLabel(date, "ddd")}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Recent({ history, data, demo }: { history: Meeting[]; data: Overview; demo: boolean }) {
  const [all, setAll] = useState(false);
  return (
    <section className={s.recent}>
      <div className={s.row}>
        <h2>Recent meetings</h2>
        {history.length > 3 && (
          <button className={s.textButton} aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? "Show less" : "View all"} <ArrowUpRight />
          </button>
        )}
      </div>
      {!history.length ? (
        <p className={s.empty}>No meetings have ended in this week’s selection.</p>
      ) : (
        <table aria-label="Recent meetings">
          <colgroup>
            <col />
            <col />
            <col />
            <col />
          </colgroup>
          <thead className="sr-only">
            <tr>
              <th>Title</th>
              <th>Date</th>
              <th>Duration</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {(all ? history : history.slice(0, 3)).map((item) => (
              <tr key={item.uid}>
                <td>
                  <div>
                    <Calendar />
                    <MeetingDialog item={item} data={data} demo={demo} />
                  </div>
                </td>
                <td>{dateLabel(item.date, "MMM D")}</td>
                <td>{item.minutes} min</td>
                <td>Ended</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function Week({ data, select, demo }: { data: Overview; demo: boolean; select: (date?: string) => void }) {
  const [filter, setFilter] = useState<number | null>(null);
  const types = new Map<number, string>();
  for (const item of data.meetings) if (item.typeId !== null) types.set(item.typeId, item.typeName);
  const active = filter !== null && types.has(filter) ? filter : null;
  const { days, count, minutes, average, history } = weeklyStats(data, active);
  const time = duration(minutes);
  return (
    <section className={s.week} aria-label="Weekly overview">
      <div className={s.controls}>
        <h1>Weekly overview</h1>
        <DropdownMenu>
          <DropdownMenuTrigger className={s.range}>
            <Calendar />
            {weekLabel(data.week)}
            <ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-48 [&_[role=menuitem]]:min-h-11">
            <DropdownMenuItem onSelect={() => select(shift(data.week, -7))}>
              <ChevronLeft />
              Previous week
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => select()}>This week</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => select(shift(data.week, 7))}>
              <ChevronRight />
              Next week
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Filters types={types} value={active} set={setFilter} />
      </div>
      {active !== null && (
        <button className={s.textButton} onClick={() => setFilter(null)}>
          Clear filter · {types.get(active)} ×
        </button>
      )}
      <dl className={s.stats} data-long={time.length > 7 || count > 999 || (average ?? 0) > 999}>
        <div>
          <dt>Meetings</dt>
          <dd>{count}</dd>
        </div>
        <div>
          <dt>Meeting time</dt>
          <dd>{time}</dd>
        </div>
        <div>
          <dt>Avg. duration</dt>
          <dd>{average === null ? "—" : average + "m"}</dd>
        </div>
      </dl>
      <Activity days={days} />
      <Recent key={active ?? "all"} history={history} data={data} demo={demo} />
      <p className={s.note}>Times reflect scheduled duration, including upcoming confirmed meetings.</p>
    </section>
  );
}
