import { open, mkdir, type FileHandle } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { readJournal, sessionPath } from "./meeting-store";
import { MAX_CLIP_MS, MAX_MEETING_CLIPS, MAX_MEETING_FRAMES, type MeetingFrame } from "./shared";

export function isBurstId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(value);
}

export const FRAME_NAME = /^frame-\d{4}\.jpg$/;
export const CLIP_NAME = /^clip-\d{4}\.webm$/;

export function journalFrame(type: string, payload: unknown): MeetingFrame | undefined {
  if (!payload || typeof payload !== "object") return;
  const { file, atMs, burst, clipMs, still } = payload as Record<string, unknown>;
  if (typeof file !== "string" || !file.startsWith("frames/") || typeof atMs !== "number" || !Number.isFinite(atMs) || atMs < 0) return;
  const id = file.slice("frames/".length);
  if (type === "frame.selected" && FRAME_NAME.test(id)) return { id, atMs, ...(still === true ? { still: true as const } : {}), ...(isBurstId(burst) ? { burst } : {}) };
  if (type === "clip.saved" && CLIP_NAME.test(id) && typeof clipMs === "number" && clipMs > 0 && clipMs <= MAX_CLIP_MS) {
    return { id, atMs, clipMs };
  }
}

export class Journal {
  private handle: FileHandle | null = null;
  private pending: Promise<void> = Promise.resolve();
  private seq = 0;
  private closing = false;
  private repair?: { validBytes: number; needsNewline: boolean; size: number };
  directory = "";
  // Only metadata for the open journal. Never accept a path from the renderer.
  private readonly frameIndex = new Map<string, MeetingFrame>();
  private clipCount = 0;
  get clips() { return this.clipCount; }
  get frames(): ReadonlyMap<string, MeetingFrame> { return this.frameIndex; }
  private indexFrame(type: string, payload: unknown) {
    if (type !== "frame.selected" && type !== "clip.saved") return;
    const frame = journalFrame(type, payload);
    if (!frame || this.frameIndex.has(frame.id)) return;
    if (frame.clipMs) {
      if (this.clipCount >= MAX_MEETING_CLIPS) return;
      this.clipCount++;
    } else if (this.frameIndex.size - this.clipCount >= MAX_MEETING_FRAMES) return;
    this.frameIndex.set(frame.id, frame);
  }
  async start(root: string): Promise<string> {
    await this.close();
    const id = randomUUID();
    this.directory = path.join(root, id);
    await mkdir(this.directory, { recursive: true });
    this.handle = await open(path.join(this.directory, "events.jsonl"), "ax");
    this.seq = 0;
    this.closing = false;
    return id;
  }
  async open(root: string, id: string): Promise<void> {
    await this.close();
    const file = await sessionPath(root, id);
    const recovered = await readJournal(file);
    const { size } = recovered;
    this.handle = await open(file, "a");
    // Reviewing a recovered meeting is read-only. Repair a torn final write
    // only if the user later saves a change, inside the ordered append queue.
    if (recovered.validBytes < size || recovered.needsNewline) {
      this.repair = { validBytes: recovered.validBytes, needsNewline: recovered.needsNewline, size };
    }
    this.directory = path.dirname(file);
    for (const event of recovered.events) this.indexFrame(event.type, event.payload);
    this.seq = recovered.events.at(-1)?.seq ?? 0;
    this.closing = false;
  }
  append(type: string, payload: unknown): Promise<void> {
    const handle = this.handle;
    if (!handle || this.closing) return Promise.reject(new Error("Журнал не открыт"));
    const row = JSON.stringify({
      schemaVersion: 1, eventId: randomUUID(), seq: ++this.seq,
      recordedAtUtc: new Date().toISOString(), type, payload
    }) + "\n";
    this.pending = this.pending.then(async () => {
      if (this.repair) {
        const current = await handle.stat({ bigint: true });
        if (current.size !== BigInt(this.repair.size)) throw new Error("Журнал изменён после открытия");
        if (this.repair.validBytes < this.repair.size) {
          // On Windows an append-only handle cannot truncate a torn row.
          const writable = await open(path.join(this.directory, "events.jsonl"), "r+");
          try {
            const target = await writable.stat({ bigint: true });
            if (target.dev !== current.dev || target.ino !== current.ino || target.size !== current.size) {
              throw new Error("Журнал изменён после открытия");
            }
            await writable.truncate(this.repair.validBytes);
          }
          finally { await writable.close(); }
        }
        if (this.repair.needsNewline) await handle.writeFile("\n");
        this.repair = undefined;
      }
      await handle.writeFile(row);
      await handle.datasync();
      this.indexFrame(type, payload);
    });
    return this.pending;
  }
  async flush() { await this.pending; await this.handle?.datasync(); }
  async close() {
    this.closing = true;
    try { await this.pending; } finally {
      await this.handle?.close();
      this.handle = null;
      this.frameIndex.clear();
      this.clipCount = 0;
      this.repair = undefined;
      this.pending = Promise.resolve();
    }
  }
}
