import { open, mkdir, type FileHandle } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { readJournal, sessionPath } from "./meeting-store";

export class Journal {
  private handle: FileHandle | null = null;
  private pending: Promise<void> = Promise.resolve();
  private seq = 0;
  private closing = false;
  private repair?: { validBytes: number; needsNewline: boolean; size: number };
  directory = "";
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
    });
    return this.pending;
  }
  async flush() { await this.pending; await this.handle?.datasync(); }
  async close() {
    this.closing = true;
    try { await this.pending; } finally {
      await this.handle?.close();
      this.handle = null;
      this.repair = undefined;
      this.pending = Promise.resolve();
    }
  }
}
