// Opt-in Windows packaging experiment. No app build, installation or publishing.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash, randomBytes } = require("node:crypto");
const fs = require("node:fs");
const { createServer } = require("node:http");
const path = require("node:path");
const { gunzipSync, inflateRawSync } = require("node:zlib");
const { getPath7za } = require("app-builder-lib/out/toolsets/7zip");
const { load: loadYaml } = require("js-yaml");
const { runScenario } = require("./check-updates-desktop.cjs");

const project = path.resolve(__dirname, "..");
const legacy = "0.3.5-alpha.1";
const old = "0.3.5-alpha.2";
const next = "0.3.5-alpha.3";
const name = version => `SpeechTest-${version}.exe`;
const model = "resources/whisper/model.bin";
const sha = bytes => createHash("sha512").update(bytes).digest("base64");
const fingerprint = bytes => createHash("sha256").update(bytes).digest("hex");

async function digest(file) {
  const hash = createHash("sha512");
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest("base64");
}

async function artifact(directory, version, filename) {
  const metadata = fs.readFileSync(path.join(directory, "latest.yml"), "utf8");
  const info = loadYaml(metadata);
  assert.equal(info.version, version);
  assert.equal(info.packages, undefined, "A full update must not request a second archive");
  assert.equal(info.files.length, 1);
  const [file] = info.files;
  assert.equal(file.url, filename);
  const exe = path.join(directory, filename);
  assert.equal(file.size, fs.statSync(exe).size);
  assert.equal(file.sha512, await digest(exe));
  const map = fs.readFileSync(exe + ".blockmap");
  return { exe, filename, metadata, map, version, size: file.size, sha512: file.sha512 };
}

function preview(stage, version, output) {
  const config = {
    appId: "local.lazycall.differential-fixture", productName: "SpeechTest",
    extraMetadata: { version },
    directories: { output },
    publish: { provider: "generic", url: "http://127.0.0.1/", channel: "latest" },
    nsis: {
      ...require("../package.json").build.nsis, packElevateHelper: false,
      artifactName: name(version), include: "differential-preview.nsh",
      differentialPackage: "store-asar",
    },
  };
  fs.mkdirSync(output);
  const file = path.join(output, "fixture.json");
  fs.writeFileSync(file, JSON.stringify(config));
  const env = { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" };
  for (const key of Object.keys(env)) if (/^(WIN_)?CSC_(LINK|KEY_PASSWORD)$/.test(key)) delete env[key];
  execFileSync(process.execPath, [
    path.join(project, "node_modules/electron-builder/out/cli/cli.js"),
    "--config", file, "--prepackaged", stage, "--win", "nsis", "--x64", "--publish", "never",
  ], { cwd: project, env, windowsHide: true, stdio: "inherit" });
  const exe = path.join(output, name(version));
  verifyInstallerCache(exe, "callme-updater");
  return exe;
}

function verifyInstallerCache(exe, cache) {
  // Read only the NSIS header, never execute a preview or a release installer.
  const installer = Buffer.alloc(1024 * 1024);
  const fd = fs.openSync(exe, "r");
  try { fs.readSync(fd, installer); } finally { fs.closeSync(fd); }
  const i = installer.indexOf("NullsoftInst");
  assert(i > 0);
  const length = installer.readUInt32LE(i + 20) & 0x7fffffff;
  const header = inflateRawSync(installer.subarray(i + 24, i + 24 + length));
  assert(header.includes(Buffer.from(cache + "\\installer.exe", "utf16le")), "Unexpected NSIS installer cache");
}

function pack(root, stage, version, tool, output = path.join(root, version)) {
  const exe = preview(stage, version, output);
  // Even the full fallback must be self-contained.
  const embedded = execFileSync(tool, ["x", "-so", "-bd", exe, path.normalize(model)], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
  assert.equal(sha(embedded), sha(fs.readFileSync(path.join(stage, model))));
  return artifact(output, version, name(version));
}

async function exercise(root, scenario, before, after) {
  const profile = scenario === "warm" ? "legacy" : scenario;
  const cache = path.join(root, profile, "local-app-data/callme-updater");
  fs.mkdirSync(cache, { recursive: true });
  if (scenario === "warm") {
    // Simulate the full installer's one file copy. Reuse the updater's actual
    // downloaded map and EXE from the previous upgrade. No installer is launched.
    fs.renameSync(path.join(cache, "pending", before.filename), path.join(cache, "installer.exe"));
  } else if (scenario === "migration") {
    // The released 0.5.0 NSIS script stored its EXE outside the updater's cache.
    const oldCache = path.join(path.dirname(cache), "lazycall-updater");
    fs.mkdirSync(oldCache);
    fs.copyFileSync(before.exe, path.join(oldCache, "installer.exe"));
  } else if (scenario === "corrupt" || scenario === "changed" || scenario === "reference") {
    const previous = path.join(cache, "installer.exe");
    fs.copyFileSync(before.exe, previous);
    if (scenario === "corrupt") {
      const offset = Math.floor(before.size / 2);
      const byte = Buffer.alloc(1);
      const fd = fs.openSync(previous, "r+");
      try {
        assert.equal(fs.readSync(fd, byte, 0, 1, offset), 1);
        byte[0] ^= 1;
        assert.equal(fs.writeSync(fd, byte, 0, 1, offset), 1);
      } finally { fs.closeSync(fd); }
    }
    fs.writeFileSync(path.join(cache, "current.blockmap"), before.map);
  }
  const bytes = { full: 0, ranges: 0, maps: 0, rangeRequests: 0, missingOldMap: 0, redirects: 0 };
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1").pathname;
    if (url === "/latest.yml") return res.end(after.metadata);
    if (url.endsWith(".blockmap")) {
      const oldMap = url === "/" + after.filename.replace(after.version, before?.version || legacy) + ".blockmap";
      if (oldMap && !before?.map) bytes.missingOldMap++;
      const map = url === "/" + after.filename + ".blockmap" ? after.map : oldMap ? before?.map : null;
      if (!map) return res.writeHead(404).end(); // No published old map on first migration.
      bytes.maps += map.length;
      return res.end(map);
    }
    // Exercise Electron's HTTP redirect handling without contacting a release CDN.
    const target = "/assets/" + after.filename;
    if (url === "/" + after.filename) {
      bytes.redirects++;
      return res.writeHead(302, { location: `http://127.0.0.1:${server.address().port}${target}` }).end();
    }
    if (url !== target) return res.writeHead(404).end();
    const send = (kind, options) => {
      const stream = fs.createReadStream(after.exe, options);
      stream.on("data", chunk => { bytes[kind] += chunk.length; });
      stream.on("error", error => res.destroy(error));
      res.on("close", () => stream.destroy());
      stream.pipe(res);
    };
    if (!req.headers.range) {
      res.writeHead(200, { "content-length": after.size });
      return send("full");
    }
    const range = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range);
    if (!range) return res.writeHead(416).end();
    const start = Number(range[1]), end = Number(range[2]);
    if (start > end || end >= after.size) return res.writeHead(416).end();
    bytes.rangeRequests++;
    res.writeHead(206, { "accept-ranges": "bytes", "content-length": end + 1 - start,
      "content-range": `bytes ${start}-${end}/${after.size}` });
    send("ranges", { start, end });
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  try {
    const feed = "http://127.0.0.1:" + server.address().port;
    const result = await runScenario(root, profile, { feed, download: true, differential: true, version: before?.version || legacy });
    assert.equal(result.afterDownload?.state, "downloaded", result.updaterError || JSON.stringify(result.afterCheck));
    assert.equal(result.afterDownload.version, after.version);
    const sha512 = await digest(path.join(cache, "pending", after.filename));
    assert.equal(sha512, after.sha512);
    assert.equal(sha(gunzipSync(fs.readFileSync(path.join(cache, "current.blockmap")))), sha(gunzipSync(after.map)));
    assert(bytes.maps >= after.map.length);
    assert(bytes.redirects > 0);
    const transferred = bytes.full + bytes.ranges + bytes.maps;
    console.log(JSON.stringify({ scenario, ...bytes, transferred, fullSize: after.size, sha512 }));
    if (scenario === "warm" || scenario === "changed" || scenario === "reference") {
      assert.equal(bytes.full, 0);
      assert.equal(bytes.maps, after.map.length, "Expected cached old map");
      assert(bytes.ranges > 0 && transferred < after.size);
    } else {
      assert.equal(bytes.full, after.size);
      if (scenario === "migration") {
        assert(bytes.missingOldMap > 0, "Expected 404 for the unpublished old block map");
        assert.equal(bytes.ranges, 0);
      }
      if (scenario === "corrupt") assert(bytes.ranges > 0, "Expected failed reconstruction before fallback");
    }
    return bytes;
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function main() {
  assert.equal(process.platform, "win32");
  const [mode, input, ...extra] = process.argv.slice(2);
  if (mode === "--prepackaged" && input && !extra.length) {
    const release = fs.realpathSync(path.join(project, "release"));
    assert.equal(release, path.join(fs.realpathSync(project), "release"));
    const stage = fs.realpathSync(input);
    assert(stage.startsWith(release + path.sep) && path.basename(stage) === "win-unpacked");
    const files = fs.readdirSync(stage, { recursive: true, withFileTypes: true });
    assert(files.every(file => file.isFile() || file.isDirectory()), "Expected a stage without links");
    assert(!fs.existsSync(path.join(stage, "resources/codex")), "Use a public stage");
    assert(fs.statSync(path.join(stage, "resources/whisper/ggml-large-v3-turbo-q5_0.bin")).size > 0);
    const asar = path.join(stage, "resources/app.asar");
    const info = JSON.parse(require("@electron/asar").extractFile(asar, "package.json"));
    assert(info.name === "lazycall" && /^\d+\.\d+\.\d+$/.test(info.version));
    const output = path.join(release, "differential-preview-" + info.version);
    // Never overwrite an earlier preview or preseed the normal solid 7z payload.
    preview(stage, info.version, output);
    const { exe, size, map } = await artifact(output, info.version, name(info.version));
    console.log(JSON.stringify({ exe, bytes: size, map: map.length }));
    return;
  }
  assert(!extra.length && (mode === "--candidate" ? input : !input && (!mode || mode === "--released-asars")),
    "Use no arguments, --released-asars, --prepackaged <win-unpacked> or --candidate <release-directory>");
  const base = path.join(project, "test-results");
  fs.mkdirSync(base, { recursive: true });
  const parent = fs.realpathSync(base);
  assert.equal(parent, path.join(fs.realpathSync(project), "test-results"));
  const root = fs.mkdtempSync(path.join(parent, "delta-nsis-"));
  try {
    if (mode === "--candidate") {
      const version = require("../package.json").version;
      assert(/^\d+\.\d+\.\d+$/.test(version) && version !== "0.5.0");
      const candidate = await artifact(input, version, `LazyCall-Setup-${version}.exe`);
      verifyInstallerCache(candidate.exe, "callme-updater");
      const exe = path.join(project, "release/publish-0.5.0/LazyCall-Setup-0.5.0.exe");
      assert.equal(await digest(exe), "ehtU88DPnTCDux2XsYN0HXzqrd7pRDTwX0UoPici+yHv6RJN+4urxfSlIBDxcni5dqdliIg3UEPZ5GFRKxjtKw==");
      verifyInstallerCache(exe, "lazycall-updater");
      await exercise(root, "migration", { exe, version: "0.5.0" }, candidate);
      // Counterfactual only. The published 0.5.0 did not use this package format.
      const reference = await artifact(path.join(project, "release/differential-preview-0.5.0"), "0.5.0", name("0.5.0"));
      await exercise(root, "reference", reference, candidate);
      return;
    }
    const tool = await getPath7za();
    const stage = path.join(root, "win-unpacked");
    fs.mkdirSync(path.join(stage, "resources/whisper"), { recursive: true });
    fs.writeFileSync(path.join(stage, "SpeechTest.exe"), "MZ synthetic, not executable");
    const speechModel = path.join(stage, model);
    if (mode === "--released-asars") {
      // Retain a small, fixed input, not a second copy of the bundled speech model.
      const sample = Buffer.alloc(4 * 1024 * 1024);
      const original = path.join(project, "release/public-review/win-unpacked/resources/whisper/ggml-large-v3-turbo-q5_0.bin");
      const fd = fs.openSync(original, "r");
      try { assert.equal(fs.readSync(fd, sample), sample.length); } finally { fs.closeSync(fd); }
      assert.equal(fingerprint(sample), "f68dd2d4f096124bfb0ab301a725cb77ad115e8f59f6b08bd778d69373eea20d");
      fs.writeFileSync(speechModel, sample);
    } else {
      fs.writeFileSync(speechModel, randomBytes(4 * 1024 * 1024));
    }
    fs.writeFileSync(path.join(stage, "resources/whisper/runtime.bin"), randomBytes(1024 * 1024));
    const app = path.join(stage, "resources/app.asar");
    function source(version) {
      if (mode !== "--released-asars") return "synthetic app " + version;
      const exe = path.join(project, `release/publish-${version}/LazyCall-Setup-${version}.exe`);
      const bytes = execFileSync(tool, ["x", "-so", "-bd", exe, "resources\\app.asar"], { windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
      assert.equal(fingerprint(bytes), version === "0.4.0"
        ? "99fd671b0243f010818fe1930a7f47f90c9016ab0455be36bdac1fc4d506a59e"
        : "78c670302af18c24ddd1d452d0ece4da9c3257e1d15f066cced21e84fe8b5902");
      return bytes;
    }
    fs.writeFileSync(app, source("0.4.0"));
    const before = await pack(root, stage, old, tool);
    fs.writeFileSync(app, source("0.5.0"));
    const after = await pack(root, stage, next, tool);
    await exercise(root, "legacy", null, before);
    const warm = await exercise(root, "warm", before, after);
    if (mode === "--released-asars") return;
    await exercise(root, "empty", before, after);
    await exercise(root, "corrupt", before, after);
    fs.writeFileSync(path.join(stage, model), randomBytes(4 * 1024 * 1024));
    const changed = await pack(root, stage, next, tool, path.join(root, "different-model"));
    const update = await exercise(root, "changed", before, changed);
    assert(update.ranges > warm.ranges, "A new model must be fetched even at the same size");
  } finally {
    assert.equal(path.dirname(fs.realpathSync(root)), parent);
    fs.rmSync(root, { force: true, recursive: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
