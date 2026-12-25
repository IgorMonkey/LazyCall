import { createHash } from "node:crypto";
import { lstat, open, realpath } from "node:fs/promises";
import path from "node:path";

export interface LinkedFolder { name: string; path: string; identity: string }

const digest = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");

/** Local evidence only. Never invoke Git, read remotes or follow a gitdir pointer. */
export async function inspectFolder(root: string): Promise<LinkedFolder> {
  if (typeof root !== "string" || !path.isAbsolute(root)) throw new Error("Выберите папку проекта через диалог приложения");
  const info = await lstat(root, { bigint: true });
  if (!info.isDirectory() || info.isSymbolicLink()) throw new Error("Папка проекта не должна быть ссылкой");
  const resolved = await realpath(root);
  const name = path.basename(resolved) || resolved;
  if (name.length > 200) throw new Error("Слишком длинное имя папки проекта");
  const key = (stat: typeof info) => `${stat.dev}:${stat.ino}:${stat.birthtimeNs}`;
  let gitKey = "";
  try {
    const git = await lstat(path.join(resolved, ".git"), { bigint: true });
    if (git.isSymbolicLink()) throw new Error("Папка Git не должна быть ссылкой");
    gitKey = key(git);
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
  return { name, path: resolved, identity: digest(key(info) + "/" + gitKey) };
}

/** Compare branch or detached HEAD without storing its name. null means unverifiable. */
export async function branchFingerprint(root: string): Promise<string | null> {
  const git = path.join(root, ".git");
  try {
    const directory = await lstat(git);
    if (!directory.isDirectory() || directory.isSymbolicLink() || path.relative(git, await realpath(git))) return null;
  } catch (error) { return (error as NodeJS.ErrnoException).code === "ENOENT" ? digest("no-git") : null; }
  try {
    const head = path.join(git, "HEAD");
    const entry = await lstat(head, { bigint: true });
    if (!entry.isFile() || entry.isSymbolicLink() || entry.size <= 0 || entry.size > 4096 || path.relative(head, await realpath(head))) return null;
    const handle = await open(head, "r");
    try {
      const current = await handle.stat({ bigint: true });
      if (current.ino !== entry.ino || current.dev !== entry.dev || current.size !== entry.size) return null;
      const bytes = Buffer.alloc(Number(entry.size) + 1);
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
      return bytesRead === Number(entry.size) ? digest(bytes.subarray(0, bytesRead)) : null;
    } finally { await handle.close(); }
  } catch { return null; }
}
