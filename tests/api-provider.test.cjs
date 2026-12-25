const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { readFile, readdir, rm, copyFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { mkdtemp } = require("./temporary.cjs");
const build = process.env.CALLME_TEST_BUILD || path.join(__dirname, "../dist-electron");
const { ApiCredentials, validateEndpoint } = require(path.join(build, "api-credentials"));
const { ApiProvider } = require(path.join(build, "api-provider"));
const key = "fixture-secret";
const model = "example/text:1";
const turn = (id, onText = () => {}) => ({ id, text: id, model, images: [], webSearch: false, onText });
const event = (content, finish_reason = null) => "data: " + JSON.stringify({ choices: [{ index: 0, delta: { content }, finish_reason }] }) + "\r\n\r\n";
const done = event("", "stop") + "data: [DONE]\n\n";

async function credentials(t) {
  const dir = await mkdtemp(path.join(tmpdir(), "lazycall-api-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const protection = {
    async isAsyncEncryptionAvailable() { return true; },
    async encryptStringAsync(value) { return Buffer.from(value).reverse(); },
    async decryptStringAsync(bytes) { return { result: bytes.reverse().toString() }; }
  };
  return { dir: path.join(dir, "api-credentials"), protection, keys: new ApiCredentials(dir, protection) };
}

async function fixture(t, respond) {
  const { keys } = await credentials(t);
  const requests = [];
  const server = createServer(async (req, res) => {
    let data = "";
    for await (const chunk of req) data += chunk;
    const request = { url: req.url, method: req.method, auth: req.headers.authorization, body: JSON.parse(data) };
    requests.push(request);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    respond(request.body.messages[0].content, res);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const endpoint = "http://127.0.0.1:" + server.address().port + "/v1";
  const api = new ApiProvider(endpoint, model, keys, "en");
  t.after(() => { api.close(); server.close(); server.closeAllConnections(); });
  return { api, endpoint, requests, keys };
}

test("keys are scoped inside protected records, fail closed and remain removable when storage is unavailable", async t => {
  const { keys, dir, protection } = await credentials(t);
  const base = "https://api.example.test/v1";
  const other = base + "/team";
  for (const url of ["http://api.example.test", "http://localhost.example.test", "http://127.1", "https://user:pass@api.example.test", base + "?token=hidden", base + "#", base + "/../other"]) {
    assert.throws(() => validateEndpoint(url), /адрес API/);
  }
  const provider = new ApiProvider(base, model, keys);
  assert.equal((await provider.connect()).state, "login");
  await keys.save("https://API.example.test:443/v1/", key);
  assert.equal((await provider.connect()).state, "ready");
  const failedSettings = async () => { throw new Error("settings write failed"); };
  await assert.rejects(keys.save(base, "replacement", failedSettings));
  assert.equal(await keys.read(base), key);
  await assert.rejects(keys.save(other, "new-key", failedSettings));
  assert.equal(await keys.configured(other), false);
  assert.equal(await keys.configured("https://api.example.test:8443/v1"), false);
  const [first] = await readdir(dir);
  assert.equal((await readFile(path.join(dir, first))).includes(key), false);
  await keys.save(other, "different");
  const second = (await readdir(dir)).find(name => name !== first);
  await copyFile(path.join(dir, first), path.join(dir, second));
  await assert.rejects(keys.read(other), /хранилище/);
  protection.isAsyncEncryptionAvailable = async () => false;
  await assert.rejects(keys.save(base, "replacement"), /хранилище/);
  assert.equal((await provider.connect()).state, "error");
  await keys.remove(base);
  assert.equal(await keys.configured(base), false);
  assert.equal(await keys.configured(other), true);
});

test("only explicit text and the selected model leave the app, with fragmented UTF-8 streaming and no discovery", async t => {
  const { api, keys, endpoint, requests } = await fixture(t, (_, res) => {
    const bytes = Buffer.from(": ping\r\n\r\n" + event("Привет"));
    const split = bytes.indexOf("П") + 1;
    res.write(bytes.subarray(0, split));
    setImmediate(() => res.end(Buffer.concat([bytes.subarray(split), Buffer.from(event("!") + done)])));
  });
  assert.equal((await api.connect()).state, "ready");
  assert.equal((await api.models())[0].id, model);
  assert.equal(api.destination.naming, "stateless");
  for (const options of [{ images: ["frame"] }, { webSearch: true }, { repositoryRoot: "private" }, { purpose: "project-overview" }, { reasoningEffort: "high" }, { model: "different" }]) {
    await assert.rejects(api.run({ ...turn("forbidden"), ...options }), /only supports text|Model/);
  }
  assert.deepEqual(requests, []);
  await keys.save(endpoint, key);
  const answers = [];
  await api.run(turn("approved", text => answers.push(text)));
  assert.deepEqual(answers, ["Привет", "Привет!"]);
  assert.deepEqual(requests, [{ url: "/v1/chat/completions", method: "POST", auth: "Bearer " + key,
    body: { model, stream: true, messages: [{ role: "user", content: "approved" }] } }]);
});

test("failures never replay requests, follow redirects, expose an echoed key or accept partial output", async t => {
  const { api, keys, endpoint, requests } = await fixture(t, (input, res) => {
    if (input === "307") res.setHeader("Location", "/leak");
    if (/^\d+$/.test(input)) { res.writeHead(Number(input)); res.end(key); return; }
    if (input === "truncated") res.end(event("partial"));
    if (input === "length") res.end(event("partial") + event("", "length") + done);
    if (input === "echo") res.end(event("fixture-") + event("secret") + done);
    if (input === "tool") res.end(event("", "tool_calls") + done);
    if (input === "invalid") res.end("data: {" + key + "\n\n");
    if (input === "empty") res.end(done);
  });
  await keys.save(endpoint, key);
  const answers = [];
  const cases = { 307: /incomplete/, 401: /access denied/, 404: /Model/, 429: /rate limit/, truncated: /incomplete/, length: /incomplete/,
    echo: /incomplete/, tool: /only supports text/, invalid: /incomplete/, empty: /incomplete/ };
  for (const [input, expected] of Object.entries(cases)) {
    await assert.rejects(api.run(turn(input, text => answers.push(text))), error => expected.test(error.message) && !error.message.includes(key));
  }
  assert.deepEqual(answers, ["partial", "partial"]);
  assert.equal(requests.length, Object.keys(cases).length);
});

test("independent concurrent turns cancel before headers and mid-stream, key removal aborts use and frees capacity", async t => {
  const started = Promise.withResolvers(), partial = Promise.withResolvers(), replacement = Promise.withResolvers();
  const { api, keys, endpoint, requests } = await fixture(t, (input, res) => {
    if (input === "waiting") started.resolve(res);
    if (input === "reading") res.write(event("first"));
    if (input === "replacement") replacement.resolve(res);
    if (input === "retry") res.end(event("retry") + done);
  });
  await keys.save(endpoint, key);
  const answers = [];
  const first = assert.rejects(api.run(turn("waiting")), /cancelled/);
  const second = assert.rejects(api.run(turn("reading", value => { answers.push(value); partial.resolve(); })), /cancelled/);
  const waiting = await started.promise;
  await partial.promise;
  await assert.rejects(api.run(turn("third")), /Wait/);
  await api.cancel("waiting");
  await first;
  waiting.end(event("late") + done);
  const third = api.run(turn("replacement", text => answers.push(text)));
  const response = await replacement.promise;
  await api.cancel("reading");
  await second;
  response.end(event("replacement") + done);
  await third;
  assert.deepEqual(answers, ["first", "replacement"]);
  const removal = assert.rejects(api.run(turn("reading", () => { void keys.remove(endpoint); })), /cancelled/);
  await removal;
  await api.run(turn("retry"));
  assert.equal(requests.at(-1).auth, undefined);
});

test("idle and absolute deadlines abort pending reads even without server acknowledgement", async t => {
  const { keys } = await credentials(t);
  const api = new ApiProvider("http://[::1]:8000/v1", model, keys, "en");
  const streams = new Map(), progress = [], started = Promise.withResolvers();
  t.mock.method(globalThis, "fetch", async (_, { body, signal }) => {
    const id = JSON.parse(body).messages[0].content;
    return new Response(new ReadableStream({ start(controller) {
      streams.set(id, { signal, send: () => controller.enqueue(Buffer.from(event("x"))) });
      if (streams.size === 2) started.resolve();
    } }), { headers: { "Content-Type": "text/event-stream" } });
  });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const idle = assert.rejects(api.run(turn("idle")), /two minutes/);
  const active = assert.rejects(api.run(turn("active", text => progress.push(text))), /five minutes/);
  await started.promise;
  for (let i = 0; i < 4; i++) {
    t.mock.timers.tick(60_000);
    streams.get("active").send();
    await new Promise(resolve => setImmediate(resolve));
  }
  await idle;
  assert.equal(streams.get("idle").signal.aborted, true);
  assert.deepEqual(progress, ["x", "xx", "xxx", "xxxx"]);
  t.mock.timers.tick(60_000);
  await active;
  assert.equal(streams.get("active").signal.aborted, true);
});
