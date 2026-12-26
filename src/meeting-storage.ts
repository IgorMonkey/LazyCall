import { lstat, open, opendir, readdir, rmdir, unlink } from "node:fs/promises";
import path from "node:path";
import { readJournal, sessionPath, UUID_PATTERN } from "./meeting-store";
import type { MeetingDeletion, MeetingStorageUsage } from "./shared";
import type { Journal } from "./journal";

async function inspect(location: string, directory: boolean) {
  const stat = await lstat(location, { bigint: true });
  if (directory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1n) throw new Error("Unexpected meeting entry");
  return { location, device: stat.dev, inode: stat.ino, size: Number(stat.size), modified: stat.mtimeNs, directory };
}
type Entry = Awaited<ReturnType<typeof inspect>>;

async function verify(entry: Entry) {
  const current = await inspect(entry.location, entry.directory);
  if (current.device !== entry.device || current.inode !== entry.inode ||
      (!entry.directory && (entry.modified !== current.modified || entry.size !== current.size))) {
    throw new Error("Meeting data changed");
  }
}

// Bound each read even if the file grows. Check the opened handle and parent
// identities before returning anything to preview or task export.
export async function readMeetingFrame(journal: Journal, id: string) {
  const frame = journal.frames.get(id);
  if (!frame) throw new Error("Кадр отсутствует в журнале");
  const root = await inspect(path.dirname(journal.directory), true);
  const session = await inspect(journal.directory, true);
  const folder = await inspect(path.join(session.location, "frames"), true);
  const entry = await inspect(path.join(folder.location, frame.id), false);
  if (entry.size < 5 || entry.size > 1_500_000) throw new Error("Некорректный размер кадра");
  const handle = await open(entry.location, "r");
  try {
    const current = await handle.stat({ bigint: true });
    if (current.dev !== entry.device || current.ino !== entry.inode || current.nlink !== 1n || !current.isFile()) {
      throw new Error("Файл кадра изменён");
    }
    const bytes = Buffer.alloc(entry.size);
    for (let offset = 0; offset < bytes.length;) {
      const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) throw new Error("Файл кадра обрезан");
      offset += bytesRead;
    }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) {
      throw new Error("Файл кадра повреждён");
    }
    await verify(root); await verify(session); await verify(folder); await verify(entry);
    if (journal.frames.get(id) !== frame) throw new Error("Встреча изменилась");
    return { atMs: frame.atMs, bytes };
  } finally { await handle.close(); }
}

// Only enumerate the two levels owned by the recorder. Never follow links or
// construct a deletion path from a journal payload.
async function inventory(root: string, id: string) {
  const journal = await inspect(await sessionPath(root, id), false);
  const session = await inspect(path.dirname(journal.location), true);
  const names = await readdir(session.location);
  if (names.some(name => name !== "events.jsonl" && name !== "frames")) throw new Error("Unexpected meeting files");
  const frames = names.includes("frames") ? await inspect(path.join(session.location, "frames"), true) : null;
  const files: Entry[] = [];
  if (frames) {
    for await (const file of await opendir(frames.location)) {
      if (!/^frame-\d{4}\.jpg$/.test(file.name)) throw new Error("Unexpected frame");
      files.push(await inspect(path.join(frames.location, file.name), false));
    }
  }
  return { journal, session, frames, files };
}

// No transcript decoding. Iterate asynchronously and bound outstanding I/O
// independently of the number of sessions and frames.
export async function meetingStorage(root: string): Promise<MeetingStorageUsage> {
  const usage = { journalBytes: 0, frameBytes: 0, skipped: 0 };
  try { await inspect(root, true); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return usage;
    throw error;
  }
  for await (const entry of await opendir(root)) {
    if (!UUID_PATTERN.test(entry.name)) continue;
    try {
      const { journal, files } = await inventory(root, entry.name);
      usage.journalBytes += journal.size;
      for (const file of files) usage.frameBytes += file.size;
    } catch { usage.skipped++; }
  }
  return usage;
}

export async function deleteMeeting(root: string, id: unknown, openId: string | undefined): Promise<MeetingDeletion> {
  if (typeof id !== "string" || !UUID_PATTERN.test(id)) return "unsafe";
  if (id.toLowerCase() === openId?.toLowerCase()) return "busy";
  let changed = false;
  try {
    const storage = await inspect(root, true);
    const { session, journal, frames, files } = await inventory(root, id);
    const { events } = await readJournal(journal.location);
    const first = events[0];
    if (first?.type !== "session.started" || (first.payload as { id?: string })?.id !== id) return "unsafe";
    const selected = new Set(events.filter(event => event.type === "frame.selected").map(event => (event.payload as { file?: string })?.file));
    if (files.some(file => !selected.has("frames/" + path.basename(file.location)))) return "unsafe";

    // Validate the entire layout before the first unlink. Check identities
    // again as we go. Keep the journal available for retry until frames are gone.
    const checkSession = async () => { await verify(storage); await verify(session); await verify(journal); };
    if (frames) {
      for (const file of files) {
        await checkSession();
        await verify(frames);
        await verify(file);
        await unlink(file.location);
        changed = true;
      }
      await checkSession();
      await verify(frames);
      await rmdir(frames.location);
      changed = true;
    }
    await checkSession();
    await unlink(journal.location);
    changed = true;
    await verify(storage);
    await verify(session);
    await rmdir(session.location);
    return "deleted";
  } catch { return changed ? "partial" : "unsafe"; }
}
