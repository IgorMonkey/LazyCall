import { Journal } from "./journal";
import { MeetingStore, UUID_PATTERN } from "./meeting-store";
import type { MeetingResults, RecapChange } from "./shared";

// The main process holds the meeting-change lock for the entire read/append.
// Only write the status in the source journal, never a copy of the user's text.
export async function setRecapHandled(root: string, projectId: string, current: MeetingResults, value: unknown) {
  const change = value as Partial<RecapChange> | null;
  if (!change || change.projectId !== projectId || !UUID_PATTERN.test(projectId) ||
      typeof change.sessionId !== "string" || change.sessionId === current.sessionId ||
      typeof change.itemId !== "string" || !Number.isSafeInteger(change.revision) ||
      typeof change.handled !== "boolean") throw new Error("Некорректный пункт прошлой встречи");
  const { sessionId, itemId, revision, handled } = change;
  const { meeting, results } = await new MeetingStore(root).load(sessionId);
  const item = results.items.find(entry => entry.id === itemId);
  if (meeting.projectId !== projectId || results.revision !== revision || !item ||
      item.type === "decision" || item.status !== "confirmed" || item.evidenceStale ||
      current.items.some(entry => entry.id === itemId)) throw new Error("Итоги встречи изменились");

  const journal = new Journal();
  await journal.open(root, sessionId);
  try { await journal.append("recap.handled", { itemId, revision, handled }); }
  finally { await journal.close(); }
}
