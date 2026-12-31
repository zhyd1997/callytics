import { useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  agendaFor,
  clock,
  dateLabel,
  duration,
  localDate,
  shift,
  zoneLabel,
  type Overview,
} from "./model";
import s from "./overview.module.css";

type Props = { data: Overview; select: (date?: string) => void };

function Calendar({ data, select }: Props) {
  const { day } = data;
  const weekday = dateLabel(day, "dddd");
  const month = dateLabel(day, "MMMM YYYY");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={s.calendar}
        aria-label={`Change agenda date, ${weekday}, ${dateLabel(day, "MMMM D, YYYY")}, ${zoneLabel(data)}`}
      >
        <span className={s.month}>{month}</span>
        <span className={s.number}>{dateLabel(day, "D")}</span>
        <span className={s.weekday} data-long={weekday.length > 7}>
          {weekday}
        </span>
        <span className={s.ring} />
        <span className={s.ring} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60 [&_[role=menuitem]]:min-h-11">
        <DropdownMenuLabel>{zoneLabel(data)}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => select(shift(day, -1))}>
          <ChevronLeft /> Previous day
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => select()}>Today</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => select(shift(day, 1))}>
          <ChevronRight /> Next day
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Agenda({ data, select }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { day, today } = data;
  const { items, minutes, next } = agendaFor(data);
  const hidden = items.length - Number(!!next);
  return (
    <aside className={s.agenda} aria-label="Daily agenda">
      <Calendar data={data} select={select} />
      <div className={s.today}>
        <h2>{day === today ? "Today" : dateLabel(day, "MMM D")}</h2>
        <div className={s.arrows}>
          {day !== today && (
            <button className={s.textButton} onClick={() => select()}>
              Today
            </button>
          )}
          <button aria-label="Previous day" onClick={() => select(shift(day, -1))}>
            <ChevronLeft />
          </button>
          <button aria-label="Next day" onClick={() => select(shift(day, 1))}>
            <ChevronRight />
          </button>
        </div>
        <p>
          {items.length} {items.length === 1 ? "meeting" : "meetings"}  ·  {duration(minutes)}
        </p>
      </div>
      {!next && (
        <p className={s.empty}>{items.length ? "All meetings have ended." : "No meetings scheduled."}</p>
      )}
      <ol id="agenda-list" className={s.timeline} data-open={expanded}>
        {items.map((item) => (
          <li key={item.uid} data-next={item === next} data-ended={item.end <= data.now}>
            <div>
              <span>
                {clock(item.start, data)} – {clock(item.end, data)}
                {localDate(item.end, data.zone) !== day &&
                  " · " + dateLabel(localDate(item.end, data.zone), "MMM D")}
              </span>
              <strong title={item.title}>{item.title}</strong>
            </div>
            {item.join && item.end > data.now && (
              <a
                className={s.join}
                href={item.join}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Join ${item.title}`}
              >
                Join <ArrowUpRight />
              </a>
            )}
          </li>
        ))}
      </ol>
      {hidden > 0 && (
        <button
          className={s.more}
          aria-controls="agenda-list"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? "Show less"
            : next
              ? `${hidden} more meeting${hidden > 1 ? "s" : ""}`
              : "View schedule"}{" "}
          <ChevronDown />
        </button>
      )}
      <p className={s.zone} data-fallback={data.fallback}>
        <Clock3 />
        {zoneLabel(data)}
      </p>
    </aside>
  );
}
