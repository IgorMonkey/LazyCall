import { open, readdir } from "node:fs/promises";
import { MeetingStore, sessionPath, UUID_PATTERN } from "./meeting-store";
import { taskTitle, type TaskLocale } from "./task-handoff";

// Check the small session header before decoding a journal. The final goal can
// change during recording, so only same-day candidates need a validated replay.
async function sameDay(root: string, id: string, date: Date) {
  const file = await open(await sessionPath(root, id), "r");
  try {
    const bytes = Buffer.alloc(4096);
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    const end = bytes.subarray(0, bytesRead).indexOf(10);
    if (end < 0) return false;
    const event = JSON.parse(bytes.toString("utf8", 0, end));
    return event.type === "session.started" && event.payload.id === id && event.payload.mode !== "preparation" &&
      new Date(event.payload.startedAt).toDateString() === date.toDateString();
  } finally { await file.close(); }
}

export async function hasTaskTitleCollision(root: string, current: { id: string; startedAt: string; project?: string; goal: string }, locale: TaskLocale) {
  const date = new Date(current.startedAt);
  const title = taskTitle(current.project, current.goal, current.startedAt, locale).normalize().toLocaleLowerCase(locale);
  const store = new MeetingStore(root);
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !UUID_PATTERN.test(entry.name) || entry.name === current.id) continue;
    try {
      if (!await sameDay(root, entry.name, date)) continue;
      const { meeting, goal } = await store.load(entry.name);
      // meeting.title may be derived from notes. Only explicit metadata is safe.
      const other = taskTitle(meeting.projectName, goal, meeting.startedAt, locale);
      if (other.normalize().toLocaleLowerCase(locale) === title) return true;
    } catch { /* An unreadable sibling must not block preparing this task. */ }
  }
  return false;
}
