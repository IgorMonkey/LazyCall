const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { SpeechModels } = require("../dist-electron/speech-models.js");

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lazycall-model-"));
  t.after(() => fs.rm(root, { force: true, recursive: true }));
  // SHA-256 of "hello". Use the production stream, verifier and rename with a tiny payload.
  const model = new SpeechModels(root, {
    size: 5, sha256: "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
  });
  return { root, model };
}

test("only verified weights are installed and changing them later prevents activation", async t => {
  const { root, model } = await fixture(t);
  const requests = [];
  const fetch = t.mock.method(global, "fetch", async (url, options) => {
    requests.push([url.hostname, options.credentials, options.redirect]);
    return requests.length === 1 ? Response.redirect("https://us.aws.cdn.hf.co/weights")
      : new Response(new ReadableStream({ start(c) {
        c.enqueue(Buffer.from("he")); c.enqueue(Buffer.from("llo")); c.close();
      } }));
  });
  await model.download();
  assert.deepEqual(requests, [["huggingface.co", "omit", "manual"], ["us.aws.cdn.hf.co", "omit", "manual"]]);
  const file = await model.verifiedPath();
  assert.equal(await fs.readFile(file, "utf8"), "hello");
  fetch.mock.mockImplementation(async () => { throw new Error("Offline"); });
  await model.download();
  assert.equal(fetch.mock.callCount(), 2, "installed model works offline");
  await fs.writeFile(file, "other");
  await assert.rejects(model.verifiedPath());
  assert.equal(model.status().state, "invalid");
  fetch.mock.mockImplementation(async () => new Response("wrong"));
  await model.download();
  assert.equal(model.status().error, "integrity");
  assert.equal(await fs.readFile(file, "utf8"), "other", "failed repair never replaces the existing file");
  fetch.mock.mockImplementation(async () => new Response("longer"));
  await model.download();
  assert.equal(model.status().error, "integrity");
  assert.deepEqual(await fs.readdir(root), [path.basename(file)]);
  fetch.mock.mockImplementation(async () => new Response("hello"));
  await model.download();
  assert.equal(await model.verifiedPath(), file);
  await model.remove();
  assert.deepEqual(await fs.readdir(root), []);
});

test("unsafe redirects, low space, interrupted transfers and cancellation leave no usable partial", async t => {
  const { root, model } = await fixture(t);
  const fetch = t.mock.method(global, "fetch", async () =>
    new Response(null, { status: 302, headers: { location: "https://user:pass@huggingface.co/private" } }));
  const space = t.mock.method(fs, "statfs", async () => ({ bavail: 0, bsize: 4096 }));
  await model.download();
  assert.equal(model.status().error, "space");
  assert.equal(fetch.mock.callCount(), 0);
  space.mock.restore();
  await model.download();
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(model.status().error, "network");
  fetch.mock.mockImplementation(async () => { throw new TypeError("offline"); });
  await model.download();
  assert.equal(model.status().error, "network");
  const progress = Promise.withResolvers();
  fetch.mock.mockImplementation(async (_, { signal }) => new Response(new ReadableStream({
    start(c) {
      c.enqueue(Buffer.from("he"));
      signal.addEventListener("abort", () => c.error(signal.reason), { once: true });
    },
    pull() { progress.resolve(); }
  }, { highWaterMark: 0 })));
  const transfer = model.download();
  try {
    await Promise.race([progress.promise, transfer]);
    assert.equal(model.status().received, 2);
    await assert.rejects(model.remove());
    await assert.rejects(model.verifiedPath());
    assert.equal((await model.inspect()).state, "downloading");
    const [temporary] = await fs.readdir(root);
    // Simulate an interrupted previous run by recreating only its temporary file.
    model.cancel();
    await transfer;
    assert.equal(model.status().state, "missing");
    assert.deepEqual(await fs.readdir(root), []);
    await fs.writeFile(path.join(root, temporary), "he");
    assert.equal((await model.inspect()).state, "missing");
    assert.deepEqual(await fs.readdir(root), []);
  } finally { model.cancel(); await transfer; }
});
