import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { captureInterruptions } from "./shared";
import { validateResults } from "./results";
import { correctTranscript, invalidateTranscriptResults } from "./transcript";
import type { AssistantMessage, MeetingResults, MeetingSearchResult, MeetingSnapshot, MeetingSummary, ProjectOverviewItem, ProjectRecap, ProjectRecapItem, ResultItem, TaskRef, TranscriptLine } from "./shared";

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export interface JournalEvent { schemaVersion: number; seq: number; recordedAtUtc: string; type: string; payload: unknown }
export interface JournalContents { events: JournalEvent[]; validBytes: number; size: number; needsNewline: boolean }

export async function sessionPath(root: string, id: string): Promise<string> {
  return (await sessionFile(root, id)).file;
}

async function sessionFile(root: string, id: string) {
  if (!UUID_PATTERN.test(id)) throw new Error("Некорректный идентификатор встречи");
  const directory = path.join(root, id);
  if (!(await lstat(directory)).isDirectory()) throw new Error("Недопустимая папка встречи");
  const [resolvedRoot, resolvedDirectory] = await Promise.all([realpath(root), realpath(directory)]);
  if (path.dirname(resolvedDirectory).toLowerCase() !== resolvedRoot.toLowerCase()) throw new Error("Папка встречи вне хранилища");
  const file = path.join(directory, "events.jsonl");
  const stat = await lstat(file, { bigint: true });
  if (!stat.isFile()) throw new Error("Недопустимый журнал встречи");
  return { file, stat };
}

/** An unfinished final write can be recovered; malformed complete rows are never hidden. */
export async function readJournal(file: string): Promise<JournalContents> {
  const bytes = await readFile(file);
  const events: JournalEvent[] = [];
  let offset = 0;
  while (offset < bytes.length) {
    const newline = bytes.indexOf(10, offset);
    const end = newline < 0 ? bytes.length : newline;
    let row: JournalEvent;
    try { row = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(offset, end))); }
    catch {
      if (newline < 0) return { events, validBytes: offset, size: bytes.length, needsNewline: false };
      throw new Error(`Повреждён журнал встречи: строка ${events.length + 1}`);
    }
    if (row?.schemaVersion !== 1 || !Number.isSafeInteger(row.seq) || row.seq !== events.length + 1 || typeof row.type !== "string" || !Number.isFinite(Date.parse(row.recordedAtUtc))) {
      throw new Error(`Некорректное событие встречи: строка ${events.length + 1}`);
    }
    events.push(row);
    if (newline < 0) return { events, validBytes: bytes.length, size: bytes.length, needsNewline: true };
    offset = newline + 1;
  }
  return { events, validBytes: bytes.length, size: bytes.length, needsNewline: false };
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Повреждены данные встречи");
  return value as Record<string, unknown>;
}
function isTranscript(value: unknown): value is TranscriptLine {
  const v = object(value);
  return typeof v.id === "string" && (v.source === "self" || v.source === "remote") && typeof v.text === "string" && typeof v.startMs === "number" && Number.isFinite(v.startMs) && typeof v.endMs === "number" && Number.isFinite(v.endMs);
}
function isMessage(value: unknown): value is AssistantMessage {
  const v = object(value);
  if (v.origin !== undefined && v.origin !== "user" && v.origin !== "reply") return false;
  if (v.progress !== undefined) {
    const progress = object(v.progress);
    if (!["starting", "reading", "analyzing", "writing"].includes(String(progress.stage)) || !Number.isSafeInteger(progress.filesRead) || (progress.filesRead as number) < 0) return false;
  }
  if (v.context !== undefined) {
    const context = object(v.context);
    if (typeof context.projectName !== "string" || context.projectName.length > 200 || !["connected", "unavailable", "none"].includes(String(context.repository)) || typeof context.brief !== "boolean" || !Number.isSafeInteger(context.documents) || (context.documents as number) < 0) return false;
  }
  if (v.replyToLineId !== undefined && (typeof v.replyToLineId !== "string" || v.replyToLineId.length > 100)) return false;
  if (v.replyToLine !== undefined && (!isTranscript(v.replyToLine) || v.replyToLine.source !== "remote" || v.replyToLine.id !== v.replyToLineId)) return false;
  return typeof v.id === "string" && (v.role === "user" || v.role === "assistant") && typeof v.text === "string" && ["streaming", "done", "error"].includes(String(v.state)) && ["answer", "research", "summary"].includes(String(v.kind)) && typeof v.createdAt === "number" && Number.isFinite(v.createdAt);
}
function projectPayload(value: unknown): { id: string | null; name?: string } {
  const payload = object(value);
  if (payload.id === null) {
    if (payload.name !== undefined && payload.name !== null) throw new Error("Повреждён проект встречи");
    return { id: null };
  }
  if (!UUID_PATTERN.test(String(payload.id)) || typeof payload.name !== "string" || !payload.name.trim() || payload.name.length > 100) throw new Error("Повреждён проект встречи");
  return { id: payload.id as string, name: payload.name };
}

export function taskRef(value: unknown): TaskRef {
  const { projectId, sessionId, itemId } = object(value);
  if (typeof projectId !== "string" || !UUID_PATTERN.test(projectId) ||
      typeof sessionId !== "string" || !UUID_PATTERN.test(sessionId) ||
      typeof itemId !== "string" || !UUID_PATTERN.test(itemId)) throw new Error("Некорректная ссылка на задачу");
  return { projectId, sessionId, itemId };
}

type Link = { itemId: string; peer: TaskRef; peerProjectSeq: number };
type HistoryEntry = MeetingSnapshot & { handled: Set<string>; projectSeq: number; links: Link[] };
type SearchEntry = { version: string; meeting: MeetingSummary; text: string };

// Keep fields separate so a snippet never includes an unrelated note or reply.
function searchText({ goal, note, lines, results, messages }: MeetingSnapshot) {
  return [
    goal, note, ...lines.map(line => line.text),
    ...results.items.filter(item => item.status !== "rejected").map(item => [item.text, item.assignee, item.dueDate].join(" ")),
    ...messages.filter(message => message.state === "done").map(message => message.text)
  ].map(field => field.replace(/\s+/g, " ").trim()).join("\n");
}

function excerpt(text: string, index: number) {
  const start = Math.max(index - 44, text.lastIndexOf("\n", index) + 1);
  const end = text.indexOf("\n", index);
  const fieldEnd = end < 0 ? text.length : end;
  return (start && text[start - 1] !== "\n" ? "…" : "") +
    text.slice(start, Math.min(start + 156, fieldEnd)).trim() + (fieldEnd > start + 156 ? "…" : "");
}

function recapItem(snapshot: HistoryEntry, item: ResultItem, lines: Map<string, TranscriptLine> | null): ProjectRecapItem {
  const { meeting, goal, results, handled } = snapshot;
  // The meeting list falls back to private notes when no goal is set.
  const title = goal.trim().split(/\r?\n/, 1)[0].slice(0, 100);
  const evidence = lines ? item.evidenceIds.map(id => {
    const { text, startMs } = lines.get(id)!; // Validated against this journal on load.
    return { id, text, startMs };
  }) : [];
  const { id, type, text, assignee, dueDate } = item;
  return { id, type, text, assignee, dueDate, sessionId: meeting.id, startedAt: meeting.startedAt, title, evidence, revision: results.revision, handled: handled.has(id) };
}

export class MeetingStore {
  constructor(private readonly root: string) {}
  private searchable = new Map<string, SearchEntry>();
  private expireSearch?: NodeJS.Timeout;

  private async *scan<T>(read: (id: string) => Promise<T>, excludeId?: string) {
    let entries;
    try { entries = await readdir(this.root, { withFileTypes: true }); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return; throw error; }
    const sessions = entries.filter(entry => entry.isDirectory() && UUID_PATTERN.test(entry.name) && entry.name !== excludeId);
    // Bound the number of open and decoded journals even for a long history.
    const batchSize = 4;
    for (let i = 0; i < sessions.length; i += batchSize) {
      yield* await Promise.all(sessions.slice(i, i + batchSize).map(entry => read(entry.name)));
    }
  }
  private snapshots(excludeId?: string) {
    return this.scan(id => this.historyEntry(id), excludeId);
  }
  async list(hasDraft?: (id: string) => Promise<boolean>): Promise<MeetingSummary[]> {
    const meetings: MeetingSummary[] = [];
    for await (const { meeting } of this.snapshots()) {
      if (hasDraft && await hasDraft(meeting.id)) meeting.hasTaskDraft = true;
      meetings.push(meeting);
    }
    return meetings.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }
  /** Local history only. Reuse the latest visible text, never raw events or attachment bytes. */
  async search(query: string, projectId?: string | null, hasDraft?: (id: string) => Promise<boolean>,
               projectName?: (id: string) => Promise<string | undefined>): Promise<MeetingSearchResult[]> {
    if (typeof query !== "string" || query.length > 500 ||
        (projectId != null && (typeof projectId !== "string" || !UUID_PATTERN.test(projectId)))) {
      throw new Error("Некорректный запрос поиска встреч");
    }
    const literal = query.trim().replace(/\s+/g, " ").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(literal, "iu");
    const matches: MeetingSearchResult[] = [];
    // At most 64 MiB of UTF-16 content. Still search uncached meetings on every
    // pass. Replacing the map also drops entries for deleted journals.
    let remainingChars = 32 * 1024 * 1024;
    const next = new Map<string, SearchEntry>();
    const read = async (id: string): Promise<MeetingSearchResult | undefined> => {
      const { file, stat } = await sessionFile(this.root, id);
      const version = [stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
      let entry = this.searchable.get(id);
      if (entry?.version !== version) {
        const snapshot = await this.historyEntry(id, file);
        entry = { version, meeting: snapshot.meeting, text: searchText(snapshot) };
      }
      if (entry.text.length <= remainingChars) {
        next.set(id, entry);
        remainingChars -= entry.text.length;
      }
      if (projectId !== undefined && (entry.meeting.projectId ?? null) !== projectId) return;
      const hit: MeetingSearchResult = { ...entry.meeting };
      if (hit.projectId && projectName) hit.projectName = await projectName(hit.projectId) ?? hit.projectName;
      if (literal && !pattern.test(hit.title) && !pattern.test(hit.projectName ?? "")) {
        const index = entry.text.search(pattern);
        if (index < 0) return;
        hit.match = excerpt(entry.text, index);
      }
      if (hasDraft && await hasDraft(id)) hit.hasTaskDraft = true;
      return hit;
    };
    try {
      for await (const hit of this.scan(read)) if (hit) matches.push(hit);
      this.searchable = next;
      return matches.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    } finally {
      clearTimeout(this.expireSearch);
      this.expireSearch = setTimeout(() => this.searchable.clear(), 60_000).unref();
    }
  }
  async projectHistory(projectId: string, current: MeetingResults, view: "recap" | "assistant"): Promise<ProjectRecap> {
    if (!UUID_PATTERN.test(projectId)) throw new Error("Некорректный проект");
    const recent: HistoryEntry[] = [];
    for await (const snapshot of this.snapshots(current.sessionId)) {
      if (snapshot.meeting.projectId !== projectId) continue;
      recent.push(snapshot);
      recent.sort((a, b) => b.meeting.startedAt.localeCompare(a.meeting.startedAt));
      if (recent.length > 10) recent.pop();
    }
    // Manual items carry their IDs from preparation into the live journal.
    // A later rejection or correction must also hide the older confirmation.
    const seen = new Set(current.items.map(item => item.id));
    const items: ProjectRecapItem[] = [];
    const counts = { decision: 0, task: 0, question: 0 };
    const closedCounts = { decision: 0, task: 0, question: 0 };
    for (const snapshot of recent) {
      const { lines, results, handled } = snapshot;
      const byId = view === "recap" ? new Map(lines.map(line => [line.id, line])) : null;
      for (const item of results.items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        if (item.status !== "confirmed" || item.evidenceStale) continue;
        const closed = handled.has(item.id);
        const bucket = closed ? closedCounts : counts;
        if (view === "assistant" ? item.type === "question" || closed : bucket[item.type] >= 5) continue;
        bucket[item.type]++;
        items.push(recapItem(snapshot, item, byId));
      }
    }
    return { projectId, items };
  }
  async load(id: string): Promise<MeetingSnapshot> {
    const { handled, projectSeq, links, ...snapshot } = await this.historyEntry(id);
    return snapshot;
  }
  async taskProjectSeq(ref: TaskRef) {
    const { meeting, results, projectSeq } = await this.historyEntry(ref.sessionId);
    const task = results.items.find(item => item.id === ref.itemId);
    if (meeting.projectId !== ref.projectId || task?.type !== "task" || task.status !== "confirmed" || task.evidenceStale) {
      throw new Error("Задача изменилась. Обновите список.");
    }
    return projectSeq;
  }
  // One pass over journals, retaining sources only for the requested project.
  // This is a local view. Neither the recent recap nor the model receives links.
  async projectOverview(projectId: string, names: ReadonlyMap<string, string>): Promise<ProjectOverviewItem[]> {
    if (!names.has(projectId)) throw new Error("Проект не найден");
    const latest = new Map<string, { startedAt: string; sessionId: string; projectSeq: number; item?: ProjectOverviewItem; task?: string }>();
    const links: { owner: TaskRef; link: Link }[] = [];
    for await (const snapshot of this.snapshots()) {
      const { meeting, results, projectSeq } = snapshot;
      const scope = meeting.projectId;
      if (!scope || !names.has(scope)) continue;
      const local = scope === projectId;
      const lines = local ? new Map(snapshot.lines.map(line => [line.id, line])) : null;
      for (const result of results.items) {
        const key = scope + ":" + result.id;
        const prev = latest.get(key);
        if (prev && prev.startedAt >= meeting.startedAt) continue;
        const confirmed = result.status === "confirmed" && !result.evidenceStale;
        latest.set(key, {
          startedAt: meeting.startedAt, sessionId: meeting.id, projectSeq,
          item: local && confirmed ? { ...recapItem(snapshot, result, lines), links: [] } : undefined,
          task: confirmed && result.type === "task" ? result.text : undefined
        });
      }
      for (const link of snapshot.links) {
        if (local || link.peer.projectId === projectId) links.push({ owner: { projectId: scope, sessionId: meeting.id, itemId: link.itemId }, link });
      }
    }
    for (const { owner, link: { peer, peerProjectSeq } } of links) {
      const a = latest.get(owner.projectId + ":" + owner.itemId);
      const b = latest.get(peer.projectId + ":" + peer.itemId);
      if (!a?.task || !b?.task || a.sessionId !== owner.sessionId || b.sessionId !== peer.sessionId || b.projectSeq !== peerProjectSeq) continue;
      a.item?.links.push({ ...peer, projectName: names.get(peer.projectId)!, text: b.task });
      b.item?.links.push({ ...owner, projectName: names.get(owner.projectId)!, text: a.task });
    }
    return [...latest.values()].flatMap(entry => entry.item ?? []).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }
  private async historyEntry(id: string, file?: string): Promise<HistoryEntry> {
    const { events } = await readJournal(file ?? await sessionPath(this.root, id));
    const started = events.find(event => event.type === "session.started");
    if (!started) throw new Error("В журнале нет начала встречи");
    const initial = object(started.payload);
    if (initial.id !== id || typeof initial.startedAt !== "string" || !Number.isFinite(Date.parse(initial.startedAt))) throw new Error("Повреждено начало встречи");
    const results: MeetingResults = { sessionId: id, revision: 0, items: [] };
    const snapshot: MeetingSnapshot = { meeting: { id, startedAt: initial.startedAt, title: "Встреча", interrupted: true }, lines: [], note: "", messages: [], goal: "", results };
    const messages = new Map<string, AssistantMessage>();
    const handled = new Set<string>();
    const links = new Map<string, Link>();
    let projectSeq = 0;
    for (const event of events) {
      if (event.type === "session.project") {
        const project = projectPayload(event.payload);
        if (project.id !== snapshot.meeting.projectId) {
          if (object(event.payload).moved !== true) handled.clear();
          links.clear();
          projectSeq = event.seq;
        }
        if (project.id === null) {
          delete snapshot.meeting.projectId;
          delete snapshot.meeting.projectName;
        } else {
          snapshot.meeting.projectId = project.id;
          snapshot.meeting.projectName = project.name;
        }
        continue;
      }
      const payload = object(event.payload);
      if (event.type === "transcript.final") {
        if (!isTranscript(payload)) throw new Error("Повреждена реплика встречи");
        snapshot.lines.push(payload);
      } else if (event.type === "transcript.edited") {
        const index = snapshot.lines.findIndex(line => line.id === payload.lineId);
        if (index < 0 || typeof payload.editedAt !== "string") throw new Error("Повреждено исправление реплики");
        const corrected = correctTranscript(snapshot.lines[index], payload.text, payload.previousText, payload.editedAt);
        if (corrected !== snapshot.lines[index]) {
          snapshot.lines[index] = corrected;
          snapshot.results = invalidateTranscriptResults(snapshot.results, corrected.id);
          for (const item of snapshot.results.items) if (item.evidenceStale) handled.delete(item.id);
        }
      } else if (event.type === "note.edited") {
        if (typeof payload.text !== "string") throw new Error("Повреждена заметка встречи");
        snapshot.note = payload.text;
      } else if (event.type === "assistant.message") {
        if (!isMessage(payload)) throw new Error("Повреждено сообщение помощника");
        messages.set(payload.id, payload);
      } else if (event.type === "context.goal") {
        if (typeof payload.goal !== "string") throw new Error("Повреждена цель встречи");
        snapshot.goal = payload.goal;
      } else if (event.type === "results.edited") {
        const next = validateResults(payload, id, snapshot.lines);
        if (next.revision !== snapshot.results.revision + 1) throw new Error("Некорректная версия итогов встречи");
        // An unrelated edit keeps the mark. An edited or removed task needs a fresh review.
        if (handled.size) {
          const byId = new Map(next.items.map(item => [item.id, item]));
          for (const item of snapshot.results.items) {
            if (handled.has(item.id) && !isDeepStrictEqual(item, byId.get(item.id))) handled.delete(item.id);
          }
        }
        snapshot.results = next;
      } else if (event.type === "task.link") {
        const { itemId, peerProjectSeq, linked } = payload;
        const peer = taskRef(payload.peer);
        if (typeof itemId !== "string" || !UUID_PATTERN.test(itemId) || typeof linked !== "boolean" ||
            typeof peerProjectSeq !== "number" || !Number.isSafeInteger(peerProjectSeq) || peerProjectSeq < 1 ||
            peer.projectId === snapshot.meeting.projectId || id >= peer.sessionId) throw new Error("Некорректная связь задач");
        const key = itemId + ":" + peer.sessionId + ":" + peer.itemId;
        if (linked) links.set(key, { itemId, peer, peerProjectSeq });
        else links.delete(key);
      } else if (event.type === "recap.handled") {
        const item = snapshot.results.items.find(item => item.id === payload.itemId);
        if (!item || item.status !== "confirmed" || item.type === "decision" || item.evidenceStale ||
            payload.revision !== snapshot.results.revision || typeof payload.handled !== "boolean") throw new Error("Некорректная отметка в итогах встречи");
        if (payload.handled) handled.add(item.id);
        else handled.delete(item.id);
      } else if (event.type === "capture.paused" || event.type === "capture.resumed") {
        const reason = captureInterruptions.find(value => value === payload.reason);
        const atMs = payload.atMs;
        // Earlier journals and manual pauses have no interruption reason.
        if (!reason || typeof atMs !== "number" || !Number.isSafeInteger(atMs) || atMs < 0) continue;
        const last = snapshot.gaps?.at(-1);
        if (event.type === "capture.paused") (snapshot.gaps ??= []).push({ reason, startMs: atMs });
        else if (last && last.reason === reason && last.endMs === undefined) last.endMs = Math.max(last.startMs, atMs);
      } else if (event.type === "session.stopped") {
        if (typeof payload.endedAt !== "string" || !Number.isFinite(Date.parse(payload.endedAt))) throw new Error("Повреждено завершение встречи");
        snapshot.meeting.endedAt = payload.endedAt;
        snapshot.meeting.interrupted = false;
      }
    }
    snapshot.messages = [...messages.values()].map(message => message.state === "streaming" ? { ...message, state: "error" } : message);
    const title = (snapshot.goal || snapshot.note).trim().split(/\r?\n/)[0];
    if (title) snapshot.meeting.title = title.slice(0, 100);
    return { ...snapshot, handled, projectSeq, links: [...links.values()] };
  }
}
