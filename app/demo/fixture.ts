import { assembleOverview } from "@/lib/dto/overviewBuild";
import type { Booking } from "@/lib/schemas/overview";
import { shift, type PageQuery } from "@/modules/dashboard/overview/model";

const week = "2027-01-04";
export const demoName = "Alex Davis";
const profile = {
  id: 1,
  name: demoName,
  username: "alex",
  avatarUrl: "",
  timeZone: "Asia/Shanghai",
  timeFormat: 24,
  weekStart: 1,
} as const;
const now = Date.parse("2027-01-11T09:35:00+08:00");

function meeting(day: number, time: string, title: string, duration: number, type: number): Booking {
  const start = new Date(`${shift(week, day)}T${time}:00+08:00`);
  return {
    uid: start.toISOString(),
    title,
    duration,
    start: start.toISOString(),
    end: new Date(+start + duration * 60000).toISOString(),
    status: "accepted",
    eventTypeId: type,
    eventType: { slug: type === 1 ? "team-meetings" : "client-calls" },
  };
}

const sample = [
  ...[3, 5, 2, 6, 4, 1, 0].flatMap((count, day) =>
    Array.from({ length: count }, (_, i) => {
      const title =
        day === 5
          ? "Intro call"
          : [
              "Weekly sync",
              "Client call",
              "Project sync",
              "Design review",
              "Check-in",
              "Quarterly planning and product roadmap review with design and operations",
            ][i];
      const minutes = day === 4 && i === 3 ? 45 : day === 4 && i === 2 ? 15 : 30;
      return meeting(day, `${10 + i}:00`, title, minutes, day === 5 || i === 1 ? 2 : 1);
    }),
  ),
  { ...meeting(7, "09:30", "Weekly sync", 30, 1), location: "https://example.com/meeting" },
  meeting(7, "14:00", "Client call", 45, 2),
  meeting(7, "16:30", "Check-in", 15, 1),
];

export const demoOverview = (params: PageQuery) =>
  assembleOverview(profile, { week, ...params }, now, sample, sample);
