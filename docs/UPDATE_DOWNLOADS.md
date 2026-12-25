# Windows update download study

[Русский](UPDATE_DOWNLOADS.ru.md) | [Tracking issue #10](https://github.com/IgorMonkey/LazyCall/issues/10)

**Recommendation for review.** Keep the full installer as the offline option and the upgrade path for old clients. Prototype a separate cache for verified speech resources. With the same model and runtime, the measured application archive is 108.1 MiB. The current installer is 919.9 MiB. No release format, feed or installation path has changed. A maintainer decision is required before switching formats.

## What we measured

On Windows x64, compare the published [0.4.0](https://github.com/IgorMonkey/LazyCall/releases/tag/v0.4.0) and [0.5.0](https://github.com/IgorMonkey/LazyCall/releases/tag/v0.5.0) installers. Electron and LazyCall both changed. All 43 Whisper resources matched. The first row is the actual full download. Other rows are projected payload bytes from local files, excluding network headers, retries, release metadata and any future bootstrap. They do not measure a deployed cache.

| Scenario | Bytes | Basis |
| --- | ---: | --- |
| Published upgrade, including the first update on an old client | 964,541,720 | Full EXE |
| Block maps added to the same EXEs, old map cached | 942,425,249 | 941,423,025 in 1,339 ranges and a 1,002,224-byte new map |
| Same experiment, old map also fetched | 943,431,702 | Adds 1,006,453 bytes |
| App update, verified runtime and model available | 113,301,063 | App 7z only |
| Switch to multilingual base Q5_1 while updating the app | 173,008,688 | App and [59,707,625-byte model](https://huggingface.co/ggerganov/whisper.cpp/blob/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base-q5_1.bin) |
| Model missing or corrupt | 687,342,258 | App and original 574,041,195-byte model |
| Runtime missing or corrupt | 450,978,453 | App and 337,677,390-byte runtime archive |
| Empty cache, no usable installation | 1,025,019,648 | App, runtime and original raw model. Prefer the smaller full EXE here. |

The [build script](../scripts/build-web-installer.cjs) packs one solid archive and reuses it for both installers. A tiny change can invalidate many compressed blocks. The range experiment saved 2.3% with a cached map. It does **not** predict the savings of a fresh pair of non-solid builds. The [v26 NSIS options](https://www.electron.build/v26/docs/nsis/#differentialpackage) also allow a stored ASAR. Compare two such builds before committing to a cache with its own migration and trust requirements.

We checked the installed `app-builder-lib` 26.18.0 and `electron-updater` 6.8.12 against the [v26 update guide](https://www.electron.build/v26/docs/features/auto-update/). The full NSIS path can try differential download even though LazyCall disables web updates. It needs a cached installer, both maps and the new file size. The published releases have no maps and omit the size in `latest.yml`. A missing map or failed reconstruction falls back to a full download. A corrupt cached installer can therefore cost both the attempted delta and the full download. Existing published assets are immutable.

## Reproduce locally

Use the pinned Yarn install on Windows with the builder's cached 7-Zip tool. Place each original full EXE at `release/publish-<version>/LazyCall-Setup-<version>.exe`. Reuse the 0.5.0 public stage. If unavailable, point the script at an existing unmodified extraction of the 0.5.0 payload containing `LazyCall.exe`.

```powershell
node scripts/measure-update-downloads.cjs release/public-review/win-unpacked
node scripts/check-updates-desktop.cjs
```

The first command verifies both EXE SHA-512 digests, builds temporary sidecar maps and replays the updater's copy/download plan into a SHA-512 check. It compares staged sizes and CRCs with the packaged inventory, then streams the old speech resources directly from the installer and compares their combined SHA-256 with the new files in the same order. It compresses the app and runtime separately with the release's 7z settings and checks membership. Models are priced as raw files. Temporary archives are removed after measurement.

The second command requires a built main process. It exercises the current updater against a local test server. After an interrupted response at 64 KiB the update cannot be installed. An explicit check and retry reaches a verified download. The install action is stubbed.

## Proposed migration and remaining checks

1. Ship the first cache-aware client through the current full installer. Before a later app-only replacement, import verified bundled resources into a per-user cache outside the install directory. The experiment established byte compatibility for this pair. Actual NSIS migration, rollback and offline launch still need a clean Windows test with synthetic history, settings and drafts.
2. Pin an authenticated manifest to the app with Windows architecture, CPU/CUDA backend, whisper.cpp version, compatible model format, file sizes and SHA-256 hashes. Accept assets only from the project's HTTPS release origin and approved release redirects. Verify compressed and unpacked contents, reject paths outside the cache and validate every reused file. A checksum supplied by an untrusted download cannot authenticate the publisher.
3. Show the planned bytes before the user chooses to download. Stage into a new directory on the same volume. Resume only if the remote object is unchanged and the range response matches. Otherwise discard the partial file and allow retry. Check free space, validate and smoke-test the new runtime before atomically switching a small version pointer. Retain the previous compatible set for rollback.
4. Require an explicit install action. Block switching during a call, pause, finalization or meeting change. Keep progress and retry visible. Never migrate or remove meeting content as part of cache maintenance. Test missing, tampered and incompatible resources, interrupted writes, rollback and a fully offline reinstall before enabling the new path.
