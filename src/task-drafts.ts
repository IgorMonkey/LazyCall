import { lstat, open, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { sessionPath, UUID_PATTERN } from "./meeting-store";
import { CLIP_NAME, FRAME_NAME } from "./journal";
import { MAX_TASK_FRAMES, validatedFrameCrop, type SavedTaskDraft } from "./shared";

export const draftFiles = ["task-draft.json", "task-draft.json.tmp"];
const maximumBytes = 2_000_000;

function validate(input: unknown): SavedTaskDraft {
  const { title, body, revision, itemIds, note, attachments } = (input ?? {}) as SavedTaskDraft;
  if ([title, body, note].some(value => typeof value !== "string" || value.length > 100_000) ||
      !Number.isSafeInteger(revision) || revision < 0 || !Array.isArray(itemIds) || itemIds.length > 150 ||
      new Set(itemIds).size !== itemIds.length || itemIds.some(id => typeof id !== "string" || !UUID_PATTERN.test(id))) {
    throw new Error("Некорректный черновик задачи");
  }
  const draft: SavedTaskDraft = { title, body, revision, note, itemIds };
  if (attachments === undefined) return draft;
  if (!Array.isArray(attachments) || attachments.length > MAX_TASK_FRAMES) throw new Error("Проверьте вложения задачи");
  const seen = new Set<string>();
  // Store only journal IDs and normalized coordinates. Never downgrade an invalid crop to a full image.
  draft.attachments = Array.from(attachments, attachment => {
    const { id, crop } = attachment ?? {};
    if (typeof id !== "string" || seen.has(id) || !(FRAME_NAME.test(id) || (crop === undefined && CLIP_NAME.test(id)))) {
      throw new Error("Проверьте вложения задачи");
    }
    seen.add(id);
    return crop === undefined ? { id } : { id, crop: validatedFrameCrop(crop) };
  });
  return draft;
}

async function entry(file: string) {
  const stat = await lstat(file, { bigint: true }).catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
  if (stat && (!stat.isFile() || stat.nlink !== 1n || stat.size > maximumBytes)) throw new Error("Unexpected draft entry");
  return stat;
}

async function folder(root: string, id: string) {
  if (!(await lstat(root)).isDirectory()) throw new Error("Unexpected meeting root");
  return path.dirname(await sessionPath(root, id));
}

async function read(root: string, id: string) {
  const file = path.join(await folder(root, id), draftFiles[0]);
  const expected = await entry(file);
  if (!expected) return null;
  const handle = await open(file, "r");
  try {
    const stat = await handle.stat({ bigint: true });
    if (stat.dev !== expected.dev || stat.ino !== expected.ino || stat.nlink !== 1n || stat.size !== expected.size) throw new Error("Draft changed");
    const data = Buffer.alloc(Number(stat.size));
    for (let offset = 0; offset < data.length;) {
      const { bytesRead } = await handle.read(data, offset, data.length - offset, offset);
      if (!bytesRead) throw new Error("Incomplete draft");
      offset += bytesRead;
    }
    const stored = JSON.parse(data.toString("utf8"));
    if (stored?.sessionId !== id || stored.version !== 1) throw new Error("Unexpected draft");
    return validate(stored);
  } finally { await handle.close(); }
}

async function write(root: string, id: string, draft: SavedTaskDraft | null) {
  const dir = await folder(root, id);
  const [file, temp] = draftFiles.map(name => path.join(dir, name));
  const exists = await entry(file);
  if (await entry(temp)) await unlink(temp); // Interrupted write. Never follow a link.
  if (!draft) {
    if (exists) await unlink(file);
    return;
  }
  const handle = await open(temp, "wx", 0o600);
  try {
    await handle.writeFile(JSON.stringify({ version: 1, sessionId: id, ...draft }));
    await handle.datasync();
  } finally { await handle.close(); }
  await rename(temp, file);
}

/** One editor per window. Coalesce typing in the main process so closing can drain the last edit. */
export class TaskDraftStore {
  private tail = Promise.resolve();
  private lastId?: string;
  private next?: { id: string; draft: SavedTaskDraft | null; start: () => void };
  constructor(private readonly root: string) {}

  // The list needs a hint only. Validate the text and its sources on open.
  async exists(id: string) {
    try { return !!await entry(path.join(await folder(this.root, id), draftFiles[0])); }
    catch { return false; }
  }

  save(id: string, value: unknown) {
    let draft: SavedTaskDraft | null;
    try { draft = value === null ? null : validate(value); }
    catch (error) {
      this.lastId = id;
      this.tail = this.flush().then(() => { throw error; });
      return this.tail;
    }
    if (this.next?.id === id) {
      this.next.draft = draft;
      return this.tail;
    }
    this.next?.start();
    this.lastId = id;
    const previous = this.tail.catch(() => {});
    const wait = new Promise<void>(resolve => {
      const start = () => { clearTimeout(timer); this.next = undefined; resolve(); };
      const timer = setTimeout(start, 300);
      this.next = { id, draft, start };
    });
    const pending = this.next!;
    this.tail = Promise.all([previous, wait]).then(() => write(this.root, id, pending.draft));
    return this.tail;
  }

  flush() {
    this.next?.start();
    return this.tail;
  }

  async finish(id?: string) {
    try { await this.flush(); }
    catch (error) { if (id && id === this.lastId) throw error; }
  }

  async discardFailure(id: string) {
    const request = this.tail;
    try { await request; }
    catch { if (request === this.tail && this.lastId === id) this.tail = Promise.resolve(); }
  }

  async read(id: string) {
    await this.flush().catch(() => {});
    return read(this.root, id);
  }
}
