# Roadmap

[Русский](ROADMAP.ru.md)

This is intent, not a list of available features or release dates.

## [0.5.0 plan](https://github.com/IgorMonkey/LazyCall/issues/49)

- Source builds show confirmed items and quotes from previous project meetings. Before a repeat call, check folder changes, mark tasks complete, reopen questions or continue without code.
- The timeline and split view are available in source builds. Compare them on long calls before the release.
- Source builds support task copy, Markdown and a separate Codex draft. Verify external clients and audio devices before release.

## Assistant adapters

| Direction | Status | What must be checked |
| --- | --- | --- |
| Codex app-server | Implemented | CLI version, event stream, cancellation, model access, and project reading. |
| Installed Codex CLI | Implemented | Discovery, native executable choice, and an isolated LazyCall profile. |
| Claude Code | Planned | Official programmatic interface, terms, tools, and cancellation. |
| OpenAI API | Planned | User API key, separate billing, models, and supported capabilities. |
| Anthropic API | Planned | User API key, streaming, images, and tool calls. |
| OpenRouter / OpenAI-compatible | Planned | Base URL, models, capabilities, protocol differences; compatibility is never assumed. |
| Ollama / local models | Planned | Device performance, context length, tools, and images. |

Every adapter must describe text, images, streaming, search, tools, cancellation, and model choice explicitly. The UI must not advertise unsupported capabilities. Meeting context and safe project reading remain shared LazyCall components; authentication and protocol belong to the adapter.

Keys must not be stored in source code, URLs, or plain ordinary settings. API adapters need an approved Windows secure-storage design, key removal, and tests that secrets do not reach logs. They must not take tokens from another application without a supported mechanism and user action.

## Choosing a model and a destination

The [provider contract](https://github.com/IgorMonkey/LazyCall/issues/4) describes how an assistant handles a request. The [first API adapter](https://github.com/IgorMonkey/LazyCall/issues/44) will start with a configurable endpoint and a text model. Validate each service before claiming support.

The [handoff](https://github.com/IgorMonkey/LazyCall/issues/46) has its own destination and a [shared title](https://github.com/IgorMonkey/LazyCall/issues/47). For example, **Request search — Access rules (25 December)**. Keep the edited title when switching apps. Only name a new conversation if the target supports it and identifies the conversation. Otherwise offer the title for copying. Never rename an existing chat automatically.

## Later

- Remote-speaker separation.
- Smaller application updates that do not re-download an unchanged speech model.
- More operating systems after capture and packaging are verified.
- A wider set of measured scenarios and latency evidence.

Proposals and adapters are welcome. Discuss substantial changes and acceptance checks in an issue first; see [CONTRIBUTING.md](../CONTRIBUTING.md).
