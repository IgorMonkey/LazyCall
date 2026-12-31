# macOS Support Feasibility

- Source and documentation audit at `5567a3fdda7928965aa2b3a4449a2aa99b0be336`
- LazyCall `0.7.0`, Electron `45.8.2`, electron-builder `26.18.0`

This document is a feasibility assessment, not a macOS support announcement. No Mac hardware, macOS permission flow, native runtime, signed package, or updater has been exercised as part of this audit.

## Recommendation

Start with **Apple Silicon (arm64), macOS 14.2 or later**, and keep CPU transcription as the guaranteed fallback. Treat Metal acceleration as an optional backend that must be detected and measured. Defer Intel Macs and older macOS versions until the first hardware-backed release is stable.

The 14.2 baseline is deliberate: Electron 45 uses Apple's CoreAudio Tap path for system-audio capture on macOS 14.2+, and that path has a specific privacy key and permission. Supporting earlier versions would require a separate, explicitly tested capture matrix rather than assuming that the same audio path works.

| Area | First supported target proposal | Not yet established |
|---|---|---|
| OS | macOS 14.2+ | Older macOS releases |
| CPU | Apple Silicon arm64 | Intel x64 |
| Screen | Electron desktop/window capture with native consent | Permission/revocation behavior on real devices |
| Meeting audio | CoreAudio Tap via Electron's display-capture path | Reliable capture after denial, revocation, sleep and device changes |
| Microphone | Existing Web API capture with macOS privacy usage text | Device routing and permission recovery |
| Speech | CPU fallback; optional Metal on Apple Silicon | Packaged runtime, backend detection and performance |
| Assistant | User-installed native Codex CLI, isolated LazyCall profile | Native discovery and supported Codex package layout |
| Distribution | Signed and notarized DMG; ZIP for updates | Signing identity, notarization credentials and update continuity |

## Source audit

### 1. Screen, microphone and system audio

Current flow:

- `src/main.ts` lists `window` and `screen` sources with `desktopCapturer.getSources()`.
- `setDisplayMediaRequestHandler()` resolves the user's selected source and returns `{ video: source, audio: "loopback" }`.
- `src/renderer/capture.ts` requests `getUserMedia()` for the microphone, then `getDisplayMedia({ video, audio: true })` for the selected meeting source.
- The renderer routes microphone PCM to the local `self` channel and display audio to `remote`. It already listens for `mute` and `ended`, and checks `readyState` when attaching/resuming tracks.

This is a useful starting point, but the current error messages and permission assumptions are Windows-oriented. `src/main.ts` does not currently use Electron's `systemPreferences.getMediaAccessStatus()` to explain macOS screen/microphone consent.

**macOS-specific requirements:**

- Screen capture requires user consent on macOS 10.15+. The user may need to grant or restore permission in System Settings → Privacy & Security → Screen Recording / Screen & System Audio Recording (the label varies by macOS release). Electron can report screen status with `getMediaAccessStatus("screen")`, but `askForMediaAccess()` only requests microphone or camera access; it cannot grant screen or system-audio permission.
- Microphone access requires a microphone usage description in the app's Info.plist and the normal macOS permission flow.
- On macOS 14.2+, Electron's system-audio capture requires `NSAudioCaptureUsageDescription`. Electron documents an important failure mode: if permission is missing or denied, the returned audio track can already be `ended` and deliver no samples, without a JavaScript error.
- Electron 45 uses CoreAudio Tap by default on macOS 14.2+. The former `MacCatapLoopbackAudioForScreenShare` opt-out flag was removed in Electron 45; do not add it as a workaround or assume the older ScreenCaptureKit path will be used as fallback.
- Permission prompts belong to the responsible packaged app. During unpackaged development, macOS may attribute system-audio permission to the terminal or IDE that launched Electron.

**Required implementation work:**

1. Add macOS Info.plist usage descriptions through the electron-builder `mac.extendInfo` configuration. Wording must explain that LazyCall captures meeting audio locally for transcription; do not imply that it only captures the selected app's audio.
2. Add a platform-aware permission/status preflight. Use `getMediaAccessStatus("screen")` and `getMediaAccessStatus("microphone")` where applicable; use `askForMediaAccess("microphone")` only for the microphone request. Explain when the user must open System Settings. Do not present an app-level button as if it can silently grant screen/system-audio permission; Electron does not expose an equivalent `askForMediaAccess` request for either.
3. Inspect every returned display audio track immediately. Treat `readyState === "ended"`, missing tracks, and a track that ends during capture as distinct observable failure states. Keep the existing ended/mute listeners and add tests for the already-ended-at-acquisition case.
4. Keep screen video and system audio capability separate in UI and diagnostics. A valid video track is not evidence that system audio is available.
5. Test permission denial, later grant, revocation in System Settings, source cancellation, source closure, stop/restart, sleep/wake, and output-device changes on a real Mac.
6. Confirm whether the selected window's audio is isolated. Do not claim that it is: the current product already documents that system loopback can include other apps on the same output route.

### 2. Capture adapter and source selection

The current source selector is built around Electron's desktop-capture source IDs and a Windows-style "meeting window" mental model. Keep the renderer-facing contract stable where possible, but move platform-specific enumeration, permission checks and acquisition behind a small capture adapter.

Proposed responsibilities:

- `listSources()`: return stable session-local IDs, display names, thumbnails and source type.
- `checkPermissions()`: report screen, microphone and system-audio states separately.
- `acquire(sourceId)`: return video and optional system-audio tracks with explicit capability information.
- `explainFailure(reason)`: map OS permission denial, ended audio, missing source, busy source and user cancellation to truthful UI guidance.

Do not persist a desktop-capture source ID across app launches; refresh the source list before each new capture and recovery attempt. The current main-process check already re-resolves the selected ID against a fresh source list, which should be preserved.

### 3. Codex discovery and process isolation

Current constraints in `src/codex-runtime.ts`:

- The bundled executable is hard-coded to `codex.exe` under `x86_64-pc-windows-msvc`.
- Discovery checks Windows npm, AppData, LocalAppData, Program Files and Windows PATH locations.
- Executable inspection requires a `.exe` extension and a 64-bit Windows PE header.
- The version-probe environment allowlist contains Windows-only variables.

`src/codex-provider.ts` already creates a separate `CODEX_HOME`, launches with `shell: false`, and disables optional tools/features. Preserve this security boundary.

**Proposed macOS behavior:**

- Support an explicitly selected native Codex executable and a short allowlist of known absolute locations, such as the user's npm/Homebrew/local-bin prefixes. Avoid recursive disk scans and shell-based discovery.
- Validate that the executable is a Mach-O binary for the running architecture (arm64 in the first release), then run `--version` with a bounded timeout and output limit.
- Build the process environment from a minimal POSIX allowlist (for example `PATH`, `HOME`, `TMPDIR`, locale variables and `CODEX_HOME`). Do not copy arbitrary shell secrets or another application's authentication store.
- Keep LazyCall's separate Codex profile. A user may need to sign in to that profile; do not import `~/.codex/auth.json` or silently reuse another app's credentials.
- Keep `shell: false`, explicit executable paths, bounded output, cancellation and the existing app-server protocol checks.

Do not assume the Windows npm package layout or executable inspection can be reused for macOS. Confirm the official package names, archive integrity metadata and executable paths for arm64 before bundling anything. A user-installed native CLI is the lower-risk first milestone.

### 4. Whisper runtime

The current setup is Windows-only:

- `scripts/setup-whisper.mjs` exits unless the host is Windows x64.
- It downloads Windows ZIP assets for CPU and CUDA, searches for `whisper-server.exe`, and uses Windows archive/runtime dependencies.
- `src/whisper.ts` reads a CPU/CUDA manifest and reports only CPU or CUDA backends.
- `package.json` packages `.exe` and `.dll` files from the Windows runtime layout.

The upstream whisper.cpp project lists macOS Intel and Arm support and Apple Silicon acceleration through Metal. That upstream capability does not mean LazyCall's current Windows binaries, manifest or UI already support it.

**Recommended first implementation:**

1. Pin a whisper.cpp release and build a native arm64 CPU runtime from source using a reproducible macOS build job.
2. Add an optional Metal-enabled arm64 build only after CPU packaging and correctness tests pass.
3. Keep CPU available as a fallback if Metal initialization or inference fails.
4. Extend the runtime manifest with explicit platform, architecture, executable path, model hash and supported backends. Reject mismatched artifacts before launching.
5. Update backend detection and status types so Metal is never reported merely because a Metal binary was packaged. Confirm the actual backend from the runtime's supported output or a dedicated capability probe.
6. Measure cold start, model load, memory use and transcription throughput on representative Apple Silicon hardware using synthetic audio. Compare CPU and Metal with the same model and input.
7. Defer CUDA on macOS; it is not part of the proposed first-release matrix.

### 5. Packaging, signing and updates

The current `package.json` configures Windows `dir` and NSIS targets, an `.ico` icon, and Windows-only Whisper/Codex resource filters. The setup and release scripts invoke Windows tools such as `tar.exe`, PowerShell and NSIS. Since this audit, pull request checks have moved to self-hosted Linux runners. Packaging and upgrade checks still require Windows x64. No workflow validates macOS yet.

A macOS release needs a separate packaging path:

- Add a macOS `.icns` app icon and explicit bundle identifier. Keep the identifier stable after first release because it determines app identity and user-data paths.
- Produce a DMG for direct installation and a ZIP artifact for the updater.
- Include the microphone and system-audio Info.plist descriptions. Add only the entitlements actually required by the app; do not copy broad entitlements from unrelated Electron projects.
- Sign the app and nested Electron helpers with a Developer ID Application identity, enable the required hardened-runtime settings, notarize, and staple the ticket before publishing.
- Keep signing/notarization credentials in protected release-only CI secrets or a protected environment. Fork and pull-request workflows must never receive them.
- Verify the final app signature, Gatekeeper assessment and stapled ticket on the produced artifact.
- Keep the same Apple Team ID for future releases. electron-updater's macOS update flow relies on a matching signing identity/team; changing teams can prevent in-place updates.
- Add a macOS build/test job on a real macOS runner. Cross-compiling from Windows is not a substitute for validating signing, notarization, capture permissions or native runtime behavior.

### 6. Filesystem, shortcuts and app lifecycle

A portability audit is required beyond the runtime installers:

- `src/repository-reader.ts` compares canonical paths after converting both strings to lowercase. `src/codex-runtime.ts` also lowercases candidate paths when deduplicating. This can conflate distinct paths on a case-sensitive APFS volume. Use platform-correct path semantics and test both case-sensitive and case-insensitive volumes; preserve symlink and containment protections.
- Several Windows packaging scripts normalize paths with lowercase comparisons. Keep those checks in the Windows-only scripts, but do not reuse them as a cross-platform security primitive.
- The compact window registers `Control+Alt+Space` and `Control+Alt+Enter`. Define and document macOS equivalents (for example Command+Option combinations), then test registration conflicts and user customization.
- Review the close/reopen lifecycle. The current `window-all-closed` handler quits the app; decide whether macOS should retain the app and recreate the main window on `activate`, as users expect from a conventional Mac app.
- Verify multi-display placement, menu behavior, file dialogs, clipboard, sleep/wake, font rendering and RU/EN text on macOS. Do not infer these from a successful TypeScript build.

## Bounded implementation plan

| Phase | Work | Exit evidence |
|---|---|---|
| 0 — platform contract | Approve macOS 14.2+ arm64 scope; define capture capabilities, permission copy, app identity and deferred features | Maintainer-approved support matrix and UX contract |
| 1 — runtime portability | Native Codex discovery/inspection, isolated environment, CPU Whisper build and manifest, case-sensitive path audit | Unit tests plus signed-off native runtime hashes; no hardware support claim yet |
| 2 — capture | macOS permission preflight, ended-track handling, capture adapter and recovery UX | Real-Mac grant/deny/revoke, stop/restart and synthetic audio evidence |
| 3 — app packaging | DMG/ZIP, Info.plist, signing, notarization, updater metadata and macOS CI | Verified signed/notarized artifacts and successful update test |
| 4 — release qualification | Keyboard shortcuts, compact window, lifecycle, displays, localization and performance | Completed arm64 hardware matrix and maintainer approval |

## Acceptance checklist

- [ ] Apple Silicon arm64 and minimum macOS version are explicitly approved.
- [ ] Microphone, screen and system-audio grant/deny/revoke behavior is tested on a real Mac.
- [ ] An already-ended system-audio track is detected before it can be mistaken for a working channel.
- [ ] Source cancellation, window closure, sleep/wake and a second capture attempt are verified.
- [ ] Native Codex discovery validates architecture/version and retains isolated LazyCall authentication.
- [ ] CPU Whisper works offline; Metal is reported only when actually active and measured.
- [ ] Case-sensitive path checks preserve containment and symlink defenses.
- [ ] Signed DMG and updater ZIP pass signature, notarization and clean-install/update checks.
- [ ] macOS CI and hardware evidence are published before the README claims macOS support.

## Evidence status

| Claim | Status |
|---|---|
| Current code and packaging are Windows-specific | Verified by source inspection |
| Electron 45 requires the system-audio usage key on macOS 14.2+ | Verified in current Electron documentation |
| Missing/denied CoreAudio Tap permission can yield an already-ended audio track | Verified in current Electron documentation |
| whisper.cpp supports macOS Intel/Arm and Metal on Apple Silicon | Verified in upstream project documentation |
| LazyCall works on macOS | **Not tested; not claimed** |
| Codex native runtime packaging works on macOS | **Not tested** |
| macOS signing, notarization and auto-update work for this project | **Not tested** |

## References

- [Electron 45 desktopCapturer documentation](https://www.electronjs.org/docs/latest/api/desktop-capturer/)
- [Electron systemPreferences documentation](https://www.electronjs.org/docs/latest/api/system-preferences)
- [Apple Core Audio taps: system-audio capture](https://developer.apple.com/documentation/CoreAudio/capturing-system-audio-with-core-audio-taps)
- [Apple NSAudioCaptureUsageDescription](https://developer.apple.com/documentation/bundleresources/information-property-list/nsaudiocaptureusagedescription)
- [whisper.cpp upstream project](https://github.com/ggml-org/whisper.cpp)
- [electron-builder v26 macOS configuration](https://www.electron.build/v26/docs/mac/)
- [electron-builder v26 architecture guidance](https://www.electron.build/v26/docs/architecture/)
- [electron-builder macOS code signing](https://www.electron.build/v26/docs/features/code-signing/code-signing-mac/)
- [electron-builder notarization](https://www.electron.build/v26/docs/notarization/)
- [electron-builder auto-update](https://www.electron.build/v26/docs/features/auto-update/)

---
**Audit limitation:** this report intentionally separates source/document findings from hardware validation. It does not close the implementation or release-qualification work in issue #13.
