// Opt-in Windows benchmark. Uses the real queue and CPU server, never a microphone or provider.
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { createReadStream } = require("node:fs");
const { mkdtemp, readFile, writeFile, unlink, rmdir, stat } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");
const { Whisper } = require("../dist-electron/whisper");

const runtime = path.resolve("runtime/whisper");
const work = path.resolve("test-results/whisper-cpu");
const models = {
  "ggml-large-v3-turbo-q5_0.bin": "394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2",
  "ggml-base-q5_1.bin": "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898",
  "ggml-small-q5_1.bin": "ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb"
};
const samples = {
  ru: ["Ирина, проверь права доступа перед поиском заявки.", "Номер заявки сорок два.",
    "Сервер вернул ошибку, повторите запрос к базе данных.", "Да.", "Я обновлю контракт API до пятницы."],
  en: ["Alex, check permissions before searching for the ticket.", "Ticket number forty two.",
    "The server returned an error. Retry the database query.", "Yes.", "I will update the API contract by Friday."]
};

function powershell(command, env = {}) {
  return execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference='Stop';" + command],
    { windowsHide: true, encoding: "utf8", env: { ...process.env, ...env }, maxBuffer: 4 * 1024 * 1024 }).trim();
}

function fixtures(language) {
  // Raw signed 16-bit, 16 kHz, mono. Never send text or audio off the machine.
  const pcm = powershell(`
    Add-Type -AssemblyName System.Speech
    $voice=New-Object System.Speech.Synthesis.SpeechSynthesizer
    $voice.SelectVoice($env:VOICE)
    $format=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
    foreach($line in ($env:LINES|ConvertFrom-Json)) {
      $stream=New-Object System.IO.MemoryStream
      $voice.SetOutputToAudioStream($stream,$format)
      $voice.Speak($line)
      $voice.SetOutputToNull()
      [Convert]::ToBase64String($stream.ToArray())
      $stream.Dispose()
    }
    $voice.Dispose()`, { VOICE: language === "ru" ? "Microsoft Irina Desktop" : "Microsoft Zira Desktop",
    LINES: JSON.stringify(samples[language]) }).split(/\r?\n/).map(line => Buffer.from(line, "base64"));
  const noise = Buffer.alloc(64000);
  let seed = 42;
  for (let i = 0; i < noise.length; i += 2) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise.writeInt16LE((seed >>> 20) - 2048, i);
  }
  const noisy = Buffer.from(pcm[0]);
  for (let i = 0; i < noisy.length; i += 2) {
    const mixed = noisy.readInt16LE(i) + noise.readInt16LE(i % noise.length);
    noisy.writeInt16LE(Math.max(-32768, Math.min(32767, mixed)), i);
  }
  return [...pcm, noisy, Buffer.alloc(64000), noise];
}

function words(line) {
  return line.toLowerCase().replace(/\b42\b/g, /[а-я]/i.test(line) ? "сорок два" : "forty two").match(/[\p{L}\p{N}]+/gu) ?? [];
}

function errors(expected, actual) {
  const row = Array.from({ length: actual.length + 1 }, (_, i) => i);
  for (const word of expected) {
    let diagonal = row[0]++;
    for (let j = 1; j < row.length; j++) {
      const old = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + Number(actual[j - 1] !== word));
      diagonal = old;
    }
  }
  return row.at(-1);
}

async function serial(engine, language, clips) {
  const rows = [];
  let total = 0, edits = 0, inference = 0, audio = 0;
  for (const [i, pcm] of clips.entries()) {
    const expected = samples[language][i === 5 ? 0 : i] ?? "";
    let text = "", elapsed;
    engine.onText = async (_, result) => { text = result; };
    const started = performance.now();
    engine.onStatus = status => { if (!status.pending) elapsed = performance.now() - started; };
    engine.enqueue({ source: "self", startMs: 0, endMs: pcm.length / 32, pcm });
    await engine.drain();
    if (elapsed === undefined) throw Error("Incomplete serial inference");
    const distance = errors(words(expected), words(text));
    if (expected) {
      edits += distance;
      total += words(expected).length;
      inference += elapsed;
      audio += pcm.length / 32;
    }
    rows.push({ audioMs: Math.round(pcm.length / 32), ms: Math.round(elapsed), text, edits: distance });
  }
  return { rows, edits, words: total, rtf: +(inference / audio).toFixed(3) };
}

async function simultaneous(engine, pcm) {
  // Repeat the same short answer on both channels to isolate queue pressure.
  const interval = 1500, pairs = 40, started = performance.now();
  if (pcm.length / 32 > interval) throw Error("Voice clip exceeds replay interval");
  const latency = [], depth = [];
  let peak = 0;
  engine.onText = async job => { latency.push(Math.round(performance.now() - started - job.endMs)); };
  engine.onStatus = status => { peak = Math.max(peak, status.pending); };
  for (let i = 1; i <= pairs; i++) {
    const endMs = i * interval;
    await sleep(Math.max(0, started + endMs - performance.now()));
    depth.push(engine.status.pending);
    for (const source of ["self", "remote"]) {
      engine.enqueue({ source, startMs: endMs - pcm.length / 32, endMs, pcm });
    }
  }
  const stop = performance.now();
  const atStop = engine.status.pending;
  await engine.drain();
  return { pairs, interval, depth, peak, atStop, dropped: engine.status.dropped, remaining: engine.status.pending,
    drainMs: Math.round(performance.now() - stop), emitted: latency.length, latency };
}

async function main() {
  const manifest = JSON.parse(await readFile(path.join(runtime, "manifest.json"), "utf8"));
  const clips = { ru: fixtures("ru"), en: fixtures("en") };
  const report = { cpu: os.cpus()[0].model.trim(), logicalCpus: os.cpus().length, ram: os.totalmem(), windows: os.release(),
    node: process.version, runtime: manifest.release, results: [] };
  const dir = await mkdtemp(path.join(work, "run-"));
  const config = path.join(dir, "manifest.json");
  try {
    for (const [name, digest] of Object.entries(models)) {
      const file = path.join(name === manifest.model ? runtime : work, name);
      const hash = createHash("sha256");
      for await (const chunk of createReadStream(file)) hash.update(chunk);
      if (hash.digest("hex") !== digest) throw Error("Invalid SHA-256 for " + name);
      await writeFile(config, JSON.stringify({
        cpu: path.relative(dir, path.join(runtime, manifest.cpu)), model: path.relative(dir, file), cuda: ""
      }));
      const result = { name, digest, bytes: (await stat(file)).size };
      for (const language of ["ru", "en"]) {
        const engine = new Whisper(dir);
        const failures = new Map();
        engine.onError = message => failures.set(message, (failures.get(message) ?? 0) + 1);
        try {
          engine.preferences = { ...engine.preferences, compute: "cpu", language };
          const start = performance.now();
          await engine.start();
          const startupMs = Math.round(performance.now() - start);
          if (engine.status.backend !== "CPU") throw Error("Expected CPU backend");
          const scores = await serial(engine, language, clips[language]);
          if (failures.size) throw Error(failures.keys().next().value);
          console.log(name, language, startupMs, JSON.stringify(scores));
          if (language === "ru") result.stream = await simultaneous(engine, clips.ru[3]);
          const peakBytes = Number(powershell(`(Get-Process -Id ${engine.child.pid}).PeakWorkingSet64`));
          result[language] = { startupMs, ...scores, peakBytes, failures: Object.fromEntries(failures) };
        } finally { engine.close(); }
      }
      report.results.push(result);
      console.log(name, JSON.stringify(result.stream));
      await writeFile(path.join(work, "report.json"), JSON.stringify(report, null, 2) + "\n");
    }
  } finally {
    await unlink(config).catch(e => { if (e.code !== "ENOENT") throw e; });
    await rmdir(dir);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
