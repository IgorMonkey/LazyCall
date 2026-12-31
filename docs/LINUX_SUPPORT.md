# Linux support feasibility

**Research only.** LazyCall currently ships for Windows x64. Pull requests now run build, test and synthetic device checks on Linux. Those checks do not validate desktop capture, native speech runtimes, packaging or updates on a Linux workstation.

## Recommendation

Do not treat Linux as a packaging-only port. The primary risk is remote/system-audio capture: the current flow expects the selected display stream to provide both video and audio. On Linux, Wayland screen capture is mediated by the XDG ScreenCast portal and PipeWire, while system-audio capture is a separate problem.

Start with **Linux x86_64**, CPU Whisper, and an explicitly selected output-monitor source. Defer ARM64, GPU acceleration, Flatpak and automatic updates until the base capture and packaging matrix is proven.

## Current source findings

| Area | Evidence in this repository | Linux consequence |
| --- | --- | --- |
| Display/audio | `src/renderer/capture.ts` calls `getDisplayMedia({ video: { frameRate: 3 }, audio: true })` and interrupts if no audio track exists. | A video-only portal result cannot satisfy the current contract. |
| PCM pipeline | Microphone and display audio are attached separately as `self` and `remote`. | A separate monitor-source stream may feed the existing `remote` path without changing transcription semantics. |
| Electron | `package.json` pins Electron 45.8.2. Electron documents one selected source for Linux PipeWire capture; Wayland selection is system-owned. | Do not assume Windows-style source enumeration. Test the pinned Electron build. |
| System loopback | Electron documents `audio: 'loopback'` in `setDisplayMediaRequestHandler` as Windows-only. | This is not a Linux solution. |
| Codex | `scripts/setup-codex.mjs` downloads Windows x64; `src/codex-runtime.ts` validates an x64 PE header and searches for `codex.exe`; `src/main.ts` constructs a Windows vendor path. | Linux needs a native CLI/runtime path and ELF/architecture validation. |
| Whisper | `scripts/setup-whisper.mjs` rejects non-Windows x64, downloads Windows ZIPs and expects `whisper-server.exe` plus DLLs. | Linux needs Linux-native CPU artifacts and a platform-specific manifest. |
| Packaging | `package.json` configures only Windows `dir`/NSIS targets; setup scripts and README assume Windows x64. | Add Linux packaging separately; do not disturb the Windows release path. |
| Paths | Path containment uses `path.relative`; topic matching lowercases names; Codex candidate de-duplication lowercases paths. | Path identity/containment must remain case-sensitive on Linux. Case-fold only human-facing search text. |

## Capture design

### Wayland

- Use Electron's display-media flow and let the XDG portal show the system picker. The portal lifecycle is create session → select sources → start → receive PipeWire stream(s). Cancellation and denial are expected outcomes.
- Expect one selected screen/window source from Electron's PipeWire path. Do not promise simultaneous multi-window capture.
- Treat source restore tokens as optional. Electron's current docs describe persistent Wayland restoration; verify support in pinned Electron 45.8.2 before using it. Store only portal-issued tokens privately (for example with `safeStorage`), discard revoked/invalid tokens and show the picker again.
- Release streams when the portal/session ends, the user cancels, the window disappears or recording stops. A second capture must work after every failure path.

### X11

Evaluate X11 separately. It does not use the same Wayland portal picker path, and available sources/permissions differ by desktop and display server. Verify source selection, multi-monitor behavior, cancellation, window close and restart on a real X11 session. Do not infer X11 success from Wayland testing.

### Remote/system audio

The existing `getDisplayMedia({ audio: true })` assumption is the main blocker. The ScreenCast portal returns PipeWire streams for screen capture; the existence of a video stream does not establish that system audio is available. The portal audio-stream proposal is a separate upstream concern.

Recommended first implementation:

1. Request display video without relying on its audio track.
2. Enumerate audio inputs after permission is granted. Identify monitor sources exposed through PipeWire's PulseAudio compatibility layer or PulseAudio.
3. Add a dedicated **System audio / output monitor** selector. Do not silently choose the first monitor: multi-output systems can expose multiple monitors.
4. Open the selected monitor as a separate `getUserMedia({ audio: { deviceId } })` stream and attach it to the existing `remote` PCM path. Keep the microphone on `self`.
5. If no monitor exists, show a recoverable error. Do not present microphone-only capture as a complete meeting recording.
6. Explain that an output monitor can include other applications routed to that output. Require explicit selection and keep consent/privacy guidance visible.
7. Handle `devicechange`, missing/ended tracks, portal cancellation, output changes, suspend/resume and silence. Do not automatically switch outputs. A silence watchdog is needed because a monitor may remain present without delivering samples or may not emit `ended` consistently.

A future native PipeWire integration may be needed for more reliable source selection or per-application capture. Do not make it the first step unless the browser media-device route fails on target desktops. Keep portal video and output-monitor audio as separate concepts in code and UI.

## Runtime plan

### Whisper

- First target: Linux x86_64 CPU only. Build or obtain a pinned upstream Linux `whisper.cpp` artifact; record release/commit, origin, SHA-256, license and model identity in the manifest.
- Replace Windows-only paths with a manifest containing OS, architecture, backend, executable path, model path and checksums. Validate executable format/architecture before spawn; never trust a filename alone.
- Keep the current localhost-only inference endpoint and bounded job queue. Preserve model integrity checks and add Linux-specific startup/library diagnostics.
- Measure real-time factor, memory and thermal behavior with the bundled model on representative low-, mid- and high-tier x86_64 machines. Do not promise real-time transcription until measured.
- Add CUDA only after CPU is stable and a real NVIDIA driver/runtime matrix is tested. Vulkan/ROCm are separate follow-ups.

The upstream whisper.cpp project lists Linux/FreeBSD support and CPU, CUDA and Vulkan backends. That does not make the current Windows binaries portable or prove LazyCall's packaged runtime.

### Codex

- Support a user-installed native Linux Codex CLI first; do not bundle the Windows package or assume the Windows npm artifact contains Linux binaries.
- Resolve only explicit known Linux install locations and user PATH entries. Keep current safety properties: no recursive search, no shell-based discovery, no inherited unrelated credentials, isolated `CODEX_HOME` and `spawn(..., shell: false)`.
- Replace PE-only validation with platform-aware checks (ELF class/machine for Linux x64, executable permission and bounded `--version` probe). Reject scripts/shims if the product intends to run only the native CLI.
- Keep the separate Codex home and minimal environment allowlist. Never reuse another application's authentication store.

## Packaging and updates

**Suggested first artifact: AppImage for x86_64**, built on a Linux runner or supported Linux build container. It is a useful first distribution target, not a guarantee of universal compatibility. Test on clean supported distributions and document required host libraries, FUSE/runtime behavior and GPU drivers.

Consider a signed DEB for Ubuntu/Debian after AppImage is repeatable. RPM/Fedora can follow after dependency and install/update testing. Flatpak is a separate decision because portal permissions, app identity, filesystem access and runtime packaging need their own review.

The pinned electron-builder 26.18.0 supports Linux targets, but this repository currently configures only Windows. Add a Linux packaging job without changing the existing Windows target. Build artifacts on Linux and verify the exact target against the pinned builder version.

Do not enable auto-update on the first Linux release. First define the release feed, signed update-manifest key custody/rotation, HTTPS hosting, checksums, rollback behavior and package-manager interaction. AppImage, DEB and RPM have different trust/install behavior; a successful download is not proof that an update is authentic.

## Proposed support matrix

| Priority | Environment | Purpose | Status |
| --- | --- | --- | --- |
| P0 | Ubuntu 24.04 LTS x86_64, GNOME Wayland, PipeWire | Primary first-support candidate | Not tested |
| P0 | Ubuntu 24.04 LTS x86_64, X11 session | Separate X11 baseline | Not tested |
| P1 | Fedora Workstation x86_64, GNOME Wayland, PipeWire | Second distro / portal backend | Not tested |
| P2 | KDE Plasma Wayland | Additional portal/backend validation | Not tested |
| Deferred | ARM64, CUDA/Vulkan/ROCm, Flatpak, other distros | Separate engineering matrix | Not tested |

This is a proposed test order, not a declaration of support. Publish only the combinations that pass the full matrix.

## Validation required before announcing Linux support

### Automated / CI

- Linux x86_64 install, typecheck, build and unit tests on a clean runner.
- Runtime manifest schema, SHA-256 mismatch, missing binary, wrong ELF architecture and missing shared-library tests.
- Codex discovery order, executable validation, isolated environment and `--version` timeout tests.
- Capture adapter tests for cancel, deny, missing monitor, device removal, stream end, retry and cleanup.
- Case-sensitive path tests with two distinct directories differing only by case; containment and symlink tests on Linux.
- Package smoke tests for install, launch, data-directory permissions, uninstall and upgrade.

### Real desktop / hardware

- GNOME Wayland: portal picker, cancel/deny, screen/window capture, close/revoke, stop/start twice and suspend/resume.
- X11: same lifecycle, multi-monitor selection and source close.
- Fedora and KDE: repeat portal tests; do not assume backends behave identically.
- Microphone + selected output monitor: both meters move, remote speech reaches the existing transcription pipeline, no duplicate/echo path, wrong-output selection is recoverable, unrelated output capture is disclosed.
- No monitor, muted output, Bluetooth route change, USB disconnect, default-output change and multiple outputs.
- CPU Whisper performance/memory on representative hardware; Codex login, project-folder boundaries and process shutdown.
- AppImage clean install/launch/update and DEB install/uninstall before publishing either artifact.

Use synthetic speech and a test call only. Never put real meeting audio, transcripts, screenshots, tokens or private source excerpts in CI artifacts or public issues.

## Evidence vs. unknowns

**Verified by source inspection:** display capture requires an audio track; microphone and remote PCM inputs are separate; Codex setup/discovery is Windows PE-specific; Whisper setup is Windows x64-specific; build config and README describe Windows-only support.

**Documented upstream behavior:** Electron Linux PipeWire capture is single-source and Wayland selection is portal-mediated; Electron's `audio: 'loopback'` option is documented as Windows-only; the ScreenCast portal returns PipeWire streams; electron-builder supports Linux packaging targets and AppImage updates.

**Not verified here:** Linux build, real portal picker, monitor enumeration, system-audio recording, Linux Codex binary, Linux Whisper runtime, AppImage/DEB artifact, clean-machine install or Linux update. These require Linux runners and real desktop sessions.

## References

- [Electron desktopCapturer](https://www.electronjs.org/docs/latest/api/desktop-capturer)
- [Electron session.setDisplayMediaRequestHandler](https://www.electronjs.org/docs/latest/api/session#sessetdisplaymediarequesthandlerhandler-opts)
- [XDG ScreenCast portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.ScreenCast.html)
- [XDG ScreenCast backend interface](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.impl.portal.ScreenCast.html)
- [XDG portal audio-stream proposal](https://github.com/flatpak/xdg-desktop-portal/pull/1993)
- [whisper.cpp](https://github.com/ggml-org/whisper.cpp)
- [electron-builder AppImage](https://www.electron.build/docs/appimage/)
- [electron-builder auto-update](https://www.electron.build/v26/docs/features/auto-update/)
