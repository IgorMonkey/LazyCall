import { release } from "node:os";
import type { AgentStatus, UpdateStatus, WhisperStatus } from "./shared";

// Only these values may leave the status objects. Never serialize a raw error,
// device label, model, endpoint, path or an entire settings/status snapshot.
function oneOf(value: unknown, allowed: readonly string[]) {
  return typeof value === "string" && allowed.includes(value) ? value : "unknown";
}
function version(value?: string) {
  return value?.match(/^\d{1,6}(?:\.\d{1,6}){1,3}$/)?.[0] ?? "unknown";
}
function count(value = 0) {
  return Number.isSafeInteger(value) ? Math.min(9999, Math.max(0, value)) : 0;
}

export function supportReport(appVersion: string, recognition: WhisperStatus, assistant: AgentStatus, update: UpdateStatus) {
  return JSON.stringify({
    schema: 1,
    app: version(appVersion),
    electron: version(process.versions.electron),
    node: version(process.versions.node),
    system: {
      platform: oneOf(process.platform, ["win32", "darwin", "linux"]),
      release: version(release()),
      arch: oneOf(process.arch, ["x64", "arm64", "ia32"])
    },
    recognition: {
      state: oneOf(recognition.state, ["loading", "missing", "ready", "error"]),
      backend: oneOf(recognition.backend, ["CPU", "CUDA"]),
      pending: count(recognition.pending),
      droppedSinceEngineStart: count(recognition.dropped)
    },
    assistant: {
      provider: assistant.api === true ? "api" : "codex",
      state: oneOf(assistant.state, ["disconnected", "connecting", "login", "ready", "error"])
    },
    updates: oneOf(update.state, ["unconfigured", "idle", "checking", "available", "downloading", "downloaded", "error"])
  }, null, 2);
}
