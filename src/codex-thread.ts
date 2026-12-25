// Accept just a local thread ID or the canonical deep link. Never forward a
// pasted URI (including query parameters or a prompt) to the OS.
export function codexThreadId(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  return /^(?:codex:\/\/threads\/)?([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.exec(value.trim())?.[1].toLowerCase();
}
