# Synthetic long-call regression scenarios

These scenarios use fictional English and Russian transcript lines. They exercise deterministic context selection only; they do not measure or prove live-model answer quality.

## Run

After building the Electron TypeScript output:

```sh
yarn build
node --test tests/assistant-context.test.cjs tests/long-call-scenarios.test.cjs
```

The full offline suite remains:

```sh
yarn test
```

## Scenario coverage

- `tests/assistant-context.test.cjs` keeps the Russian and English split-question and earlier-evidence examples together, including explicit exclusion of later dialogue.
- `tests/long-call-scenarios.test.cjs` verifies that corrected transcript wording replaces stale recognition in a fresh context snapshot.
- A later transcript answer containing an exact value ("30 days") must not leak into the context for an earlier unanswered question.
- Missing evidence is not fabricated into the reply contract.

Provider lifecycle tests in `tests/codex-provider.test.cjs` separately cover fake-timer timeouts, cancellation, retry capacity, late/foreign events, and commentary-only turns. Those tests validate protocol handling, not real-model latency.

## Adding a scenario

Add fictional transcript lines with stable IDs and explicit timestamps, pass the intended anchor to `replyBlock` and `transcriptContext`, then assert both inclusion and exclusion boundaries. For transcript edits, construct a fresh line snapshot with the corrected `text` and retain `originalText` only as audit metadata. Never add real meeting transcripts, project source, credentials, or user data to fixtures.

Any optional live-provider evaluation must be a separate opt-in run with synthetic material and must record the model/runtime version, environment, and conditions. Measure time to visible progress, first answer content, and completed answer independently. Fake timers and owned fixtures must never be reported as real-model latency or quality results.
