import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { MeetingStore, UUID_PATTERN } from "./meeting-store";

// Keep a single ID outside the journals. Never enumerate or reopen the user's
// history during startup, or include project names in a cross-project prompt.
export class InterruptedMeeting {
  private readonly file: string;
  constructor(root: string, private store: MeetingStore) {
    this.file = path.join(root, "active-recording");
  }
  async mark(id: string) {
    if (!UUID_PATTERN.test(id)) throw new Error("Invalid meeting ID");
    const temp = this.file + ".tmp";
    await writeFile(temp, id, { flush: true });
    await rename(temp, this.file);
  }
  private async read() {
    try { return await readFile(this.file, "utf8"); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
  async clear(id: string) {
    if (await this.read() === id) await unlink(this.file);
  }
  async inspect() {
    const id = await this.read();
    if (!id) return null;
    try {
      const { meeting } = await this.store.load(id);
      return meeting.interrupted ? { id, startedAt: meeting.startedAt } : null;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw new Error("Could not read the interrupted meeting");
    }
  }
}
