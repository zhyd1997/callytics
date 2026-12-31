type Participants = {
  hosts?: readonly { email?: string | null }[] | null;
  attendees?: readonly { email?: string | null }[] | null;
};

function isSelfMeeting({ hosts, attendees }: Participants): boolean {
  if (attendees?.length !== 1) return false;
  const email = attendees[0].email?.trim().toLowerCase();
  return !!email && !!hosts?.some((host) => host.email?.trim().toLowerCase() === email);
}

export function removeSelfMeetings<T extends Participants>(meetings: readonly T[]): T[] {
  return meetings.filter((meeting) => !isSelfMeeting(meeting));
}
