# Roadmap

[Русский](ROADMAP.ru.md)

The [Windows download](../README.md#download-040) is 0.4.0. Transcription,
notes, manual meeting results and Markdown export work without signing in.
Codex is the only connected assistant available today.

## [0.5.0 plan](https://github.com/IgorMonkey/LazyCall/issues/49)

### Available in source builds

- Start with a goal and requirements before any code exists, or link a repository created with any tools. Before a return visit, check previous decisions and quotes, mark tasks complete, reopen questions or continue without code if a folder has changed.
- Choose **In timeline**, **On the side** or **Classic** for [assistant replies](https://github.com/IgorMonkey/LazyCall/issues/60). The first two share one input for questions and notes. Classic retains separate fields.
- After a call, check a task against the transcript and edit it. Copy it into a chat or tracker, save Markdown or open a separate draft in Codex. Copying and saving work without an assistant.

### Remaining work and release checks

- Check [long calls](https://github.com/IgorMonkey/LazyCall/issues/15) and [shared controls](https://github.com/IgorMonkey/LazyCall/issues/51) across layouts. Verify physical audio devices, desktop handoff and upgrades from 0.4.0.
- Show [local storage use and deletion options](https://github.com/IgorMonkey/LazyCall/issues/17). Review a [voluntary weekly report](https://github.com/IgorMonkey/LazyCall/issues/45) locally before considering any network delivery.
- Validate the first configurable API connection independently of the app used to receive a task.

## Assistant adapters

| Direction | Status | What must be checked |
| --- | --- | --- |
| Codex CLI via app-server | Implemented | Executable discovery, isolated profile, event stream, cancellation, model access and project reading. |
| Claude Code | Planned | Official programmatic interface, terms, tools, and cancellation. |
| OpenAI API | Planned | User API key, separate billing, models, and supported capabilities. |
| Anthropic API | Planned | User API key, streaming, images, and tool calls. |
| OpenRouter / OpenAI-compatible | Planned | Base URL, models, capabilities, protocol differences; compatibility is never assumed. |
| Ollama / local models | Planned | Device performance, context length, tools, and images. |

Every adapter must describe text, images, streaming, search, tools, cancellation, and model choice explicitly. The UI must not advertise unsupported capabilities. Meeting context and safe project reading remain shared LazyCall components; authentication and protocol belong to the adapter.

Keys must not be stored in source code, URLs, or plain ordinary settings. API adapters need an approved Windows secure-storage design, key removal, and tests that secrets do not reach logs. They must not take tokens from another application without a supported mechanism and user action.

## Choosing a model and a destination

The [proposed provider contract](PROVIDER_CONTRACT.md) for [#4](https://github.com/IgorMonkey/LazyCall/issues/4) describes how an assistant handles a request. The [first API adapter](https://github.com/IgorMonkey/LazyCall/issues/44) will start with a configurable endpoint and a text model. Validate each service before claiming support.

The [handoff](https://github.com/IgorMonkey/LazyCall/issues/46) has its own destination and a [shared title](https://github.com/IgorMonkey/LazyCall/issues/47). For example, **Request search — Access rules (25 December)**. Keep the edited title when switching apps. Only name a new conversation if the target supports it and identifies the conversation. Otherwise offer the title for copying. Never rename an existing chat automatically.

## Later

- Remote-speaker separation.
- Smaller application updates that do not re-download an unchanged speech model.
- More operating systems after capture and packaging are verified.
- A wider set of measured scenarios and latency evidence.

Proposals and adapters are welcome. Discuss substantial changes and acceptance checks in an issue first; see [CONTRIBUTING.md](../CONTRIBUTING.md).
