import type { MeetingSummary } from "../shared";

export function filterMeetings(
  meetings: MeetingSummary[],
  options: { query: string; projectId?: string | null; allProjects: boolean }
): MeetingSummary[] {
  const query = options.query.trim().toLocaleLowerCase();
  return meetings.filter(meeting => {
    const inScope = options.allProjects || options.projectId === undefined || (meeting.projectId ?? null) === options.projectId;
    if (!inScope) return false;
    if (!query) return true;
    return meeting.title.toLocaleLowerCase().includes(query)
      || (meeting.projectName ?? "").toLocaleLowerCase().includes(query);
  });
}
