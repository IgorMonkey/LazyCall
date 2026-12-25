import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, open, rename, statfs, unlink, type FileHandle } from "node:fs/promises";
import path from "node:path";
import type { SpeechModelStatus } from "./shared";

const filename = "ggml-base-q5_1.bin";
const source = "https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/" + filename;
const base = { size: 59_707_625, sha256: "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898" };
const hosts = new Set(["huggingface.co", "us.aws.cdn.hf.co", "cas-bridge.xethub.hf.co", "cdn-lfs.hf.co"]);

class IntegrityError extends Error {}

function failure(error: unknown): NonNullable<SpeechModelStatus["error"]> {
  if (error instanceof IntegrityError) return "integrity";
  const code = (error as NodeJS.ErrnoException)?.code;
  if (code === "ENOSPC" || code === "EDQUOT") return "space";
  if (error instanceof TypeError || error instanceof DOMException || !code ||
    ["ENETUNREACH", "ENOTFOUND", "ECONNRESET", "ECONNREFUSED", "ETIMEDOUT"].includes(code)) return "network";
  return "storage";
}

// Each redirect is a new anonymous request. Never pass a signed URL or a
// filesystem error to the renderer or include either in the support report.
async function modelResponse(signal: AbortSignal) {
  let url = new URL(source);
  for (let hop = 0; hop <= 4; hop++) {
    if (url.protocol !== "https:" || url.port || url.username || url.password || !hosts.has(url.hostname)) break;
    const response = await fetch(url, { signal, credentials: "omit", redirect: "manual", referrerPolicy: "no-referrer" });
    if (response.status === 200 && response.body) return response;
    await response.body?.cancel();
    const location = response.headers.get("location");
    if (!location || ![301, 302, 303, 307, 308].includes(response.status)) break;
    url = new URL(location, url);
  }
  throw new Error("Model unavailable");
}

function metadata(file: string) {
  return lstat(file).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
}

async function fileInfo(file: string) {
  const info = await metadata(file);
  if (info && (!info.isFile() || info.nlink !== 1)) throw new Error("Unexpected model entry");
  return info;
}

// Only the optional model lives here. The caller owns the meeting and
// active-model locks. No renderer-provided file path is accepted.
export class SpeechModels {
  private readonly file: string;
  private readonly partial: string;
  private value: SpeechModelStatus;
  private inspecting?: Promise<SpeechModelStatus>;
  private transfer?: AbortController;
  private removing = false;

  constructor(private readonly root: string, private readonly expected: Readonly<typeof base> = base) {
    this.file = path.join(root, filename);
    this.partial = this.file + ".partial";
    this.value = this.snapshot("missing");
  }

  private snapshot(state: SpeechModelStatus["state"], error?: SpeechModelStatus["error"]): SpeechModelStatus {
    return { state, size: this.expected.size, received: state === "installed" ? this.expected.size : 0, ...(error && { error }) };
  }

  status(): SpeechModelStatus { return { ...this.value }; }

  private async matches(file: string) {
    if ((await fileInfo(file))?.size !== this.expected.size) return false;
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    return hash.digest("hex") === this.expected.sha256;
  }

  private async directory() {
    const info = await metadata(this.root);
    if (info && !info.isDirectory()) throw new Error("Unexpected model directory");
    return !!info;
  }

  private async discardPartial() {
    if (await fileInfo(this.partial)) await unlink(this.partial);
  }

  private async readStatus(): Promise<SpeechModelStatus> {
    try {
      if (!(await this.directory())) return this.snapshot("missing");
      // The app owns the profile's single-instance lock. A partial left by
      // an interrupted run is discarded. A retry always starts from byte zero.
      await this.discardPartial();
      if (!(await fileInfo(this.file))) return this.snapshot("missing");
      return await this.matches(this.file) ? this.snapshot("installed") : this.snapshot("invalid", "integrity");
    } catch { return this.snapshot("error", "storage"); }
  }

  async inspect(): Promise<SpeechModelStatus> {
    if (this.transfer || this.removing) return this.status();
    this.inspecting ??= this.readStatus().then(value => {
      if (!this.transfer && !this.removing) this.value = value;
      return value;
    }).finally(() => { this.inspecting = undefined; });
    await this.inspecting;
    return this.status();
  }

  async verifiedPath(): Promise<string> {
    const status = await this.inspect();
    if (this.transfer || this.removing || status.state !== "installed") throw new Error("Speech model unavailable");
    return this.file;
  }

  cancel(): void { this.transfer?.abort(); }

  private async receive(file: FileHandle, signal: AbortSignal) {
    const response = await modelResponse(signal);
    const length = response.headers.get("content-length");
    const reader = response.body!.getReader();
    try {
      if (length !== null && Number(length) !== this.expected.size) throw new IntegrityError();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        signal.throwIfAborted();
        if (this.value.received + value.byteLength > this.expected.size) throw new IntegrityError();
        await file.writeFile(value);
        this.value.received += value.byteLength;
      }
      await file.sync();
    } finally { await reader.cancel().catch(() => {}); }
  }

  private async install(signal: AbortSignal) {
    signal.throwIfAborted();
    await mkdir(this.root, { recursive: true });
    await this.directory();
    const disk = await statfs(this.root);
    if (disk.bavail * disk.bsize < this.expected.size) return this.snapshot("error", "space");
    const file = await open(this.partial, "wx", 0o600);
    try {
      try { await this.receive(file, signal); }
      finally { await file.close(); }
      if (!await this.matches(this.partial)) throw new IntegrityError();
      signal.throwIfAborted();
      await rename(this.partial, this.file);
      return this.snapshot("installed");
    } finally { await this.discardPartial(); }
  }

  async download(): Promise<void> {
    if (this.transfer || this.removing) throw new Error("Speech model busy");
    const controller = this.transfer = new AbortController();
    this.value = this.snapshot("downloading");
    try {
      const previous = await (this.inspecting ?? this.readStatus());
      if (previous.state === "installed" || previous.state === "error") { this.value = previous; return; }
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15 * 60_000)]);
      try { this.value = await this.install(signal); }
      catch (error) { this.value = controller.signal.aborted ? previous : this.snapshot("error", failure(error)); }
    } finally { this.transfer = undefined; }
  }

  async remove(): Promise<void> {
    if (this.transfer || this.removing) throw new Error("Speech model busy");
    this.removing = true;
    try {
      await this.inspecting;
      if (await this.directory()) {
        await this.discardPartial();
        if (await fileInfo(this.file)) await unlink(this.file);
      }
      this.value = this.snapshot("missing");
    } catch { this.value = this.snapshot("error", "storage"); }
    finally { this.removing = false; }
  }
}
