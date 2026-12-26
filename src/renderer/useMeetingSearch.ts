import { useEffect, useMemo, useState } from "react";
import type { MeetingSearchResult, MeetingSummary } from "../shared";
import { filterMeetings } from "./meeting-filter";

export function useMeetingSearch(meetings: MeetingSummary[], projectId: string | null | undefined, text: string, active: boolean) {
  const query = text.trim().replace(/\s+/g, " ");
  const [revision, retry] = useState(0);
  const scope = useMemo(() => ({ meetings, projectId, query, revision }), [meetings, projectId, query, revision]);
  const [response, setResponse] = useState<{ scope: typeof scope; hits?: MeetingSearchResult[] }>();
  const lookup = !!query && !!window.callme.searchMeetings;
  useEffect(() => {
    if (!active || !lookup) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      try {
        const hits = await window.callme.searchMeetings(scope.query, scope.projectId);
        if (live) setResponse({ scope, hits });
      } catch {
        if (live) setResponse({ scope });
      }
    }, 180);
    return () => { live = false; window.clearTimeout(timer); };
  }, [scope, active, lookup]);
  const result = response?.scope === scope ? response : undefined;
  const rows: MeetingSearchResult[] = useMemo(() => result?.hits ??
    filterMeetings(meetings, { query, projectId, allProjects: projectId === undefined }),
    [meetings, projectId, query, result]);
  return { rows, query, pending: lookup && !result, failed: !!result && !result.hits, retry: () => retry(value => value + 1) };
}
