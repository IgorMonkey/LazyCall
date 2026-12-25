# Assistant provider contract

[Русский](PROVIDER_CONTRACT.ru.md) | [Roadmap](ROADMAP.md) | [Privacy](PRIVACY.md)

## Compatibility

| Destination | Verification and limits |
| --- | --- |
| Installed Codex app-server | Existing adapter with its own profile. Offline checks use a scripted child process. |
| [API adapter](../src/api-provider.ts) | [Synthetic loopback server](../tests/api-provider.test.cjs) verifies text streaming, cancellation and errors. |
| Hosted OpenAI, OpenRouter or other compatible services | No service verified. Authentication, pricing and model availability depend on the service. |
| Local models, including Ollama | No real model verified. Only the compatible HTTP interface can be tried. |
| Other installed agents or native Anthropic API | No adapter. |

Enter the API base URL including the service path, for example
`http://127.0.0.1:8080/v1`, and an exact model ID. LazyCall appends
[`/chat/completions`](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create).
Setup checks local configuration only. A manual request sends a single user
message and requests [streamed output](https://developers.openai.com/api/reference/resources/chat/subresources/completions/streaming-events).
The server must return UTF-8 `text/event-stream`, one choice at index zero,
text in `delta.content`, a `stop` finish reason and `[DONE]`. A length limit,
tool call or early disconnect leaves the answer incomplete. There is no
automatic model discovery or retry.

## Who decides what leaves the meeting

1. **Settings** select a provider, endpoint, model ID and optional reasoning
   effort. Preserve existing Codex profiles. Keep transcription, notes, history
   and manual review available without a provider. Changing the assistant's
   position or the destination of a reviewed task never sends a request.
2. **The main process** resolves the chosen adapter and freezes the selection,
   permissions, meeting, project and reply target for each request. Validate
   capabilities **before** building the prompt in [main.ts](../src/main.ts).
   That code can already include file excerpts, notes, previous answers and
   project summaries in plain text. Clearing images or tools afterwards cannot
   remove them. Build a fresh prompt from allowed sources for each destination.
   Treat project and meeting content as data. Keep automatic hints off for a
   new endpoint until explicitly enabled there.
3. **The adapter** owns authentication, transport and protocol parsing.
   Keep [AssistantProvider and AgentTurn](../src/codex-provider.ts) as the
   execution boundary. Add a capability description for each provider and
   model. Keep executable selection and browser login specific to Codex.
   Give API adapters separate key management. Only expose operations supported
   by the selected authentication method.

## Capability decisions

Intersect the adapter's verified features, model limits and user permissions.
Unknown capabilities stay unavailable. Disable unsupported controls with a
reason. If a saved choice or active request needs a missing feature, block
dispatch and let the user change the model or explicitly revise the request.
Preserve the draft. Never switch providers or silently omit requested context.

| Capability | Codex | Compatible API |
| --- | --- | --- |
| Text and streaming | Answer snapshots and separate progress | Manual text and current transcript context only. Streaming required. No automatic hints. |
| Images and web search | Selected frames and per-request search when enabled | Both unavailable. No frame or path in the payload. |
| Repository tools | Bounded read-only [RepositoryReader](../src/repository-reader.ts) for the linked root | No tools, folder analysis, file excerpts or copied documents. Reject tool requests. |
| Models and reasoning | Discovered IDs and per-model reasoning efforts | Manual ID only. No reasoning controls. |

Keep the model picker scoped to the endpoint. An unavailable saved model
requires explicit reselection. Keep request IDs and model attribution local
to each turn even when two answers overlap.

## One request, one terminal outcome

- Keep `status`, `onStatus`, `connect` and `models` independent of answer
  progress. Bind each `run` to a unique ID before any asynchronous work.
  Keep the existing limit of two concurrent turns. Deliver the complete
  answer so far through `onText`. Use `onProgress` for activity only.
- Resolve once after a valid terminal response and non-empty answer. An early
  disconnect, malformed stream or empty answer rejects the turn. Mark partial
  text incomplete. Only parse generated meeting results after success.
- Reuse [turn deadlines](../src/turn-timeout.ts). Progress for that turn alone
  renews the two-minute idle limit. The five-minute total stays fixed. On
  timeout, `cancel(id)` or `close()`, abort pending transport and reads,
  release capacity and ignore late events without waiting for a remote
  acknowledgement. Closing also clears all pending requests.
- Map failures to safe localized messages for authentication, unavailable
  model, rate limit, unsupported feature, network, protocol, timeout and
  cancellation. Do not copy raw responses into saved errors. A manual retry
  validates the destination again and gets a new ID. Never replay a paid turn
  automatically.

## Windows credentials

Show the actual destination and separate API billing before connecting.
Require HTTPS for remote endpoints. Allow HTTP only for an explicitly selected
loopback address. Only `127.0.0.1`, `[::1]` and `localhost` allow keyless use.
HTTP to `localhost` is pinned to IPv4 loopback. Trust the process listening
on that port before sending data. Reject embedded credentials, query strings, fragments and
redirects. Never use another application's credentials or the isolated
Codex profile for API calls.

Use [Electron safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage)
asynchronously in the main process. Store only encrypted key records outside
ordinary settings, bound to provider and normalized base URL including port
and path. A changed destination requires its own key. If protection is
unavailable, block saving. [Windows DPAPI](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata)
protects stored data across Windows accounts. Other processes under the same
account may still access it.

Validate the [IPC sender](https://www.electronjs.org/docs/latest/tutorial/security).
Expose set, remove and presence checks. Clear the entry field immediately
after submission. Never return the key to the renderer or include it in URLs,
logs, exports, meeting records or diagnostics. Removal cancels active use,
clears cached credentials and deletes the local record. Revoking the key at
the service is a separate action.

## Reviewed tasks

Every adapter declares [title handling](../src/task-handoff.ts) independently
of live model selection, as required by [#47](https://github.com/IgorMonkey/LazyCall/issues/47).
Keep title and body edits across switches, failures and retries.

| Naming | Behavior |
| --- | --- |
| `manual` | Clipboard and Codex desktop draft. Offer title copy. |
| `heading` | Use the title as a Markdown heading. |
| `stateless` | Text completion has no chat to rename. |
| `verified-new-thread` | Name only a newly created conversation whose ID the integration verified. Never rename an existing conversation implicitly. |

## Offline acceptance

Exercise the real adapter with synthetic text, a loopback server and a fake
credential store. Extend [provider checks](../tests/codex-provider.test.cjs),
[timer checks](../tests/turn-timeout.test.cjs) and [handoff checks](../tests/handoff.test.cjs)
where the same failure is already covered.

- Inspect outgoing data for forbidden context and credentials. Unsupported
  requests produce zero traffic. Test changed endpoints, redirects, unavailable
  storage, removal and a server error echoing a fake key.
- Verify model selection without discovery, failed authentication, missing
  models, rate limits, fragmented output and interrupted streams.
- Interleave two turns. Cancel one during connection and another mid-stream.
  Advance synthetic time through both deadlines. Verify a single outcome,
  no late text, capacity for retry and unchanged drafts and titles.

Real service checks require explicit opt-in and stay outside routine CI.
