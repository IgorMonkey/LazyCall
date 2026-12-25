const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { rm } = require("node:fs/promises");
const { mkdtemp } = require("./temporary.cjs");
const build = process.env.CALLME_TEST_BUILD || path.join(__dirname, "../dist-electron");
const { Journal } = require(path.join(build, "journal"));
const { MeetingStore } = require(path.join(build, "meeting-store"));
const { transcriptContext, assistantHistory } = require(path.join(build, "assistant-context"));

test("reopening a corrected bilingual call preserves the original reply target and refreshes the evidence for retry", async t => {
  const root = await mkdtemp(path.join(tmpdir(), "lazycall-reply-"));
  const journal = new Journal();
  t.after(async () => { await journal.close(); await rm(root, { recursive: true, force: true }); });
  const id = await journal.start(root);
  await journal.append("session.started", { id, startedAt: "2026-10-25T10:00:00Z" });
  const line = async (ms, text, source = "remote") => {
    const value = { id: String(ms), startMs: ms, endMs: ms + 2000, text, source };
    await journal.append("transcript.final", value);
    return value;
  };
  const fact = await line(0, "Индекс Atlas перестраивает владелец.", "self");
  // Move the fact outside the recent conversation so retry must retrieve it by topic.
  for (let i = 1; i <= 20; i++) await line(i * 50000, "Обсудим дату следующей встречи.", "self");
  await line(1200000, "For the Atlas search index,");
  const target = await line(1203000, "who can approve a rebuild?");
  const reply = { id: "original", kind: "answer", role: "assistant", createdAt: 1, replyToLineId: target.id, replyToLine: target };
  await journal.append("assistant.message", { ...reply, state: "streaming", text: "Checking..." });
  const later = await line(1206000, "А когда начнётся следующая смена?");
  await journal.append("assistant.message", { ...reply, id: "retry", createdAt: 2, state: "done", text: "Approval is unspecified." });
  await journal.append("assistant.message", { ...reply, state: "error", text: "Checking... Cancelled." });
  await journal.append("session.stopped", { endedAt: "2026-10-25T10:21:00Z" });
  const corrected = "Индекс Atlas перестраивает дежурный.";
  await journal.append("transcript.edited", { lineId: fact.id, previousText: fact.text, text: corrected, editedAt: "2026-10-25T10:22:00Z" });
  await journal.close();

  const saved = await new MeetingStore(root).load(id);
  const retry = saved.messages.find(message => message.id === "retry");
  assert.deepEqual(retry.replyToLine, target);
  const context = transcriptContext(saved.lines, retry.replyToLine.text, retry.replyToLine).map(item => item.text);
  assert(context.includes(corrected));
  assert(!context.includes(fact.text));
  assert(!context.includes(later.text));
  const history = assistantHistory(saved.messages);
  assert.match(history.text, /Approval is unspecified/);
  assert.doesNotMatch(history.text, /Checking|Cancelled/);
});
