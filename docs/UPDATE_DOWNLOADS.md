# Windows update download study

[Русский](UPDATE_DOWNLOADS.ru.md) | [Tracking issue #10](https://github.com/IgorMonkey/LazyCall/issues/10)

**Decision for 0.6.0.** Publish a non-solid full installer with an uncompressed ASAR and a matching block map. Keep the compact solid archive for web setup. The first upgrade from 0.5.0 requires the whole EXE. Subsequent upgrades can reuse unchanged blocks, including the model. Defer a separate runtime cache.

## Full-size comparison

The local NsisUpdater downloaded the entire 0.6.0 EXE plus its map from a published 0.5.0 baseline (1,112,418,939 bytes). Rebuilding 0.5.0 in the new format for comparison only reduced this to 23 EXE ranges (1,414,414 bytes) plus the map (1,162,024 bytes), or 2,576,438 bytes total. Both reconstructed files matched SHA-512. We counted EXE and map response bodies through a loopback redirect. Savings will vary with the contents of each release.

`node scripts/check-update-deltas.cjs --candidate release/web-installer` uses the retained 0.5.0 comparison build described below and the original installer.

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

## Local NSIS prototype

The [optional experiment](../scripts/check-update-deltas.cjs) uses `nsis.differentialPackage: "store-asar"`, a fresh archive per version and a real Electron NsisUpdater against a loopback server. We found a second obstacle in the released 0.5.0 installer. Its compiled NSIS header points to `lazycall-updater/installer.exe` while the embedded feed tells the updater to look in `callme-updater`. The [preview include](../build/differential-preview.nsh) aligns that path in the disposable installer only and prevents installation.

The first request has no previous block map. The experiment then moves the verified download to the location where NSIS would retain its copy and restarts the fixture with the same profile. The server counts EXE and map response bodies. The check compares the reconstructed file to the expected SHA-512 and extracts the embedded model from the full EXE. The install action remains stubbed.

| Synthetic Windows run, 4 MiB model and 1 MiB runtime | Transferred bytes including maps |
| --- | ---: |
| Old client without a map, first full download | 5,961,006 |
| Next app change, cached installer and map | 157,969 |
| New model with the same length | 4,374,633 |
| Empty cache with both maps available remotely | 5,967,495 |
| Corrupt cached EXE, failed reconstruction followed by full fallback | 6,112,479 |

With the actual 0.4.0 and 0.5.0 ASARs and the first 4 MiB of the original model, the second download took 1,940,845 bytes versus an 18,286,965-byte full fixture. This run omits Electron binaries and most speech resources. Random fixture bytes and build timestamps affect exact totals. Do not extrapolate those savings to a full release.

NSIS and the updater share `callme-updater/installer.exe`. Web setup may cache only the archive. A missing or corrupt base falls back to the full EXE. The updater verifies SHA-512 against `latest.yml`. Download and installation require user action. Installation is blocked during meetings. Offline installation requires a compatible Microsoft VC++ x64 runtime.

## Reproduce locally

Use the pinned Yarn install on Windows with the builder's cached 7-Zip tool. Place each original full EXE at `release/publish-<version>/LazyCall-Setup-<version>.exe`. Reuse the 0.5.0 public stage. If unavailable, point the script at an existing unmodified extraction of the 0.5.0 payload containing `LazyCall.exe`.

```powershell
node scripts/measure-update-downloads.cjs release/public-review/win-unpacked
node scripts/check-updates-desktop.cjs
node scripts/check-update-deltas.cjs
node scripts/check-update-deltas.cjs --released-asars
```

The first command verifies both EXE SHA-512 digests, builds temporary sidecar maps and replays the updater's copy/download plan into a SHA-512 check. It compares staged sizes and CRCs with the packaged inventory, then streams the old speech resources directly from the installer and compares their combined SHA-256 with the new files in the same order. It compresses the app and runtime separately with the release's 7z settings and checks membership. Models are priced as raw files. Temporary archives are removed after measurement.

The second command requires a built main process. It exercises the current updater against a local test server. After an interrupted response at 64 KiB the update cannot be installed. An explicit check and retry reaches a verified download. The install action is stubbed.

The two delta runs require the built main process and cached NSIS tools. The first uses synthetic data. The second additionally requires the original full EXEs and 0.5.0 public stage at the default paths. Both remove their fixtures. To **package only** a full local comparison candidate, run `node scripts/check-update-deltas.cjs --prepackaged release/public-review/win-unpacked`. This optional command retains an EXE, map and metadata in a fresh `release/differential-preview-<version>/` for comparison. Allow several GiB for packaging. Never publish or install these previews. Remove them after comparing the builds.

## Alternative migration for a separate resource cache

1. Ship the first cache-aware client through the current full installer. Before a later app-only replacement, import verified bundled resources into a per-user cache outside the install directory. The experiment established byte compatibility for this pair. Actual NSIS migration, rollback and offline launch still need a clean Windows test with synthetic history, settings and drafts.
2. Pin an authenticated manifest to the app with Windows architecture, CPU/CUDA backend, whisper.cpp version, compatible model format, file sizes and SHA-256 hashes. Accept assets only from the project's HTTPS release origin and approved release redirects. Verify compressed and unpacked contents, reject paths outside the cache and validate every reused file. A checksum supplied by an untrusted download cannot authenticate the publisher.
3. Show the planned bytes before the user chooses to download. Stage into a new directory on the same volume. Resume only if the remote object is unchanged and the range response matches. Otherwise discard the partial file and allow retry. Check free space, validate and smoke-test the new runtime before atomically switching a small version pointer. Retain the previous compatible set for rollback.
4. Require an explicit install action. Block switching during a call, pause, finalization or meeting change. Keep progress and retry visible. Never migrate or remove meeting content as part of cache maintenance. Test missing, tampered and incompatible resources, interrupted writes, rollback and a fully offline reinstall before enabling the new path.
