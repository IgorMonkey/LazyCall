import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, open, readFile, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { validContextRelativePath, type ProjectContextStore } from "./context-store";
import { branchFingerprint, inspectFolder, type LinkedFolder } from "./repository-identity";
import { RepositoryReader } from "./repository-reader";
import type { Project, ProjectKnowledge } from "./shared";

const FINGERPRINT = /^[0-9a-f]{64}$/;
const MAX_BRIEF = 20_000;
const MAX_FILES = 16;

interface StoredFolder { name: string; path: string; identity?: string }
export interface OverviewSources { head: string | null; hashes: string[] }
interface StoredBrief { text: string; generatedAt: string; fingerprint: string; files: string[]; repositoryFiles?: string[]; sources?: OverviewSources }
interface StoredKnowledge { version: 1; folder: StoredFolder | null; brief: StoredBrief | null }

function empty(): StoredKnowledge { return { version: 1, folder: null, brief: null }; }
function fingerprint(value: unknown): value is string { return typeof value === "string" && FINGERPRINT.test(value); }
function validFolder(value: unknown): value is StoredFolder {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const folder = value as Partial<StoredFolder>;
  return typeof folder.name === "string" && folder.name.length > 0 && folder.name.length <= 200 && typeof folder.path === "string" && path.isAbsolute(folder.path) && (folder.identity === undefined || fingerprint(folder.identity));
}
function validBrief(value: unknown): value is StoredBrief {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const brief = value as Partial<StoredBrief>;
  const sources = brief.sources;
  if (sources !== undefined && (!sources || !(sources.head === null || fingerprint(sources.head)) || !Array.isArray(sources.hashes) || sources.hashes.length !== brief.repositoryFiles?.length || !sources.hashes.every(fingerprint))) return false;
  if (brief.repositoryFiles !== undefined && (!Array.isArray(brief.repositoryFiles) || brief.repositoryFiles.length > MAX_FILES || !brief.repositoryFiles.every(validContextRelativePath) || new Set(brief.repositoryFiles).size !== brief.repositoryFiles.length)) return false;
  return typeof brief.text === "string" && brief.text.length <= MAX_BRIEF && typeof brief.generatedAt === "string" && Number.isFinite(Date.parse(brief.generatedAt)) && fingerprint(brief.fingerprint) && Array.isArray(brief.files) && brief.files.length <= MAX_FILES && brief.files.every(validContextRelativePath) && new Set(brief.files).size === brief.files.length;
}
function validateText(value: unknown): string {
  if (typeof value !== "string" || value.length > MAX_BRIEF) throw new Error("Краткое описание проекта: максимум 20 000 символов");
  return value;
}
function validateFiles(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > MAX_FILES || value.some(file => !validContextRelativePath(file)) || new Set(value).size !== value.length) throw new Error(`Можно указать до ${MAX_FILES} относительных файлов проекта`);
  return [...value];
}

/** Stable fingerprint for a complete owned context export, independent of Windows line endings. */
export function fingerprintContext(contextExport: string): string {
  if (typeof contextExport !== "string") throw new Error("Некорректный контекст проекта");
  const canonical = contextExport.normalize("NFC").replace(/\r\n?/g, "\n");
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}
export function projectFingerprint(project: Project | null, materials: string) {
  return fingerprintContext(JSON.stringify({ name: project?.name, description: project?.description }) + "\n" + materials);
}

/** Persists only local folder selection and a bounded generated brief; source contents are never copied here. */
export class ProjectKnowledgeStore {
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private readonly root: string) {}

  private mutate<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.pending.then(operation);
    this.pending = result.catch(() => {});
    return result;
  }
  private async directory(create = false): Promise<string | null> {
    try {
      const info = await lstat(this.root);
      if (!info.isDirectory() || info.isSymbolicLink()) throw new Error("Ссылка вместо папки знаний проекта");
      return this.root;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      if (!create) return null;
    }
    await mkdir(this.root, { recursive: true });
    const info = await lstat(this.root);
    if (!info.isDirectory() || info.isSymbolicLink()) throw new Error("Ссылка вместо папки знаний проекта");
    return this.root;
  }
  private async metadata(directory: string): Promise<string | null> {
    const file = path.join(directory, "knowledge.json");
    try {
      if ((await lstat(file)).isSymbolicLink()) throw new Error("Ссылка вместо данных проекта");
      return file;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
  private async read(): Promise<StoredKnowledge> {
    const directory = await this.directory();
    if (!directory) return empty();
    const file = await this.metadata(directory);
    if (!file) return empty();
    let value: unknown;
    try { value = JSON.parse(await readFile(file, "utf8")); }
    catch (error) { if (error instanceof SyntaxError) throw new Error("Повреждены знания проекта"); throw error; }
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Повреждены знания проекта");
    const stored = value as Partial<StoredKnowledge>;
    if (stored.version !== 1 || (stored.folder !== null && !validFolder(stored.folder)) || (stored.brief !== null && !validBrief(stored.brief))) throw new Error("Повреждены знания проекта");
    return { version: 1, folder: stored.folder ?? null, brief: stored.brief ?? null };
  }
  private async write(value: StoredKnowledge): Promise<void> {
    const directory = await this.directory(true);
    if (!directory) throw new Error("Не удалось создать папку знаний проекта");
    const target = path.join(directory, "knowledge.json");
    await this.metadata(directory);
    const temporary = path.join(directory, `.knowledge-${randomUUID()}.tmp`);
    const handle = await open(temporary, "wx", 0o600);
    try { await handle.writeFile(JSON.stringify(value, null, 2) + "\n"); await handle.datasync(); }
    finally { await handle.close(); }
    try { await rename(temporary, target); }
    catch (error) { await unlink(temporary).catch(() => {}); throw error; }
  }
  async storedFolder(): Promise<StoredFolder | null> {
    await this.pending;
    return (await this.read()).folder;
  }
  async verifiedFolder(): Promise<LinkedFolder | null> {
    const stored = await this.storedFolder();
    if (!stored) return null;
    const current = await inspectFolder(stored.path).catch(() => null);
    if (!current || stored.identity !== current.identity || stored.path !== current.path) throw new Error("Папка недоступна. Выберите её заново.");
    return current;
  }
  private async present(value: StoredKnowledge, currentFingerprint?: string, copies?: Map<string, string>, paused = false): Promise<ProjectKnowledge> {
    if (currentFingerprint !== undefined && !fingerprint(currentFingerprint)) throw new Error("Некорректный отпечаток контекста проекта");
    let folder: ProjectKnowledge["folder"] = null;
    const saved = value.brief;
    const sources = saved?.sources;
    let stale = currentFingerprint !== undefined && saved?.fingerprint !== currentFingerprint;
    if (value.folder) {
      const { name, path, identity } = value.folder;
      const current = paused ? null : await inspectFolder(path).catch(() => null);
      const available = !!current && current.path === path && current.identity === identity;
      folder = { name, path, available, ...(paused ? { paused } : {}), ...(current && !available ? { needsConfirmation: true } : {}) };
      if (!available) stale = true;
      if (available) {
        const reader = new RepositoryReader(path, undefined, identity);
        const hashes = new Map<string, string | null>();
        const matches = async (relative: string, expected: string) => {
          if (!hashes.has(relative)) hashes.set(relative, await reader.fingerprint(relative).catch(() => null));
          return hashes.get(relative) === expected;
        };
        for (const [relative, expected] of copies ?? []) {
          if (!await matches(relative, expected)) { folder.copiesStale = true; stale = true; break; }
        }
        if (saved?.repositoryFiles && !stale) {
          if (!sources?.head || sources.head !== await branchFingerprint(path)) stale = true;
          else for (const [i, file] of saved.repositoryFiles.entries()) {
            if (!await matches(file, sources.hashes[i])) { stale = true; break; }
          }
        }
      }
    } else if (saved?.repositoryFiles?.length || copies?.size) stale = true;
    const brief = value.brief ? { ...value.brief, stale } : null;
    if (brief) delete brief.sources;
    return { folder, brief };
  }

  async load(currentFingerprint?: string, copies?: Map<string, string>, paused = false): Promise<ProjectKnowledge> {
    await this.pending;
    return this.present(await this.read(), currentFingerprint, copies, paused);
  }
  async loadForProject(project: Project | null, context: ProjectContextStore, paused = false): Promise<ProjectKnowledge> {
    if (paused) return this.load(undefined, undefined, true);
    const copies = await context.folderFingerprints();
    const knowledge = await this.load(undefined, copies);
    if (knowledge.folder && (!knowledge.folder.available || knowledge.folder.copiesStale)) return knowledge;
    if (!knowledge.brief && !copies.size) return knowledge;
    // A missing managed folder copy should not block unrelated manual documents.
    const materials = await context.exportText(false).catch(error => {
      if (!copies.size) throw error;
      return null;
    });
    if (materials === null && knowledge.folder) knowledge.folder.copiesStale = true;
    if (knowledge.brief && (materials === null || knowledge.brief.fingerprint !== projectFingerprint(project, materials))) knowledge.brief.stale = true;
    return knowledge;
  }
  bindFolder(root: string, expectedIdentity?: string): Promise<ProjectKnowledge> {
    return this.mutate(async () => {
      const selected = await inspectFolder(root);
      if (expectedIdentity && selected.identity !== expectedIdentity) throw new Error("Папка изменилась. Выберите её заново.");
      const value = await this.read();
      if (value.folder?.path !== selected.path || value.folder.identity !== selected.identity) value.brief = null;
      value.folder = selected;
      await this.write(value);
      return this.present(value);
    });
  }
  unbindFolder(): Promise<ProjectKnowledge> {
    return this.mutate(async () => {
      const value = await this.read();
      value.folder = null; value.brief = null;
      await this.write(value);
      return this.present(value);
    });
  }
  async folderPath(): Promise<string | null> {
    return (await this.verifiedFolder())?.path ?? null;
  }
  saveBrief(text: string, contextFingerprint: string, files: string[], repositoryFiles?: string[], sources?: OverviewSources): Promise<ProjectKnowledge> {
    return this.mutate(async () => {
      const value = await this.read();
      if (!fingerprint(contextFingerprint)) throw new Error("Некорректный отпечаток контекста проекта");
      value.brief = { text: validateText(text), fingerprint: contextFingerprint, files: validateFiles(files), ...(repositoryFiles ? { repositoryFiles: validateFiles(repositoryFiles) } : {}), ...(sources ? { sources } : {}), generatedAt: new Date().toISOString() };
      if (!validBrief(value.brief)) throw new Error("Некорректный список источников обзора");
      const verified = await this.present(value);
      if (sources && verified.brief?.stale) throw new Error("Источники изменились. Повторите обзор.");
      await this.write(value);
      return verified;
    });
  }
  markStale(currentFingerprint: string): Promise<ProjectKnowledge> {
    if (!fingerprint(currentFingerprint)) return Promise.reject(new Error("Некорректный отпечаток контекста проекта"));
    return this.load(currentFingerprint);
  }
  editBrief(text: string): Promise<ProjectKnowledge> {
    return this.mutate(async () => {
      const value = await this.read();
      if (!value.brief) throw new Error("Краткое описание проекта ещё не создано");
      value.brief = { ...value.brief, text: validateText(text) };
      await this.write(value);
      return this.present(value);
    });
  }
}
