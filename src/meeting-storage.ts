import { lstat, mkdir, open, opendir, readdir, rmdir, unlink } from "node:fs/promises";
import path from "node:path";
import { readJournal, sessionPath, UUID_PATTERN } from "./meeting-store";
import { MAX_CLIP_BYTES, MAX_CLIP_MS, MAX_MEETING_CLIPS, type MeetingFrame, type MeetingDeletion, type MeetingStorageUsage } from "./shared";
import { CLIP_NAME, FRAME_NAME, journalFrame, type Journal } from "./journal";
import { draftFiles } from "./task-drafts";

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

// Only accept the short, single-track VP8 WebM layout produced by our recorder.
// Chromium can also place a Tracks reference in a SeekHead before the actual
// Tracks element. Inspect the latter in the bounded header before the first cluster.
function silentClip(bytes: Buffer) {
  const header = bytes.subarray(0, 4096);
  const cluster = header.indexOf(Buffer.from("1f43b67501", "hex"));
  if (cluster < 0 || !header.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex")) ||
      !header.subarray(0, 40).includes(Buffer.from("4282847765626d", "hex"))) return false;
  const tracks = header.lastIndexOf(Buffer.from("1654ae6b", "hex"), cluster);
  if (tracks < 0) return false;
  // Our one VP8 TrackEntry and its parent both fit a one-byte EBML size.
  const size = header[tracks + 4] - 128;
  const end = tracks + 5 + size;
  if (size < 3 || end > cluster || header[tracks + 5] !== 0xae || header[tracks + 6] !== 128 + size - 2) return false;
  const track = header.subarray(tracks + 7, end);
  return track.includes(Buffer.from("838101", "hex")) && track.includes(Buffer.from("8685565f565038", "hex"));
}

export async function saveMeetingClip(journal: Journal, atMs: number, clipMs: number, data: Uint8Array) {
  if (!Number.isFinite(atMs) || atMs < 0 || !Number.isFinite(clipMs) || clipMs <= 0 || clipMs > MAX_CLIP_MS ||
      !(data instanceof Uint8Array) || data.byteLength > MAX_CLIP_BYTES || journal.clips >= MAX_MEETING_CLIPS) {
    throw new Error("Проверьте размер и длительность клипа");
  }
  const bytes = Buffer.from(data);
  if (!silentClip(bytes)) throw new Error("Нужен клип WebM без звука");
  const id = "clip-" + String(journal.clips + 1).padStart(4, "0") + ".webm";
  return writeMedia(journal, { id, atMs, clipMs }, bytes);
}

export function saveMeetingStill(journal: Journal, id: string, atMs: number, bytes: Buffer) {
  if (!FRAME_NAME.test(id) || !Number.isFinite(atMs) || atMs < 0 || bytes.length > 1_500_000) throw new Error("Проверьте размер и время снимка");
  return writeMedia(journal, { id, atMs, still: true }, bytes);
}

async function writeMedia(journal: Journal, frame: MeetingFrame, bytes: Buffer) {
  const { id, atMs, clipMs, still } = frame;
  const root = await inspect(path.dirname(journal.directory), true);
  const session = await inspect(journal.directory, true);
  const folder = path.join(session.location, "frames");
  await mkdir(folder, { recursive: true });
  const parent = await inspect(folder, true);
  const file = path.join(folder, id);
  const handle = await open(file, "wx", 0o600);
  let identity: { dev: bigint; ino: bigint } | undefined;
  try {
    try {
      identity = await handle.stat({ bigint: true });
      await verify(root); await verify(session); await verify(parent);
      await handle.writeFile(bytes);
      await handle.datasync();
    } finally { await handle.close(); }
    await journal.append(clipMs ? "clip.saved" : "frame.selected", { file: "frames/" + id, atMs, clipMs, still });
    return frame;
  } catch (error) {
    // A partially written clip must not make the meeting undeletable.
    try {
      await verify(root); await verify(session); await verify(parent);
      const current = await inspect(file, false);
      if (identity && current.device === identity.dev && current.inode === identity.ino) await unlink(file);
    } catch { /* Leave changed entries untouched. */ }
    throw error;
  }
}

async function inspectMeetingFrame(journal: Journal, id: string) {
  const frame = journal.frames.get(id);
  if (!frame) throw new Error("Кадр отсутствует в журнале");
  const root = await inspect(path.dirname(journal.directory), true);
  const session = await inspect(journal.directory, true);
  const folder = await inspect(path.join(session.location, "frames"), true);
  const entry = await inspect(path.join(folder.location, frame.id), false);
  if (entry.size < 5 || entry.size > (frame.clipMs ? MAX_CLIP_BYTES : 1_500_000)) throw new Error("Некорректный размер кадра");
  return { frame, root, session, folder, entry };
}

// Give the editor an early warning without loading all the videos into memory.
export async function unavailableAttachments(journal: Journal, attachments: readonly { id: string }[]) {
  const missing = await Promise.all(attachments.map(async ({ id }) => {
    try { await inspectMeetingFrame(journal, id); return []; }
    catch { return [id]; }
  }));
  return missing.flat();
}

// Bound each read even if the file grows. Check the opened handle and parent
// identities before returning anything to preview or task export.
export async function readMeetingFrame(journal: Journal, id: string) {
  const { frame, root, session, folder, entry } = await inspectMeetingFrame(journal, id);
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
    if (frame.clipMs ? !silentClip(bytes) :
      bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) {
      throw new Error("Файл кадра повреждён");
    }
    await verify(root); await verify(session); await verify(folder); await verify(entry);
    if (journal.frames.get(id) !== frame) throw new Error("Встреча изменилась");
    return { atMs: frame.atMs, bytes, ...(frame.clipMs ? { clipMs: frame.clipMs } : {}) };
  } finally { await handle.close(); }
}

// Only enumerate the two levels owned by the recorder. Never follow links or
// construct a deletion path from a journal payload.
async function inventory(root: string, id: string) {
  const journal = await inspect(await sessionPath(root, id), false);
  const session = await inspect(path.dirname(journal.location), true);
  const names = await readdir(session.location);
  if (names.some(name => name !== "events.jsonl" && name !== "frames" && !draftFiles.includes(name))) throw new Error("Unexpected meeting files");
  const drafts = await Promise.all(names.filter(name => draftFiles.includes(name)).map(name => inspect(path.join(session.location, name), false)));
  const frames = names.includes("frames") ? await inspect(path.join(session.location, "frames"), true) : null;
  const files: Entry[] = [];
  if (frames) {
    for await (const file of await opendir(frames.location)) {
      if (!FRAME_NAME.test(file.name) && !CLIP_NAME.test(file.name)) throw new Error("Unexpected frame");
      files.push(await inspect(path.join(frames.location, file.name), false));
    }
  }
  return { journal, session, frames, files, drafts };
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
      const { journal, files, drafts } = await inventory(root, entry.name);
      usage.journalBytes += journal.size + drafts.reduce((sum, entry) => sum + entry.size, 0);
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
    const { session, journal, frames, files, drafts } = await inventory(root, id);
    const { events } = await readJournal(journal.location);
    const first = events[0];
    if (first?.type !== "session.started" || (first.payload as { id?: string })?.id !== id) return "unsafe";
    const selected = new Set<string>();
    for (const event of events) {
      const frame = journalFrame(event.type, event.payload);
      if (frame) selected.add(frame.id);
    }
    if (files.some(file => !selected.has(path.basename(file.location)))) return "unsafe";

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
    for (const draft of drafts) {
      await checkSession();
      await verify(draft);
      await unlink(draft.location);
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
