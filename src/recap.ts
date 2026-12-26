import { Journal } from "./journal";
import { MeetingStore, taskRef, UUID_PATTERN } from "./meeting-store";
import type { ProjectStore } from "./project-store";
import type { MeetingResults, RecapChange } from "./shared";

type OpenJournal = { id: string; journal: Journal };

// Never open a second writer to the visible meeting. Both must share its sequence.
async function append(root: string, sessionId: string, type: string, payload: unknown, current?: OpenJournal) {
  if (current?.id === sessionId) return current.journal.append(type, payload);
  const journal = new Journal();
  await journal.open(root, sessionId);
  try { await journal.append(type, payload); }
  finally { await journal.close(); }
}

// The main process holds the meeting-change lock for the entire read/append.
// Only write the status in the source journal, never a copy of the user's text.
export async function setRecapHandled(root: string, projectId: string, current: MeetingResults, value: unknown) {
  const ref = taskRef(value);
  if (ref.projectId !== projectId || ref.sessionId === current.sessionId ||
      current.items.some(entry => entry.id === ref.itemId)) throw new Error("Некорректный пункт прошлой встречи");
  await setOverviewHandled(root, value);
}

export async function setOverviewHandled(root: string, value: unknown, current?: OpenJournal) {
  const { projectId, sessionId, itemId } = taskRef(value);
  const { revision, handled } = value as RecapChange;
  if (!Number.isSafeInteger(revision) || typeof handled !== "boolean") throw new Error("Некорректная отметка");
  const { meeting, results } = await new MeetingStore(root).load(sessionId);
  const item = results.items.find(entry => entry.id === itemId);
  if (meeting.projectId !== projectId || results.revision !== revision || !item ||
      item.type === "decision" || item.status !== "confirmed" || item.evidenceStale) throw new Error("Итоги встречи изменились");
  await append(root, sessionId, "recap.handled", { itemId, revision, handled }, current);
}

export async function moveMeeting(root: string, projects: ProjectStore, openId: string | undefined, id: unknown, from: unknown, to: unknown) {
  if (typeof id !== "string" || !UUID_PATTERN.test(id) || id.toLowerCase() === openId?.toLowerCase() ||
      (from !== null && typeof from !== "string") || (to !== null && typeof to !== "string") || from === to) {
    throw new Error("Выберите сохранённую встречу и другой проект");
  }
  const { meeting } = await new MeetingStore(root).load(id);
  if ((meeting.projectId ?? null) !== from) throw new Error("Проект встречи изменился");
  const next = to === null ? null : await projects.get(to);
  if (next?.archived) throw new Error("Сначала восстановите проект из архива");
  await append(root, id, "session.project", next ? { id: next.id, name: next.name, moved: true } : { id: null, moved: true });
}

// Stable ownership makes linking and unlinking from either end a single durable
// write. A move advances the project event sequence, even on a move back.
export async function linkTasks(root: string, first: unknown, second: unknown, linked: unknown, current?: OpenJournal) {
  const a = taskRef(first);
  const b = taskRef(second);
  if (a.projectId === b.projectId || a.sessionId === b.sessionId || typeof linked !== "boolean") throw new Error("Выберите задачу другого проекта");
  const [owner, peer] = a.sessionId < b.sessionId ? [a, b] : [b, a];
  const meetings = new MeetingStore(root);
  const [, peerProjectSeq] = await Promise.all([meetings.taskProjectSeq(owner), meetings.taskProjectSeq(peer)]);
  await append(root, owner.sessionId, "task.link", { itemId: owner.itemId, peer, peerProjectSeq, linked }, current);
}
