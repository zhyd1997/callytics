import type { MeetingRecord } from "@/lib/types/meeting";

type Participants = {
  hosts?: readonly { email?: string | null }[] | null;
  attendees?: readonly { email?: string | null }[] | null;
};

export function isSelfMeeting({ hosts, attendees }: Participants): boolean {
  if (attendees?.length !== 1) return false;
  const email = attendees[0].email?.trim().toLowerCase();
  return !!email && !!hosts?.some((host) => host.email?.trim().toLowerCase() === email);
}

export function removeSelfMeetings<T extends Participants>(meetings: readonly T[]): T[] {
  return meetings.filter((meeting) => !isSelfMeeting(meeting));
}

/**
 * Gets the count of self-meetings (meetings where host and only attendee are the same).
 *
 * @param meetings - Array of meeting objects
 * @returns Number of self-meetings
 */
export function countSelfMeetings(meetings: readonly MeetingRecord[]): number {
  return meetings.length - removeSelfMeetings(meetings).length;
}
