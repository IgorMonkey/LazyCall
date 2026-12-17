import type { MeetingSummary } from "../shared";

export function filterMeetings(
  meetings: MeetingSummary[],
  options: { query: string; projectId?: string; allProjects: boolean }
): MeetingSummary[] {
  const query = options.query.trim().toLocaleLowerCase();
  return meetings.filter(meeting => {
    const inScope = options.allProjects || !options.projectId || meeting.projectId === options.projectId;
    if (!inScope) return false;
    if (!query) return true;
    return meeting.title.toLocaleLowerCase().includes(query)
      || (meeting.projectName ?? "").toLocaleLowerCase().includes(query);
  });
}
