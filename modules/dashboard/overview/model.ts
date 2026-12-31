import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

export type PageQuery = Record<string, string | string[] | undefined>;
export type Meeting = {
  uid: string;
  title: string;
  date: string;
  start: number;
  end: number;
  minutes: number;
  typeId: number | null;
  typeName: string;
  join?: string;
};

export type Overview = {
  name: string;
  avatar: string;
  zone: string;
  fallback: boolean;
  timeFormat: 12 | 24;
  today: string;
  week: string;
  day: string;
  now: number;
  nextMidnight: number;
  meetings: Meeting[];
  separateDay?: Meeting[];
};

// Calendar labels are civil dates. Only resolve the zone at a boundary.
export const dateLabel = (date: string, format: string) => dayjs.utc(date).format(format);
export const shift = (date: string, days: number) =>
  dayjs.utc(date).add(days, "day").format("YYYY-MM-DD");
export const localDate = (time: number, zone: string) => dayjs.utc(time).tz(zone).format("YYYY-MM-DD");

export function midnight(date: string, zone: string) {
  const resolved = dayjs.tz(date, zone).valueOf();
  // Day.js can choose the second midnight. Try the pre-transition offset first.
  const priorOffset = dayjs.utc(resolved).subtract(1, "day").tz(zone).utcOffset();
  const earlier = dayjs.utc(date).valueOf() - priorOffset * 60_000;
  return earlier < resolved && localDate(earlier, zone) === date ? earlier : resolved;
}

export const startOfWeek = (date: string, first: number) =>
  shift(date, -((dayjs.utc(date).day() - first + 7) % 7));

export function weekLabel(week: string) {
  const end = shift(week, 6);
  const sameYear = week.slice(0, 4) === end.slice(0, 4);
  const sameMonth = week.slice(0, 7) === end.slice(0, 7);
  return (
    dateLabel(week, sameYear ? "MMM D" : "MMM D, YYYY") +
    " – " +
    dateLabel(end, sameMonth ? "D, YYYY" : "MMM D, YYYY")
  );
}

export function clock(time: number, { zone, timeFormat }: Overview) {
  return dayjs
    .utc(time)
    .tz(zone)
    .format(timeFormat === 12 ? "h:mm A" : "HH:mm");
}

export function zoneLabel({ zone, day, fallback }: Overview) {
  if (fallback) return "UTC (fallback)";
  const offset = dayjs
    .tz(day + " 12:00", zone)
    .format("Z")
    .replace(/:00$/, "")
    .replace(/^([+-])0/, "$1");
  return zone === "UTC" ? "UTC" : `${zone.split("/").pop()?.replaceAll("_", " ")} (UTC${offset})`;
}

export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${minutes}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export const totalMinutes = (meetings: Meeting[]) =>
  meetings.reduce((sum, item) => sum + item.minutes, 0);

export function weeklyStats({ meetings, week, now }: Overview, typeId: number | null = null) {
  const selected = meetings.filter((item) => typeId === null || item.typeId === typeId);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = shift(week, i);
    const items = selected.filter((item) => item.date === date);
    return { date, count: items.length, minutes: totalMinutes(items) };
  });
  const minutes = totalMinutes(selected);
  const count = selected.length;
  const history = selected.filter((item) => item.end <= now).sort((a, b) => b.end - a.end);
  return { count, minutes, average: count ? Math.round(minutes / count) : null, days, history };
}

export function agendaFor({ meetings, separateDay, day, now }: Overview) {
  const items = separateDay ?? meetings.filter((item) => item.date === day);
  return { items, minutes: totalMinutes(items), next: items.find((item) => item.end > now) };
}
