// Offline Windows release experiment for #10. Never launch, install or modify an installer.
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { crc32, gunzipSync } = require("node:zlib");
const { getPath7za } = require("app-builder-lib/out/toolsets/7zip");
const { compute7zCompressArgs } = require("app-builder-lib/out/targets/archive");
const { buildBlockMap } = require("app-builder-lib/out/targets/blockmap/blockmap");
const { computeOperations, OperationKind } = require("electron-updater/out/differentialDownloader/downloadPlanBuilder");

const root = path.resolve(__dirname, "..");
const stage = path.resolve(process.argv[2] || path.join(root, "release/public-review/win-unpacked"));
const speech = "resources/whisper/";
const model = speech + "ggml-large-v3-turbo-q5_0.bin";
const versions = {
  "0.4.0": "NYmsMHDoF4vpfTX2MD9UyoxIHmx1GTUsrVIY+CnW2NRWKLFGemQ6SpOVluVsNiX9Qbmk6AP/YhWLPljpPkgONQ==",
  "0.5.0": "ehtU88DPnTCDux2XsYN0HXzqrd7pRDTwX0UoPici+yHv6RJN+4urxfSlIBDxcni5dqdliIg3UEPZ5GFRKxjtKw==",
};

function inventory(tool, file) {
  const listing = execFileSync(tool, ["l", "-ba", "-slt", file], { encoding: "utf8", windowsHide: true });
  const files = new Map();
  for (const record of listing.replaceAll("\r", "").split("\n\n")) {
    const name = record.match(/^Path = (.+)$/m)?.[1].replaceAll("\\", "/");
    const crc = record.match(/^CRC = ([\dA-F]{8})$/m)?.[1];
    if (name && crc) files.set(name, { bytes: Number(record.match(/^Size = (\d+)$/m)[1]), crc });
  }
  return files;
}

async function installer(tool, scratch, version) {
  const file = path.join(root, `release/publish-${version}/LazyCall-Setup-${version}.exe`);
  // An explicit output path is essential. The embedded variant would mutate the input.
  const output = path.join(scratch, version + ".blockmap");
  const { size, sha512 } = await buildBlockMap(file, "gzip", output);
  assert.equal(sha512, versions[version], `Expected published installer ${version}`);
  const map = fs.readFileSync(output);
  const files = inventory(tool, file);
  assert(files.has(model));
  return { file, size, files, map: JSON.parse(gunzipSync(map)), mapBytes: map.length };
}

function delta(old, next) {
  const ops = computeOperations(old.map, next.map, { info() {}, warn: console.warn });
  const sha512 = createHash("sha512");
  const buffer = Buffer.allocUnsafe(256 * 1024);
  let download = 0, ranges = 0;
  const previous = fs.openSync(old.file, "r");
  const current = fs.openSync(next.file, "r");
  try {
    for (const { kind, start, end } of ops) {
      const request = kind === OperationKind.DOWNLOAD;
      if (request) {
        download += end - start;
        ranges++;
      }
      for (let offset = start; offset < end;) {
        const n = fs.readSync(request ? current : previous, buffer, 0, Math.min(buffer.length, end - offset), offset);
        assert(n > 0);
        sha512.update(buffer.subarray(0, n));
        offset += n;
      }
    }
  } finally {
    fs.closeSync(previous);
    fs.closeSync(current);
  }
  assert.equal(sha512.digest("base64"), versions["0.5.0"]);
  return { download, ranges, newMap: next.mapBytes, oldMap: old.mapBytes };
}

async function verifyStage(tool, old, next) {
  const files = fs.readdirSync(stage, { recursive: true, withFileTypes: true });
  assert(files.every(file => file.isFile() || file.isDirectory()), "Expected a stage without links");
  const staged = new Map();
  for (const file of files.filter(file => file.isFile())) {
    const source = path.join(file.parentPath, file.name);
    let crc = 0;
    for await (const chunk of fs.createReadStream(source)) crc = crc32(chunk, crc);
    staged.set(path.relative(stage, source).replaceAll("\\", "/"), {
      bytes: fs.statSync(source).size, crc: crc.toString(16).padStart(8, "0").toUpperCase(),
    });
  }
  assert.deepEqual(staged, next.files, "Expected the original 0.5.0 public stage");
  // Check a possible first import by streaming the old installer's resources,
  // in archive order, into a digest. No extraction to disk or user profile.
  const expected = createHash("sha256"), actual = createHash("sha256");
  for (const [file, info] of old.files) {
    if (!file.startsWith(speech)) continue;
    assert.deepEqual(staged.get(file), info);
    for await (const chunk of fs.createReadStream(path.join(stage, file))) expected.update(chunk);
  }
  assert.equal([...old.files.keys()].filter(f => f.startsWith(speech)).length,
    [...staged.keys()].filter(f => f.startsWith(speech)).length);
  const child = spawn(tool, ["x", "-so", "-bd", old.file, "resources\\whisper"], {
    windowsHide: true, stdio: ["ignore", "pipe", "inherit"],
  });
  const done = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });
  for await (const chunk of child.stdout) actual.update(chunk);
  assert.equal(await done, 0);
  assert.equal(actual.digest("hex"), expected.digest("hex"));
}

function archiveSize(tool, scratch, name, include, exclude, expected) {
  const output = path.join(scratch, name + ".7z");
  const args = compute7zCompressArgs("7z", { compression: "maximum", installTimeDecodable: true, dictSize: 32 });
  assert(args.includes("-mx=9"), "Do not override compression settings");
  args[args.indexOf("-mx=9")] = "-mx=7";
  execFileSync(tool, [...args, "-mmt=4", "-bsp0", "-x!" + exclude, output, include], { cwd: stage, windowsHide: true });
  assert.deepEqual(inventory(tool, output), expected, `Unexpected files in ${name} payload`);
  const size = fs.statSync(output).size;
  fs.unlinkSync(output);
  return size;
}

async function main() {
  assert.equal(require("app-builder-lib/package.json").version, "26.18.0");
  assert.equal(require("electron-updater/package.json").version, "6.8.12");
  const tool = await getPath7za();
  const base = path.join(root, "test-results");
  fs.mkdirSync(base, { recursive: true });
  const scratch = fs.mkdtempSync(path.join(fs.realpathSync(base), "update-bytes-"));
  try {
    const old = await installer(tool, scratch, "0.4.0");
    const next = await installer(tool, scratch, "0.5.0");
    const differential = delta(old, next);
    await verifyStage(tool, old, next);
    const app = archiveSize(tool, scratch, "app", ".", "resources\\whisper",
      new Map([...next.files].filter(([file]) => !file.startsWith(speech))));
    const runtime = archiveSize(tool, scratch, "runtime", "resources\\whisper", path.normalize(model),
      new Map([...next.files].filter(([file]) => file.startsWith(speech) && file !== model)));
    const modelBytes = next.files.get(model).bytes;
    console.log(JSON.stringify({
      full: next.size, differential,
      splitPayloads: { app, runtime, model: modelBytes, empty: app + runtime + modelBytes,
        missingModel: app + modelBytes, missingRuntime: app + runtime },
    }, null, 2));
  } finally {
    for (const file of ["0.4.0.blockmap", "0.5.0.blockmap", "app.7z", "runtime.7z"]) {
      fs.rmSync(path.join(scratch, file), { force: true });
    }
    fs.rmdirSync(scratch);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
