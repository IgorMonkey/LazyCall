# Roadmap

[Русский](ROADMAP.ru.md)

The [Windows download](../README.md#download-070) is 0.7.0. Transcription,
notes, manual meeting results and Markdown export work without signing in.
Choose Codex or an experimental text API for replies.

## LazyCall 0.7.0

This version adds short silent clips, annotated screenshots, task drafts with attachments and search across meetings. [Try the project workflow](JOURNEYS.md).

## [LazyCall 0.6.0](https://github.com/IgorMonkey/LazyCall/milestone/2)

- Check [recording sources after interruptions](CAPTURE_RECOVERY.md), reopen the saved part after a crash and see how long the oldest phrase has waited. [Support diagnostics](TROUBLESHOOTING.md) are available for inspection before copying.
- [Recording settings](SPEECH_MODELS.md) offer an optional multilingual Base download. [CPU measurements](WHISPER_BENCHMARK.md) showed faster results but more Russian errors. The bundled model remains the default.
- [Updates](UPDATE_DOWNLOADS.md) can reuse cached installer blocks. The first upgrade from 0.5.0 downloads the full EXE.

## [LazyCall 0.5.0](https://github.com/IgorMonkey/LazyCall/issues/49)

### Available in 0.5.0

- Start with a goal and requirements before any code exists, or link a repository created with any tools. Before a return visit, check previous decisions and quotes, mark tasks complete, reopen questions or continue without code if a folder has changed.
- Choose **In timeline**, **On the side** or **Classic** for [assistant replies](https://github.com/IgorMonkey/LazyCall/issues/60). The first two share one input for questions and notes. Classic retains separate fields.
- After a call, check a task against the transcript and edit it. Copy it into a chat or tracker, save Markdown or open a separate draft in Codex. Copying and saving work without an assistant.
- Configure a [text API](https://github.com/IgorMonkey/LazyCall/issues/44) by base URL and model ID. Manual requests use the current transcript. The task destination stays independent.
- Check [space used by journals and frames](https://github.com/IgorMonkey/LazyCall/issues/17) under **Settings → Data**. Delete an individual saved meeting with confirmation in **Meetings**. Separate exports and backups remain.
- In a packaged build, inspect the [optional weekly report](WEEKLY_REPORT.md) locally. It is off by default. There is no network delivery.

### Further verification

- Expand physical audio and Windows upgrade coverage. Evaluate real models only with explicit consent and synthetic conversations.
- Check key removal, per-meeting deletion and [local report consent](https://github.com/IgorMonkey/LazyCall/issues/45) in a packaged build. Any future report delivery needs a separate privacy review and consent.

## Assistant adapters

| Direction | Status | What must be checked |
| --- | --- | --- |
| Codex CLI via app-server | Implemented | Executable discovery, isolated profile, event stream, cancellation, model access and project reading. |
| Claude Code | Planned | Official programmatic interface, terms, tools, and cancellation. |
| Configurable Chat Completions API | Experimental, synthetic server only | Streaming text, model ID, cancellation, error handling and endpoint-specific credentials. |
| Hosted OpenAI API | Unverified | User API key, separate billing, models and supported capabilities. |
| Anthropic API | Planned | User API key, streaming, images, and tool calls. |
| OpenRouter and other compatible services | Unverified | Base URL, models and protocol differences. |
| Ollama and other local models | Unverified | Compatible endpoint, streaming format, performance and context length. |

Every adapter must describe text, images, streaming, search, tools, cancellation, and model choice explicitly. The UI must not advertise unsupported capabilities. Meeting context and safe project reading remain shared LazyCall components; authentication and protocol belong to the adapter.

Keep keys out of source code, URLs, plain settings and logs. The API adapter uses Windows protection and separate key storage for each endpoint. Keep key removal available. Never borrow another application's tokens.

## Choosing a model and a destination

The [provider contract and compatibility matrix](PROVIDER_CONTRACT.md) for [#4](https://github.com/IgorMonkey/LazyCall/issues/4) describe what each assistant receives. The text API creates no named conversation. Test each real service with explicit permission before claiming support.

The [handoff](https://github.com/IgorMonkey/LazyCall/issues/46) has its own destination and a [shared title](https://github.com/IgorMonkey/LazyCall/issues/47). For example, **Request search — Access rules (25 December)**. Keep the edited title when switching apps. Only name a new conversation if the target supports it and identifies the conversation. Otherwise offer the title for copying. Never rename an existing chat automatically.

## Later

- Remote-speaker separation.
- More operating systems after capture and packaging are verified.
- A wider set of measured scenarios and latency evidence.

Proposals and adapters are welcome. Discuss substantial changes and acceptance checks in an issue first; see [CONTRIBUTING.md](../CONTRIBUTING.md).
