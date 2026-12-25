# CPU speech recognition on Windows

[Русский](WHISPER_BENCHMARK.ru.md)

**Keep the bundled model as the default.** Base Q5_1 is a candidate for an optional fast CPU mode. It kept pace with both channels in this stress run, but corrupted the Russian API deadline and invented names during a no-speech probe. Small Q5_1 recovered more words than Base in Russian but still lost the API term. Show this trade-off before a user chooses a smaller download. Require explicit selection, check the digest and free space, and retain a way back to the bundled weights.

## Results on 2026-12-25

One Windows 11 x64 desktop (10.0.26100), AMD Ryzen 7 7800X3D, 8 cores / 16 threads, 31.1 GiB usable RAM, Node 24.13.0, whisper.cpp v1.9.2, CPU only. Values in pairs are **Russian first, then English**. Each model ran once per language. Test a lower-power laptop, varied voices and a longer call before making hardware-specific recommendations.

| Model | Startup (ms) | First text (ms) | RTF | Edits / words | Peak MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Large v3 Turbo Q5_0 | 825 / 528 | 8768 / 8604 | 2.291 / 2.604 | 3/33, 0/38 | 745 |
| Base Q5_1 | 269 / 269 | 473 / 508 | 0.124 / 0.154 | 10/33, 0/38 | 190 |
| Small Q5_1 | 270 / 264 | 1961 / 1911 | 0.508 / 0.570 | 6/33, 0/38 | 420 |

| Model | Peak pending | Pending at stop | Texts emitted | Queue evictions | Drain (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Large v3 Turbo Q5_0 | 5 | 5 | 9 | 69 | 20030 |
| Base Q5_1 | 2 | 2 | 80 | 0 | 1061 |
| Small Q5_1 | 5 | 5 | 37 | 43 | 8351 |

**What was lost.** Before the first four bursts, Large had 0, 2, 4 and 5 jobs pending. Base cleared its backlog before every pair. Small rose from 0 to 4 by the fourth burst. Queue evictions are the engine’s `dropped` counter, so they exclude cancellation at stop. Only Large hit the drain deadline. Its 80 inputs yielded nine texts and 69 queue evictions, leaving two without text. The timeout and abort were logged. The callbacks cannot distinguish an empty decode from discarded work for each missing item individually.

**What was mistranscribed.** All three preserved both names and 42 in the clean examples and produced the expected English speech after normalization. Small substituted “№” for “Номер”, counted here as one missing word despite equivalent meaning. Both smaller models mangled the Russian API phrase. Base also merged two database words and added spurious words under noise. Large changed singular/plural forms. In Russian, silence and noise prompted fictitious credits, music or a continuation announcement. English silence prompted a thank-you from Large and English noise a water sound description from Small.

**Interference.** These are wall-clock observations on a shared workstation. Another idle recognizer was present. Only the benchmark server’s PID was used for memory. Models ran sequentially, but background CPU and disk use were not isolated or subtracted. Repeat on a quiet machine with the same power plan and alternate model order before interpreting small timing differences.

## Reproduce

On Windows x64, install Node.js 24 and the Microsoft Irina Desktop and Microsoft Zira Desktop speech voices. Use the same [development runtime](BUILD.md) and run these commands from the repository root. The two optional downloads total about 238 MiB. The benchmark checks each model's SHA-256 before loading it. It writes one local report to `test-results/whisper-cpu/report.json`, replacing any previous run. Reuse those two model files for repeat runs. Remove them when finished if no other process needs them.

```powershell
corepack yarn install --immutable
corepack yarn build
# Run corepack yarn setup:whisper first if runtime/whisper is missing.
$root = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1'
$dir = New-Item -ItemType Directory -Force -Path test-results/whisper-cpu
foreach ($model in 'ggml-base-q5_1.bin', 'ggml-small-q5_1.bin') {
  $dest = Join-Path $dir.FullName $model
  if (!(Test-Path -LiteralPath $dest)) {
    curl.exe --fail --location --proto '=https' --retry 2 "$root/$model" --output $dest
    if ($LASTEXITCODE) { throw "Download failed for $model" }
  }
}
node scripts/benchmark-whisper.cjs
```

[Upstream multilingual models](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md) and [pinned model files](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1).

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| ggml-large-v3-turbo-q5_0.bin | 574041195 | `394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2` |
| ggml-base-q5_1.bin | 59707625 | `422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898` |
| ggml-small-q5_1.bin | 190085487 | `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb` |

## Measurement boundaries

- [The benchmark](../scripts/benchmark-whisper.cjs) starts the production [Whisper queue](../src/whisper.ts) with a temporary manifest and the normal six-thread CPU server. It uses no microphones or provider accounts. Each language starts a new server. Startup includes the HTTP readiness probe. Hashing reads the weights first, so these are warm filesystem measurements.
- Windows synthesizes 16 kHz mono PCM from five phrases per language. They cover permissions, a name, ticket 42, database errors, a short reply and an API deadline. The first phrase repeats with seeded white noise. Two seconds of silence and two seconds of noise test false speech separately. The benchmark bypasses the capture gate, so these negative controls do not estimate false positives in real calls.
- First result measures elapsed time after submitting a complete clip. It excludes speech duration and capture buffering. Real-time factor (RTF) divides total serial processing time by the duration of the six speech clips. Below 1 means faster than one continuous audio stream at this phrase mix. The memory column is the highest Windows peak working set across both server processes. It excludes Electron.
- Error rate is word insertions, deletions and substitutions divided by reference words across the six clips. Ignore case and punctuation, and normalize 42 to spoken words. Repeated content and two synthetic voices limit accuracy comparisons.
- The one-minute stress run submits the same 1.15 s Russian reply to both channels every 1.5 s. This intentionally heavy overlap probes the production queue, including the four waiting slots and 20 s stop budget. The maximum queue includes the active job. The report retains queue depth before each burst, submitted-to-result latency for emitted text, and failure messages. Intentionally discarded enqueues and unfinished work at stop are counted separately. No fake clock or CI timing threshold is involved.
