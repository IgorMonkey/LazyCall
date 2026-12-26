# LazyCall changelog

## 0.7.0 — meeting evidence and project follow-up

- Capture a screenshot, a short silent clip or the last ten seconds of the selected window with buffering enabled. Extract a still, mark a copy and review selected screenshots before asking Codex to analyze them.
- Prepare a task from multiple results and resume it with its selected attachments. Check changed sources before replacing edited text. Save clips locally with the task.
- Search across saved conversations, return to a match, move meetings, archive projects and link related tasks across projects. Review outstanding work before the next call.
- Ask a question with one-time web search or suggest a reply to the latest participant without losing the question in progress.

## 0.6.0 — speech models and smaller repeat updates

- Choose an optional multilingual Base model in Recording settings. The bundled offline model stays available.
- Recover saved work after an interruption, see transcription backlog and preview diagnostics before copying.
- Follow new phrases smoothly and review the task and prompt prepared for Codex.
- Publish a block map with each full Windows installer. The upgrade from 0.5.0 needs a full download. Later updates can reuse cached blocks.

## 0.5.0 — meeting review and model choice

- Prepare a new or returning project and follow the conversation in the timeline, with the latest answer alongside it, or in Classic. Switch layouts without losing drafts.
- Review decisions, tasks and questions against their source lines. Edit a task and its title before copying, saving Markdown or opening a supported destination.
- Choose Codex or a text-only OpenAI-compatible API independently of task export. API requests are manual. Only the local test server has been verified.
- Inspect storage and remove individual closed meetings. Preview optional weekly usage flags locally. Reporting is off by default and has no network delivery.
- Updated the build dependencies tar and minimatch and the semver parser used by the updater.
- Existing Codex settings and meeting journals remain readable. No migration or online account is required for local transcription.

## 0.4.0 — search saved meetings

- Search saved meeting titles and project names in Russian and English without
  leaving the selected project scope. Clear the query or reopen the dialog to
  restore the list.
- Improved search keyboard focus and status announcements, with real renderer
  checks for matching, scope, reopening, loading, errors, and recovery.
- Updated Electron to 45.5.0, Vite to 8.4.0, Playwright to 1.65.1, Scada fonts,
  Node/React types, and the pinned Node setup action.
- Updated cross-spawn and the resolved semver dependencies to their compatible
  patched versions.

## 0.3.7 — microphone selection and runtime updates

- Microphones can be discovered and selected before recording. Opening the picker
  briefly checks microphone access, then releases the stream without saving audio.
- Electron 45.2.1 with Node 24 types aligned to its embedded runtime.
- Bilingual Windows troubleshooting guides explain meeting-window selection,
  system-audio capture, and playback-device routing.
- Updated, commit-pinned GitHub Actions and a working clean-runner release-review build.
- CPU speech inference can take up to two minutes on slower hardware. CUDA keeps
  its 30-second limit; the bounded queue and 20-second stop-drain limit are unchanged.

## 0.3.6 — workspace and dialog alignment

- Shared grid for the transcript and assistant panes: aligned labels, text areas,
  divider and action rows at supported desktop sizes.
- Resizing the question field also resizes the notes row; long histories scroll
  independently without moving the input controls.
- Reconnection notices stay in the assistant history instead of shifting its form.
- Consistent content spacing in project, history, outcome and transcript dialogs;
  history titles and project actions stay visible while content scrolls.
- Refreshed Russian/English screenshots in both themes and responsive geometry checks.

The Windows builds remain unsigned. Clean-machine prerequisite installation and an
actual upgrade through the published GitHub feed still need end-to-end verification.

## 0.3.5 — first public release

- Optional discovery and selection of an installed Codex CLI.
- Russian/English UI and system language preference.
- LazyCall branding with a sleeping mascot and solid handwritten wordmark.
- Responsive header with bounded project/meeting names and a keyboard-accessible
  More menu for the mini window, export and tutorial.
- Separate online installer with a verified downloadable package.
- Public-release preparation: external Microsoft runtime prerequisite,
  explicit update controls, contributor guides and release checks.

This unsigned early release is for testing. The local installer flow covered install, corrupted-download retry, and uninstall. The GitHub update feed is not yet validated end to end.

## 0.3.4 — local preview

- Shared control spacing, icon geometry and bounded reply-target wrapping.
- Repacked full offline installer: 1,050,920,634 bytes, down 10.63% from the
  previous compression of the same files. Installed size is unchanged.

## 0.3.3 — local preview

- Activity-based assistant timeout with a bounded overall turn duration.
- Explicit spoken-reply contract and commentary separated from final answers.
- Anchored question blocks, retained user instructions and refreshed code context.
- Enter-to-send preference and clearer progress/context indicators.
