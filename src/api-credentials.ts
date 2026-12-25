import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { SafeStorage } from "electron";

type Protection = Pick<SafeStorage, "isAsyncEncryptionAvailable" | "encryptStringAsync" | "decryptStringAsync">;
const loopback = new Set(["127.0.0.1", "[::1]", "localhost"]);

export function validateEndpoint(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "";
  const invalid = new Error("Проверьте базовый адрес API");
  // Exclude userinfo, escapes, query strings, fragments and ambiguous path normalization.
  const parts = /^(https?):\/\/(\[[\da-f:]+\]|[a-z\d.-]+)(?::(\d{1,5}))?((?:\/[a-z\d._~-]+)*\/?)$/i.exec(raw);
  if (!parts || raw.length > 2048 || parts[4].split("/").some(part => part === "." || part === "..")) throw invalid;
  let url: URL;
  try { url = new URL(raw); } catch { throw invalid; }
  if (url.hostname !== parts[2].toLowerCase() || url.port === "0" ||
      (url.protocol === "http:" && !loopback.has(url.hostname))) throw invalid;
  return url.href.replace(/\/$/, "");
}

export function isLoopbackEndpoint(endpoint: string) {
  return loopback.has(new URL(validateEndpoint(endpoint)).hostname);
}

function validKey(key: unknown): key is string {
  return typeof key === "string" && /^[\x21-\x7e]{1,4096}$/.test(key);
}

// Main process only. No decrypted cache. Serialize changes so an unfinished save
// cannot resurrect a removed key or race the next turn's credential lookup.
export class ApiCredentials {
  private queue = Promise.resolve();
  private readonly users = new Map<string, Set<() => void>>();

  constructor(private readonly directory: string, private readonly protection: Protection) {}

  private scope(endpoint: string) {
    const id = "openai-compatible\n" + validateEndpoint(endpoint);
    const file = path.join(this.directory, "api-credentials", createHash("sha256").update(id).digest("hex"));
    return { id, file };
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const task = this.queue.then(operation).catch(() => { throw new Error("Защищённое хранилище ключей API недоступно"); });
    this.queue = task.then(() => {}, () => {});
    return task;
  }

  watch(endpoint: string, cancel: () => void) {
    const { id } = this.scope(endpoint);
    const users = this.users.get(id) ?? new Set();
    users.add(cancel);
    this.users.set(id, users);
    return () => {
      users.delete(cancel);
      if (!users.size) this.users.delete(id);
    };
  }

  async save<T = void>(endpoint: string, key: unknown, commit?: () => Promise<T>) {
    if (!validKey(key)) throw new Error("Проверьте ключ API");
    const { id, file } = this.scope(endpoint);
    this.users.get(id)?.forEach(cancel => cancel());
    return this.enqueue(async () => {
      if (!await this.protection.isAsyncEncryptionAvailable()) throw new Error();
      const encrypted = await this.protection.encryptStringAsync(JSON.stringify({ id, key }));
      await mkdir(path.dirname(file), { recursive: true });
      // Keep the previous ciphertext available until the settings commit succeeds.
      // All readers are behind the same queue, including the active adapter.
      const previous = commit ? await readFile(file).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
        return undefined;
      }) : undefined;
      const tmp = file + "." + randomUUID();
      try {
        await writeFile(tmp, encrypted, { flag: "wx", mode: 0o600 });
        await rename(tmp, file);
        try { return await commit?.(); }
        catch (cause) {
          if (previous) {
            await writeFile(tmp, previous, { flag: "wx", mode: 0o600 });
            await rename(tmp, file);
          } else await rm(file, { force: true });
          throw cause;
        }
      } finally { await rm(tmp, { force: true }); }
    });
  }

  async remove(endpoint: string) {
    const { id, file } = this.scope(endpoint);
    this.users.get(id)?.forEach(cancel => cancel());
    await this.enqueue(() => rm(file, { force: true }));
  }

  async configured(endpoint: string) {
    const { file } = this.scope(endpoint);
    return this.enqueue(async () => {
      try { return (await stat(file)).isFile(); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
        throw error;
      }
    });
  }

  async read(endpoint: string): Promise<string | undefined> {
    const { id, file } = this.scope(endpoint);
    return this.enqueue(async () => {
      let data: Buffer;
      try { data = await readFile(file); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
        throw error;
      }
      if (!await this.protection.isAsyncEncryptionAvailable()) throw new Error();
      const { result } = await this.protection.decryptStringAsync(data);
      const record = JSON.parse(result);
      // Check the binding inside the protected data even if files were moved.
      if (record?.id !== id || !validKey(record.key)) throw new Error();
      return record.key;
    });
  }
}
