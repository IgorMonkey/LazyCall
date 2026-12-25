const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { supportReport } = require(path.join(process.env.CALLME_TEST_BUILD || path.join(__dirname, "../dist-electron"), "diagnostics"));

test("support preview excludes raw and nested private data, even in unexpected status fields", () => {
  const secret = "C:\\Users\\Synthetic\\private.txt?key=fixture-secret";
  const error = { label: secret, message: secret, cause: { stack: encodeURIComponent(secret) } };
  const report = JSON.parse(supportReport("0.5.0", { ...error, state: "ready", backend: secret, pending: 2, dropped: 12345 },
    { ...error, state: "error", model: secret, api: true }, { ...error, state: secret, currentVersion: secret }));
  assert.deepEqual(report.recognition, { state: "ready", backend: "unknown", pending: 2, droppedSinceEngineStart: 9999 });
  assert.deepEqual(report.assistant, { provider: "api", state: "error" });
  assert.equal(report.updates, "unknown");
  assert.doesNotMatch(JSON.stringify(report), /Synthetic|fixture-secret|private\.txt/);
});
