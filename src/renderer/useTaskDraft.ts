import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MeetingResults, ResultItem, SavedTaskDraft } from "../shared";
import type { useMeetingFrames } from "./useMeetingFrames";

type Status = "loading" | "idle" | "saving" | "saved" | "restored" | "saveFailed" | "loadFailed";
export interface TaskDraft {
  title: string;
  body: string;
  // Session-only baseline. Older saved drafts have no reliable edit history.
  generatedBody?: string;
  revision: number;
  itemIds: string[];
  source: string;
  selection: Map<string, string>;
  note: string;
}

export function makeDraft(title: string, body: string, revision: number, items: ResultItem[], note: string): TaskDraft {
  return { title, body, generatedBody: body, revision, itemIds: items.map(item => item.id), note, source: JSON.stringify([items, note]),
    selection: new Map(items.map(item => [item.id, JSON.stringify(item)])) };
}

function restore(value: SavedTaskDraft, results: MeetingResults) {
  const items = value.itemIds.flatMap(id => results.items.find(item => item.id === id && item.status === "confirmed" && !item.evidenceStale) ?? []);
  const task = makeDraft(value.title, value.body, value.revision, items, value.note);
  // Treat restored text as user-authored. Never silently regenerate it from a newer journal.
  delete task.generatedBody;
  if (value.itemIds.length && (value.revision !== results.revision || value.itemIds.length !== items.length)) {
    // Keep the text accessible without silently approving changed evidence.
    task.selection.clear();
    task.itemIds = value.itemIds;
    task.source = "";
  }
  return task;
}

/** The owner is keyed by meeting. No draft text goes to global storage or the assistant. */
export function useTaskDraft(results: MeetingResults, select: (items: Map<string, string>) => void, includeNote: (value: string) => void,
  { attachments, restoreAttachments }: Pick<ReturnType<typeof useMeetingFrames>, "attachments" | "restoreAttachments">) {
  const [draft, setDraft] = useState<TaskDraft>();
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);
  const [undo, setUndo] = useState<{ task: TaskDraft; persisted: boolean }>();
  const pending = useRef<Promise<boolean>>(null);
  const stored = useRef(false);
  const savedAttachments = useRef("[]");
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const sessionId = results.sessionId;
  useEffect(() => {
    let active = true;
    if (!sessionId) { setStatus("idle"); return; }
    setStatus("loading");
    void window.callme.readTaskDraft(sessionId).then(value => {
      if (!active) return;
      if (value) {
        const task = restore(value, results);
        stored.current = true;
        savedAttachments.current = JSON.stringify(value.attachments ?? []);
        if (value.attachments?.length && restoreAttachments(value.attachments)) setUnavailable(value.unavailable ?? []);
        select(task.selection);
        includeNote(task.note);
        setDraft(task);
      }
      setStatus(value ? "restored" : "idle");
    }).catch(() => { if (active) setStatus("loadFailed"); });
    return () => { active = false; };
  }, [sessionId, attempt, restoreAttachments]);

  function persist(task?: TaskDraft) {
    const value = task ? { title: task.title, body: task.body, revision: task.revision,
      itemIds: task.itemIds, note: task.note, ...(attachments.length ? { attachments } : {}) } : null;
    savedAttachments.current = JSON.stringify(attachments);
    setStatus("saving");
    stored.current = !!task;
    const request = window.callme.saveTaskDraft(sessionId, value).then(() => true, () => false);
    pending.current = request;
    void request.then(ok => {
      if (request === pending.current) setStatus(ok ? value ? "saved" : "idle" : "saveFailed");
    });
  }

  // The viewer also edits attachments outside the task editor. Persist those changes
  // before navigation, but never rewrite a draft just because it has been restored.
  useLayoutEffect(() => {
    if (!draft || savedAttachments.current === JSON.stringify(attachments)) return;
    if (unavailable.length) setUnavailable(unavailable.filter(id => attachments.some(item => item.id === id)));
    persist(draft);
  }, [draft, attachments]);

  function replace(next: TaskDraft) {
    if (draft && stored.current) {
      setUndo({ task: draft, persisted: true });
    }
    // Keep an explicitly prepared task even if the user never edits it.
    // An untouched blank editor should not create a history entry.
    if (stored.current || next.body.trim() || attachments.length) persist(next);
    setDraft(next);
  }

  function edit(next: TaskDraft) {
    if (draft && !undo) setUndo({ task: draft, persisted: stored.current });
    setDraft(next);
    persist(next);
  }

  function revert() {
    if (!undo) return;
    select(undo.task.selection);
    includeNote(undo.task.note);
    setDraft(undo.task);
    persist(undo.persisted || attachments.length ? undo.task : undefined);
    setUndo(undefined);
  }

  async function settled() {
    while (pending.current) {
      const request = pending.current;
      const ok = await request;
      if (request === pending.current) return ok;
    }
    return true;
  }
  async function recheck() {
    setChecking(true);
    try {
      if (!await settled()) return;
      const value = await window.callme.readTaskDraft(sessionId);
      if (value && JSON.stringify(value.attachments ?? []) === savedAttachments.current) {
        setUnavailable(value.unavailable ?? []);
      }
    } catch { /* Keep unavailable files blocked until they can be checked. */ }
    finally { setChecking(false); }
  }
  return { draft, status, unavailable, checking, recheck, replace, edit, settled, revert: undo ? revert : undefined,
    retry: () => !draft || status === "loadFailed" ? setAttempt(old => old + 1) : persist(stored.current ? draft : undefined) };
}
