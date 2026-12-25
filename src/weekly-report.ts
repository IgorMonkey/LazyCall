import { createHash } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { SettingsSnapshot } from "./shared";

export function weeklyAvailable(packaged: boolean, preview: boolean, customProfile: boolean, env: NodeJS.ProcessEnv) {
  return packaged && !preview && !customProfile && !env.CI && !env.CALLME_TEST_DATA && env.NODE_ENV !== "test";
}

function monday(now: Date) {
  const day = new Date(now);
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return day.toISOString().slice(0, 10);
}

function blank(weekOf: string) {
  return { weekOf, launched: false, sessions: new Set<string>(), reviewed: false, taskExported: false };
}

// The only input from a meeting is its random journal key. Never read history.
export class WeeklyReport {
  private readonly file: string;
  private state?: ReturnType<typeof blank>;
  private pending = Promise.resolve();
  private storageError = false;

  constructor(root: string, readonly available: boolean, private now = () => new Date()) {
    this.file = path.join(root, "weekly-report.json");
  }

  async launch(consent: boolean) {
    if (!this.available || !consent) return;
    const state = blank(monday(this.now()));
    try {
      const saved = JSON.parse(await readFile(this.file, "utf8"));
      if (saved?.weekOf === state.weekOf && Array.isArray(saved.sessions)) {
        for (const id of saved.sessions) {
          if (typeof id === "string" && /^[a-f0-9]{64}$/.test(id)) state.sessions.add(id);
        }
        state.reviewed = state.sessions.size > 0 && saved.reviewed === true;
        state.taskExported = state.reviewed && saved.taskExported === true;
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") this.storageError = true;
    }
    state.launched = true;
    this.state = state;
    this.persist(state);
  }

  // Settings changes are serialized by the main process. Pause events while
  // committing, so a late write cannot re-create a report after withdrawal.
  async consent<T>(enabled: boolean, save: () => Promise<T>): Promise<T> {
    if (!this.available || enabled === !!this.state) return save();
    const previous = this.state;
    this.state = undefined;
    try {
      await this.pending;
      await rm(this.file + ".tmp", { force: true });
      await rm(this.file, { force: true });
      const result = await save();
      this.storageError = false;
      if (enabled) this.state = blank(monday(this.now()));
      return result;
    } catch (error) {
      this.state = previous;
      throw error;
    }
  }

  private current() {
    if (!this.state) return;
    const weekOf = monday(this.now());
    if (this.state.weekOf !== weekOf) {
      this.state = blank(weekOf);
      this.persist(this.state);
    }
    return this.state;
  }

  record(action: "saved" | "reviewed" | "exported", sessionId: string) {
    const state = this.current();
    if (!state || !sessionId) return;
    const key = createHash("sha256").update(state.weekOf + sessionId).digest("hex");
    if (action === "saved") {
      if (state.sessions.has(key)) return;
      state.sessions.add(key);
    } else {
      if (!state.sessions.has(key) || state.taskExported || (action === "reviewed" && state.reviewed)) return;
      state.reviewed = true;
      if (action === "exported") state.taskExported = true;
    }
    this.persist(state);
  }

  snapshot(): SettingsSnapshot["weekly"] {
    const state = this.current();
    return {
      available: this.available, storageError: this.storageError,
      payload: state ? {
        weekOf: state.weekOf, launched: state.launched, savedMeeting: state.sessions.size > 0,
        secondMeeting: state.sessions.size > 1, reviewed: state.reviewed, taskExported: state.taskExported
      } : null
    };
  }

  private persist(state: ReturnType<typeof blank>) {
    const bytes = JSON.stringify({ ...state, sessions: [...state.sessions] });
    this.pending = this.pending.then(async () => {
      await rm(this.file + ".tmp", { force: true });
      await writeFile(this.file + ".tmp", bytes, { flag: "wx", mode: 0o600 });
      await rename(this.file + ".tmp", this.file);
    }).catch(() => { this.storageError = true; });
  }

  flush() { return this.pending; }
}
