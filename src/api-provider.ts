import { type ApiCredentials, isLoopbackEndpoint, validateEndpoint } from "./api-credentials";
import type { AgentTurn, AssistantProvider } from "./codex-provider";
import type { AgentModel, AgentStatus } from "./shared";
import type { TaskDestination } from "./task-handoff";
import { startTurnTimeout } from "./turn-timeout";

const messages = {
  disconnected: ["API не подключён", "API disconnected"],
  ready: ["API настроен", "API configured"],
  missing: ["Укажите ключ для этого адреса API", "Enter an API key for this endpoint"],
  storage: ["Защищённое хранилище ключей API недоступно", "Secure API key storage is unavailable"],
  auth: ["API отклонил запрос. Проверьте ключ и права доступа.", "API access denied. Check the key and permissions."],
  model: ["Модель или адрес API недоступны. Проверьте настройки.", "Model or API endpoint unavailable. Check your settings."],
  limit: ["Превышен лимит запросов API", "API rate limit exceeded"],
  unsupported: ["Этот API поддерживает только текстовые запросы", "This API only supports text requests"],
  network: ["Не удалось установить или сохранить соединение с API", "Could not connect to the API or the connection was lost"],
  protocol: ["Несовместимый или незавершённый ответ API", "Incompatible or incomplete API response"],
  busy: ["Дождитесь ответа или отмените текущий запрос", "Wait for a response or cancel a running request"],
  cancel: ["Запрос отменён", "Request cancelled"],
  idle: ["API не отвечает больше двух минут", "No API progress for two minutes"],
  total: ["Запрос API превысил пять минут", "API request exceeded five minutes"]
};
type Message = keyof typeof messages;
class ApiError extends Error {}

export function validateApiModel(value: unknown): string {
  if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/.test(value.trim())) throw new Error("Проверьте ID модели API");
  return value.trim();
}

// Decode before splitting: both a UTF-8 character and a CRLF can span reads.
async function* events(body: NonNullable<Response["body"]>, invalid: ApiError) {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let line = "", data = "", cr = false, bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done || (bytes += value.byteLength) > 8 * 1024 * 1024) throw invalid;
      let chunk: string;
      try { chunk = decoder.decode(value, { stream: true }); } catch { throw invalid; }
      let start = 0;
      for (let i = 0; i < chunk.length; i++) {
        const char = chunk[i];
        if (cr && char === "\n") { cr = false; start = i + 1; continue; }
        cr = char === "\r";
        if (!cr && char !== "\n") continue;
        line += chunk.slice(start, i);
        start = i + 1;
        if (!line) {
          if (data) yield data.slice(0, -1);
          data = "";
        } else if (line.startsWith("data:")) {
          data += line.slice(5).replace(/^ /, "") + "\n";
        } else if (!line.startsWith(":") && line !== "event: message") throw invalid;
        line = "";
      }
      line += chunk.slice(start);
      if (line.length + data.length > 1024 * 1024) throw invalid;
    }
  } finally { void reader.cancel().catch(() => {}); }
}

export class ApiProvider implements AssistantProvider {
  readonly destination = { delivery: "api", naming: "stateless", format: "text" } as const satisfies TaskDestination;
  readonly endpoint: string;
  readonly model: string;
  status: AgentStatus;
  onStatus = (_: AgentStatus) => {};
  private readonly running = new Map<string, () => void>();
  private generation = 0;

  constructor(endpoint: string, model: string, private readonly keys: ApiCredentials, private readonly locale: "ru" | "en" = "ru") {
    this.endpoint = validateEndpoint(endpoint);
    this.model = validateApiModel(model);
    this.status = { state: "disconnected", label: this.label("disconnected") };
  }

  private label(code: Message) { return messages[code][this.locale === "en" ? 1 : 0]; }
  private error(code: Message) { return new ApiError(this.label(code)); }

  async connect() {
    const generation = ++this.generation;
    let status: AgentStatus;
    try {
      const ready = await this.keys.read(this.endpoint) || isLoopbackEndpoint(this.endpoint);
      status = { state: ready ? "ready" : "login", label: this.label(ready ? "ready" : "missing"), model: this.model };
    } catch { status = { state: "error", label: this.label("storage") }; }
    if (generation === this.generation) {
      this.status = status;
      this.onStatus(status);
    }
    return this.status;
  }

  async models(): Promise<AgentModel[]> {
    return [{ id: this.model, name: this.model, description: "", isDefault: true, reasoningEfforts: [], defaultReasoningEffort: "default" }];
  }
  async login(): Promise<string> { throw this.error("unsupported"); }
  async logout(): Promise<void> { throw this.error("unsupported"); }
  async cancel(id: string) { this.running.get(id)?.(); }
  close() {
    ++this.generation;
    this.running.forEach(cancel => cancel());
    this.status = { state: "disconnected", label: this.label("disconnected") };
    this.onStatus(this.status);
  }

  async run(turn: AgentTurn): Promise<void> {
    if (turn.images.length || turn.imageData?.length || turn.webSearch || turn.repositoryRoot || turn.repositoryIdentity || turn.onRepositoryRead ||
        turn.onSource || turn.purpose || (turn.reasoningEffort && turn.reasoningEffort !== "default")) throw this.error("unsupported");
    if (turn.model !== undefined && turn.model !== this.model) throw this.error("model");
    const { id, text, onText } = turn;
    if (!id || !text.trim()) throw this.error("protocol");
    if (this.running.size >= 2 || this.running.has(id)) throw this.error("busy");
    return new Promise<void>((resolve, reject) => {
      const abort = new AbortController();
      const timeout = startTurnTimeout(reason => finish(this.error(reason)));
      const cancel = () => finish(this.error("cancel"));
      const unwatch = this.keys.watch(this.endpoint, cancel);
      const finish = (error?: ApiError) => {
        if (abort.signal.aborted) return;
        timeout.clear();
        unwatch();
        this.running.delete(id);
        abort.abort();
        if (error) reject(error); else resolve();
      };
      this.running.set(id, cancel);
      void this.request(text, abort.signal, answer => {
        if (!abort.signal.aborted) { timeout.touch(); onText(answer); }
      }).then(() => finish(), error => finish(error instanceof ApiError ? error : this.error("network")));
    });
  }

  private async request(text: string, signal: AbortSignal, emit: (answer: string) => void) {
    const key = await this.keys.read(this.endpoint).catch(() => { throw this.error("storage"); });
    signal.throwIfAborted();
    if (!key && !isLoopbackEndpoint(this.endpoint)) throw this.error("missing");
    const url = new URL(this.endpoint + "/chat/completions");
    // Keep unencrypted localhost requests on loopback even with a custom resolver.
    if (url.protocol === "http:" && url.hostname === "localhost") url.hostname = "127.0.0.1";
    const response = await fetch(url, {
      method: "POST", signal, redirect: "manual", credentials: "omit",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream", ...(key && { Authorization: "Bearer " + key }) },
      body: JSON.stringify({ model: this.model, stream: true, messages: [{ role: "user", content: text }] })
    });
    const invalid = this.error("protocol");
    if (response.status === 401 || response.status === 403) throw this.error("auth");
    if (response.status === 404) throw this.error("model");
    if (response.status === 429) throw this.error("limit");
    if (response.status >= 500) throw this.error("network");
    if (response.status !== 200 || !response.body || response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "text/event-stream") throw invalid;
    let answer = "", stopped = false, delivered = 0;
    for await (const data of events(response.body, invalid)) {
      signal.throwIfAborted();
      if (data === "[DONE]") {
        if (!stopped || !answer.trim()) throw invalid;
        if (delivered < answer.length) emit(answer);
        return;
      }
      let chunk;
      try { chunk = JSON.parse(data); } catch { throw invalid; }
      if (chunk?.error || !Array.isArray(chunk?.choices)) throw invalid;
      if (stopped && !chunk.choices.length && chunk.usage) continue;
      const choice = chunk.choices[0];
      const delta = choice?.delta;
      if (stopped || chunk.choices.length !== 1 || choice?.index !== 0 || !delta || typeof delta !== "object" || Array.isArray(delta)) throw invalid;
      if (delta.tool_calls || delta.function_call || delta.audio || ["tool_calls", "function_call"].includes(choice.finish_reason)) throw this.error("unsupported");
      if (choice.finish_reason != null && choice.finish_reason !== "stop") throw invalid;
      stopped = choice.finish_reason === "stop";
      if (delta.content == null || delta.content === "") continue;
      if (typeof delta.content !== "string" || answer.length + delta.content.length > 100_000) throw invalid;
      // A server echo must never reach the renderer, even across adjacent deltas.
      answer += delta.content;
      let end = answer.length;
      if (key) {
        const tail = answer.slice(delivered);
        if (tail.includes(key)) throw invalid;
        // Hold only a potential key prefix until the next event disambiguates it.
        for (let i = tail.indexOf(key[0]); i >= 0; i = tail.indexOf(key[0], i + 1)) {
          if (key.startsWith(tail.slice(i))) { end = delivered + i; break; }
        }
      }
      if (end > delivered) { emit(answer.slice(0, end)); delivered = end; }
    }
  }
}
